"""
Photo-like board pictures with Blender (Cycles), plus a small 3D model for
the web page's interactive 3D view.

Run by make_board.py, not by hand:
    blender -b --factory-startup --python blender_render.py -- \
        board.glb out_dir [--samples 256] [--width 2400] [--light 3.5] [--exposure EV] [--no-model]

The exposure is set automatically for every board (see auto_exposure);
--exposure overrides it.

Writes out_dir/top.png, out_dir/bottom.png (transparent background) and
out_dir/model.glb (Draco-compressed, for <model-viewer>).

KiCad's GLB export gives every part the same flat material (fully metallic,
fully rough), which is why plain renders look like plastic toys. This script
sorts the materials by colour and gives each a real-world finish:
  solder mask  glossy lacquer, slightly see-through so tracks show
  pads         ENIG (gold, smooth metal)
  silkscreen   matte white ink
  board edge   FR4
  parts        tin-plated leads, ceramic bodies, moulded plastic
"""

import colorsys
import math
import os
import sys

import bpy
import mathutils

argv = sys.argv[sys.argv.index("--") + 1:]
GLB, OUT = argv[0], argv[1]
SAMPLES = int(argv[argv.index("--samples") + 1]) if "--samples" in argv else 256
WIDTH = int(argv[argv.index("--width") + 1]) if "--width" in argv else 2400
MAKE_MODEL = "--no-model" not in argv


def log(msg):
    print("[board-render] " + msg, flush=True)


# ------------------------------------------------------------------ scene

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB)
meshes = [o for o in bpy.data.objects if o.type == "MESH"]


def world_bbox(objs):
    lo = mathutils.Vector((1e9, 1e9, 1e9))
    hi = -lo
    for o in objs:
        for c in o.bound_box:
            w = o.matrix_world @ mathutils.Vector(c)
            lo = mathutils.Vector(map(min, lo, w))
            hi = mathutils.Vector(map(max, hi, w))
    return lo, hi


lo, hi = world_bbox(meshes)
size = hi - lo
centre = (lo + hi) / 2
log("board %.1f x %.1f mm, %d meshes" % (size.x * 1000, size.y * 1000, len(meshes)))

# Objects that cover most of the outline are the board itself (body, mask,
# silkscreen, copper); everything else is a part.
board_objs = set()
for o in meshes:
    olo, ohi = world_bbox([o])
    if (ohi.x - olo.x) > 0.5 * size.x and (ohi.y - olo.y) > 0.5 * size.y:
        board_objs.add(o.name)

# ------------------------------------------------------------------ materials


def principled(mat):
    if not mat.use_nodes:
        mat.use_nodes = True
    return next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)


def setp(bsdf, name, value):
    if name in bsdf.inputs:
        bsdf.inputs[name].default_value = value


def finish(bsdf, color=None, metallic=0.0, rough=0.5, coat=0.0, coat_rough=0.05,
           transmission=0.0, ior=1.5, spec=0.5):
    setp(bsdf, "Alpha", 1.0)  # KiCad makes the mask see-through; real ones aren't
    if color is not None:
        setp(bsdf, "Base Color", (*color, 1.0))
    setp(bsdf, "Metallic", metallic)
    setp(bsdf, "Roughness", rough)
    setp(bsdf, "Coat Weight", coat)
    setp(bsdf, "Coat Roughness", coat_rough)
    setp(bsdf, "Transmission Weight", transmission)
    setp(bsdf, "IOR", ior)
    setp(bsdf, "Specular IOR Level", spec)


# A big part (over 15% of the board) is a display: whatever material its top
# face has, that face is glass. Find it by looking straight down at it.
glass_mats = set()
depsgraph = bpy.context.evaluated_depsgraph_get()
for o in meshes:
    if o.name in board_objs:
        continue
    olo, ohi = world_bbox([o])
    if (ohi.x - olo.x) * (ohi.y - olo.y) > 0.15 * size.x * size.y:
        for fx, fy in ((0.5, 0.5), (0.4, 0.6), (0.6, 0.4)):
            start = mathutils.Vector((olo.x + (ohi.x - olo.x) * fx, olo.y + (ohi.y - olo.y) * fy, hi.z + 1))
            hit, _, _, index, obj, _ = bpy.context.scene.ray_cast(depsgraph, start, (0, 0, -1))
            if hit and obj == o:
                glass_mats.add(o.material_slots[o.data.polygons[index].material_index].material.name)

# Board layers by their place in the stackup, not by colour, so any mask
# colour works (green, blue, black, red, white...):
#   the thick non-metal object      -> FR4 body
#   metal objects                   -> copper / pads
#   flat layers on each face        -> nearest the body is the solder mask,
#                                      the outermost is the silkscreen
board_role = {}
body_lo, body_hi = lo.z, hi.z
layers = []
for o in meshes:
    if o.name not in board_objs:
        continue
    olo, ohi = world_bbox([o])
    mats_ = [s_.material for s_ in o.material_slots if s_.material]
    if not mats_:
        continue
    metal = principled(mats_[0]).inputs["Metallic"].default_value > 0.5
    layers.append((o, olo.z, ohi.z, metal, mats_))
thick = max(h_ - l_ for _, l_, h_, m_, _ in layers if not m_) if any(not x[3] for x in layers) else 0.0016
for o, l_, h_, metal, mats_ in layers:
    if not metal and h_ - l_ > 0.5 * thick:
        body_lo, body_hi = l_, h_
        for m in mats_:
            board_role[m.name] = "FR4"
for face in ("top", "bottom"):
    flat = [(o, l_, h_, mats_) for o, l_, h_, metal, mats_ in layers
            if not metal and h_ - l_ < 0.2 * thick
            and ((l_ + h_) / 2 > (body_lo + body_hi) / 2) == (face == "top")]
    # order from the body outwards
    flat.sort(key=lambda t: (t[1] + t[2]) / 2, reverse=(face == "bottom"))
    for i, (o, l_, h_, mats_) in enumerate(flat):
        for m in mats_:
            board_role.setdefault(m.name, "solder mask" if i == 0 else "silkscreen")
for o, l_, h_, metal, mats_ in layers:
    for m in mats_:
        board_role.setdefault(m.name, "metal")


def mask_colour(r, g, b):
    """The mask's own colour, made deep like real lacquer (white stays white)."""
    hh, ss, vv = colorsys.rgb_to_hsv(r, g, b)
    if vv > 0.7 and ss < 0.2:
        return (0.82, 0.83, 0.8)
    return colorsys.hsv_to_rgb(hh, min(1.0, ss * 1.3 + 0.1), vv * 0.45)


kinds = {}
for mat in bpy.data.materials:
    bsdf = principled(mat)
    if not bsdf:
        continue
    if hasattr(mat, "surface_render_method"):
        mat.surface_render_method = "DITHERED"
    r, g, b, _ = bsdf.inputs["Base Color"].default_value
    h, l, sat = colorsys.rgb_to_hls(r, g, b)
    role = board_role.get(mat.name)
    if mat.name in glass_mats:
        kind = "display glass"
        finish(bsdf, (0.008, 0.009, 0.012), rough=0.04, coat=1.0, coat_rough=0.01, spec=0.6)
    elif role == "silkscreen":
        kind = "silkscreen"
        finish(bsdf, (r * 0.92, g * 0.92, b * 0.9), rough=0.65, spec=0.4)
    elif role == "solder mask":
        kind = "solder mask"
        # lacquer over the copper: clear coat for the shine, a hint of
        # see-through so tracks under it show, as on a real board
        finish(bsdf, mask_colour(r, g, b), rough=0.5, coat=0.6, coat_rough=0.08,
               transmission=0.06, ior=1.5, spec=0.35)
    elif role == "metal" and r > 0.5 and b < 0.25:
        kind = "ENIG pads"
        finish(bsdf, (1.0, 0.78, 0.38), metallic=1.0, rough=0.18)
    elif role == "metal":
        kind = "copper"
        finish(bsdf, (0.95, 0.64, 0.46), metallic=1.0, rough=0.3)
    elif role == "FR4":
        kind = "FR4"
        finish(bsdf, (0.32, 0.3, 0.17), rough=0.7)
    elif sat < 0.15 and l > 0.4:
        kind = "tin / metal"
        finish(bsdf, (r, g, b), metallic=1.0, rough=0.28)
    elif l < 0.08:
        kind = "black plastic"
        finish(bsdf, (max(r, 0.015), max(g, 0.015), max(b, 0.015)), rough=0.55, spec=0.3)
    elif h < 0.12 and l < 0.3:
        kind = "ceramic"
        finish(bsdf, (r, g, b), rough=0.55, spec=0.45)
    elif r > 0.5 and g > 0.4 and b < 0.3 and sat > 0.4:
        kind = "gold"
        finish(bsdf, (1.0, 0.78, 0.38), metallic=1.0, rough=0.2)
    else:
        kind = "plastic"
        finish(bsdf, (r, g, b), rough=0.45, spec=0.4)
    kinds[kind] = kinds.get(kind, 0) + 1
log("materials: " + ", ".join("%s %d" % kv for kv in sorted(kinds.items())))

# ------------------------------------------------------------------ export web model

if MAKE_MODEL:
    path = os.path.join(OUT, "model.glb")
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", use_selection=False,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=7,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_yup=True, export_apply=True,
    )
    log("model.glb %.1f MB" % (os.path.getsize(path) / 1e6))

# ------------------------------------------------------------------ light and camera

scene = bpy.context.scene
scene.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
device = "CPU"
for kind in ("OPTIX", "CUDA", "HIP", "METAL", "ONEAPI"):
    try:
        prefs.compute_device_type = kind
        prefs.get_devices()
        gpus = [d for d in prefs.devices if d.type == kind]
        if gpus:
            for d in prefs.devices:
                d.use = d.type == kind
            device = kind
            break
    except Exception:
        pass
scene.cycles.device = "GPU" if device != "CPU" else "CPU"
log("rendering on " + device)

scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 12
scene.cycles.transmission_bounces = 12
scene.render.film_transparent = True
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
try:
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
except TypeError:
    pass

# Soft studio light all round (Blender's own studio HDRI) ...
world = bpy.data.worlds.new("studio")
scene.world = world
world.use_nodes = True
nt = world.node_tree
env = nt.nodes.new("ShaderNodeTexEnvironment")
hdri = os.path.join(bpy.utils.system_resource("DATAFILES", path="studiolights/world"), "studio.exr")
if os.path.exists(hdri):
    env.image = bpy.data.images.load(hdri)
    nt.links.new(env.outputs["Color"], nt.nodes["Background"].inputs["Color"])
# Kept dim: the camera looks straight down, so glossy surfaces (mask, display
# glass) mirror whatever is overhead. A dark "ceiling" keeps them rich and
# deep, like a studio product shot; the angled softboxes do the lighting.
nt.nodes["Background"].inputs["Strength"].default_value = 0.12

big = max(size.x, size.y)
# Light power in watts for an 8 cm board; scaled with board area so bigger
# boards get the same brightness.
KEY_W = float(argv[argv.index("--light") + 1]) if "--light" in argv else 3.5
KEY_W *= (big / 0.08) ** 2


def area_light(name, location, energy, size_factor, color=(1, 1, 1)):
    data = bpy.data.lights.new(name, "AREA")
    data.shape = "RECTANGLE"
    data.size = big * size_factor
    data.size_y = big * size_factor * 0.6
    data.energy = energy
    data.color = color
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    obj.location = location
    direction = centre - obj.location
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    return obj


# ... a big softbox at 45 degrees for the glossy highlights, and a fill.
key = area_light("key", centre + mathutils.Vector((-big, big, big)), KEY_W, 1.4)
fill = area_light("fill", centre + mathutils.Vector((big * 1.2, -big * 0.6, big)), KEY_W * 0.3, 2.0, (0.92, 0.96, 1.0))

cam_data = bpy.data.cameras.new("cam")
cam_data.type = "ORTHO"
cam = bpy.data.objects.new("cam", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam
# Frame the whole board with a 2% margin on every side. Blender applies
# ortho_scale to the LONGER side of the picture, so it must be the longer of
# the two board sides: a board taller than it is wide was cut off when this
# used the width only. The picture is always WIDTH pixels wide.
view_w = size.x * 1.04
view_h = size.y * 1.04
scene.render.resolution_x = WIDTH
scene.render.resolution_y = max(2, round(WIDTH * view_h / view_w))
cam_data.sensor_fit = "AUTO"
cam_data.ortho_scale = max(view_w, view_h)
cam_data.clip_start = 0.001
cam_data.clip_end = 10


def render(side):
    flip = -1 if side == "bottom" else 1
    cam.location = (centre.x, centre.y, centre.z + flip * 1.0)
    # top: look down; bottom: look up, turned over left-to-right like KiCad
    cam.rotation_euler = (0, 0, 0) if side == "top" else (0, math.pi, 0)
    for light, base in ((key, mathutils.Vector((-big, big, big))),
                        (fill, mathutils.Vector((big * 1.2, -big * 0.6, big)))):
        light.location = centre + mathutils.Vector((base.x, base.y * flip, base.z * flip))
        light.rotation_euler = (centre - light.location).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = os.path.join(OUT, side + ".png")
    log("rendering %s side, %d samples..." % (side, SAMPLES))
    bpy.ops.render.render(write_still=True)


def place(side):
    flip = -1 if side == "bottom" else 1
    cam.location = (centre.x, centre.y, centre.z + flip * 1.0)
    cam.rotation_euler = (0, 0, 0) if side == "top" else (0, math.pi, 0)
    for light, base in ((key, mathutils.Vector((-big, big, big))),
                        (fill, mathutils.Vector((big * 1.2, -big * 0.6, big)))):
        light.location = centre + mathutils.Vector((base.x, base.y * flip, base.z * flip))
        light.rotation_euler = (centre - light.location).to_track_quat("-Z", "Y").to_euler()


def auto_exposure(target=0.85, rounds=5):
    """Small test renders of the top side, then set the exposure so the
    brightest parts (silkscreen, shiny metal: the 97th percentile of the board's
    pixels) sit just under white. Based on highlights, not the average, so a
    white or black board is not pushed to grey."""
    import numpy as np
    keep = (scene.render.resolution_x, scene.render.resolution_y, scene.cycles.samples, scene.render.filepath)
    # Measure without AgX: AgX squeezes even far too much light under white,
    # so overexposure would never show. "Standard" clips, so it does.
    look = (scene.view_settings.view_transform, scene.view_settings.look)
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.render.resolution_x = 480
    scene.render.resolution_y = max(2, int(480 * keep[1] / keep[0]))
    scene.cycles.samples = 24
    place("top")
    test = os.path.join(OUT, "_exposure_test.png")
    scene.render.filepath = test
    for i in range(rounds):
        bpy.ops.render.render(write_still=True)
        img = bpy.data.images.load(test, check_existing=False)
        px = np.array(img.pixels[:], dtype=np.float32).reshape(-1, 4)
        bpy.data.images.remove(img)
        lum = (0.2126 * px[:, 0] + 0.7152 * px[:, 1] + 0.0722 * px[:, 2])[px[:, 3] > 0.5]
        if lum.size == 0:
            break
        p97 = float(np.percentile(lum, 97))
        step = max(-3.0, min(3.0, 2.2 * math.log2(target / max(p97, 1e-4))))
        log("exposure %+.2f: brightest parts at %.2f" % (scene.view_settings.exposure, p97))
        if abs(step) < 0.08:
            break
        scene.view_settings.exposure += step
    os.remove(test)
    scene.render.resolution_x, scene.render.resolution_y, scene.cycles.samples, scene.render.filepath = keep
    scene.view_settings.view_transform, scene.view_settings.look = look
    log("exposure set to %+.2f" % scene.view_settings.exposure)


if "--exposure" in argv:
    scene.view_settings.exposure = float(argv[argv.index("--exposure") + 1])
    log("exposure fixed at %+.2f" % scene.view_settings.exposure)
else:
    auto_exposure()

for side in ("top", "bottom"):
    render(side)
log("done")
