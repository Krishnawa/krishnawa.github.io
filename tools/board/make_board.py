#!/usr/bin/env python3
"""
Make (or refresh) a board page from a KiCad project.

Reads tools/board/boards/<name>.yml, then:
  1. takes the KiCad files from the GitHub branch named there (through your
     local copy of the repo, so unsaved or uncommitted work is never used),
  2. builds the components list from the part numbers in the schematics,
  3. reads the layer stackup from the .kicad_pcb file,
  4. prepares the top/bottom pictures (yours, or rendered by KiCad),
  5. copies the block diagrams,
  6. writes everything the page needs to _data/boards/<name>.yml,
  7. makes the blog post the first time (never overwrites it).

Usually run through tools/board/make-board.sh, which also builds the site.
Docs: docs/board-pages.md
"""

import argparse
import csv
import datetime
import io
import json
import os
import re
import shutil
import subprocess
import sys
import urllib.parse

import yaml

BLOG = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))


def say(msg):
    print("  " + msg)


def fail(msg):
    print("\nERROR: " + msg, file=sys.stderr)
    sys.exit(1)


# ---------------------------------------------------------------- git helpers

def git(repo, *args, binary=False):
    out = subprocess.run(["git", "-C", repo] + list(args), capture_output=True)
    if out.returncode != 0:
        raise RuntimeError(out.stderr.decode(errors="replace").strip())
    return out.stdout if binary else out.stdout.decode()


class Source:
    """Files of the hardware repo as they are on GitHub (origin/<branch>)."""

    def __init__(self, repo, branch, offline):
        self.repo = repo
        self.ref = "origin/" + branch
        if not offline:
            try:
                git(repo, "fetch", "--quiet", "origin", branch)
                say("Fetched the latest %s from GitHub" % branch)
            except RuntimeError as e:
                say("Could not reach GitHub (%s); using the last fetched copy" % e)
        try:
            self.commit = git(repo, "rev-parse", "--short", self.ref).strip()
            self.date = git(repo, "log", "-1", "--format=%cs", self.ref).strip()
        except RuntimeError:
            fail("Branch %s not found in %s" % (self.ref, repo))

    def read(self, path, binary=False):
        try:
            return git(self.repo, "show", "%s:%s" % (self.ref, path), binary=binary)
        except RuntimeError:
            fail("'%s' is not on GitHub (%s). Commit and push it first, "
                 "or fix the path in the board's .yml file." % (path, self.ref))

    def size(self, path):
        try:
            return int(git(self.repo, "cat-file", "-s", "%s:%s" % (self.ref, path)))
        except RuntimeError:
            fail("'%s' is not on GitHub (%s)." % (path, self.ref))

    def exists(self, path):
        try:
            git(self.repo, "cat-file", "-e", "%s:%s" % (self.ref, path))
            return True
        except RuntimeError:
            return False


# ------------------------------------------------------- KiCad file reading

def sexpr(text):
    """Turn a KiCad file into nested Python lists."""
    tokens = re.findall(r'"(?:\\.|[^"\\])*"|\(|\)|[^\s()"]+', text)
    stack = [[]]
    for t in tokens:
        if t == "(":
            stack.append([])
        elif t == ")":
            node = stack.pop()
            stack[-1].append(node)
        elif t.startswith('"'):
            stack[-1].append(t[1:-1].replace('\\"', '"').replace("\\n", "\n").replace("\\\\", "\\"))
        else:
            stack[-1].append(t)
    return stack[0][0]


def kids(node, name):
    return [c for c in node if isinstance(c, list) and c and c[0] == name]


def kid(node, name):
    k = kids(node, name)
    return k[0] if k else None


def value(node, name, default=None):
    k = kid(node, name)
    return k[1] if k and len(k) > 1 else default


def props(node):
    return {p[1]: p[2] for p in kids(node, "property") if len(p) > 2}


def clean(s):
    s = re.sub(r"\s+", " ", (s or "")).strip()
    return "" if s in ("~", "-") else s


def natural(s):
    return [int(t) if t.isdigit() else t for t in re.split(r"(\d+)", s)]


def package(footprint):
    """C_0402_1005Metric_Pad... -> 0402; anything else -> footprint name."""
    name = footprint.split(":")[-1]
    m = re.match(r"^(?:C|R|L|D|LED)_(\d{4})_", name)
    if m:
        return m.group(1)
    # QFN-56-1EP_7x7mm_P0.4mm_EP4x4mm -> QFN-56-1EP (drop sizes and pitches)
    keep = []
    for part in name.split("_"):
        if re.match(r"^(\d+(\.\d+)?x\d+(\.\d+)?mm|P\d|EP\d|Pad|D\d|\d+(\.\d+)?mm$)", part) or "Metric" in part:
            break
        keep.append(part)
    return " ".join(keep) or name


MPN_FIELDS = ("MPN", "Manufacturer_Part_Number", "Manufacturer Part Number", "Part Number", "PN")
MFR_FIELDS = ("Manufacturer", "Manufacturer_Name", "MFR", "Mfr")


def read_parts(src, kicad_dir, project):
    """Every part placed in the schematics, from the root sheet down."""
    parts = {}
    sheet_files = []
    seen = set()

    def walk(filename, sheet_name):
        if filename in seen:
            return
        seen.add(filename)
        sheet_files.append(filename)
        tree = sexpr(src.read(kicad_dir + "/" + filename))
        lib_power = {s[1] for s in kids(kid(tree, "lib_symbols") or [], "symbol") if kid(s, "power")}
        for sym in kids(tree, "symbol"):
            p = props(sym)
            ref = p.get("Reference", "")
            if ref.startswith("#") or value(sym, "lib_id") in lib_power:
                continue  # power symbols, flags
            if value(sym, "in_bom") == "no" or value(sym, "on_board") == "no":
                continue
            # The real reference(s) live under (instances ...): one per use of the sheet.
            refs = set()
            for proj in kids(kid(sym, "instances") or [], "project"):
                for path in kids(proj, "path"):
                    r = value(path, "reference")
                    if r and not r.endswith("?"):
                        refs.add(r)
            if not refs and ref and not ref.endswith("?"):
                refs.add(ref)
            mpn = next((clean(p[f]) for f in MPN_FIELDS if clean(p.get(f))), "")
            mfr = next((clean(p[f]) for f in MFR_FIELDS if clean(p.get(f))), "")
            # keep only the web link (some library parts have extra text in this field)
            m = re.search(r"https?://\S+", p.get("Datasheet") or "")
            ds = re.sub(r"^http://", "https://", m.group(0)) if m else ""  # the site checker wants https
            for r in refs:  # one entry per reference, even for multi-unit parts
                parts[r] = {
                    "ref": r,
                    "value": clean(p.get("Value")),
                    "mpn": mpn,
                    "manufacturer": mfr,
                    "package": package(p.get("Footprint", "")),
                    "footprint": p.get("Footprint", "").split(":")[-1],
                    "description": clean(p.get("Description")),
                    "datasheet": ds,
                    "dnp": value(sym, "dnp") == "yes",
                    "sheet": sheet_name,
                }
        for sh in kids(tree, "sheet"):
            sp = props(sh)
            child = sp.get("Sheetfile") or sp.get("Sheet file")
            if child:
                walk(child, sp.get("Sheetname") or sp.get("Sheet name") or child)

    walk(project + ".kicad_sch", "Top level")
    return list(parts.values()), sheet_files


def group_parts(parts):
    """Parts with the same part number (or value + package) become one row."""
    groups = {}
    for p in parts:
        key = (p["mpn"] or "", p["value"], p["package"], p["dnp"])
        g = groups.setdefault(key, dict(p, refs=[], sheets=[]))
        g["refs"].append(p["ref"])
        if p["sheet"] not in g["sheets"]:
            g["sheets"].append(p["sheet"])
        for f in ("description", "datasheet", "manufacturer"):
            g[f] = g[f] or p[f]
    rows = []
    for g in groups.values():
        g["refs"].sort(key=natural)
        rows.append({
            "qty": len(g["refs"]),
            "refs": ", ".join(g["refs"]),
            "value": g["value"],
            "mpn": g["mpn"],
            "manufacturer": g["manufacturer"],
            "package": g["package"],
            "footprint": g["footprint"],
            "description": g["description"],
            "datasheet": g["datasheet"],
            "dnp": g["dnp"],
            "sheets": ", ".join(g["sheets"]),
        })
    # Chips first, then the rest, like most BOMs
    for r in rows:
        r["kind"] = part_kind(r["refs"].split(",")[0])
    kind_ids = [k[0] for k in PART_KINDS]

    def sort_key(r):
        first = r["refs"].split(",")[0]
        return (kind_ids.index(r["kind"]), natural(first))

    rows.sort(key=sort_key)
    return rows


# Kinds of part for the components list: id, label, reference prefixes.
# The order here is the order of the groups on the page. A reference whose
# prefix is not listed goes to "other". Colours: assets/css/board.css.
PART_KINDS = [
    ("ic", "ICs & modules", ("U", "IC", "M", "MOD")),
    ("transistor", "Transistors", ("Q", "T")),
    ("diode", "Diodes & LEDs", ("D", "LED", "ZD")),
    ("crystal", "Crystals", ("Y", "X", "XTAL", "OSC")),
    ("inductor", "Inductors & ferrites", ("L", "FB", "FL")),
    ("capacitor", "Capacitors", ("C",)),
    ("resistor", "Resistors", ("R", "RN", "RV", "VR", "TH")),
    ("connector", "Connectors", ("J", "P", "CN", "CON", "USB")),
    ("other", "Other parts", ()),
]
# Prefixes that start like a listed one but are something else
PART_KIND_EXTRA = {"DS": "other", "SW": "other", "BT": "other", "BZ": "other", "AE": "other",
                   "ANT": "other", "LS": "other", "MK": "other", "H": "other", "FID": "other"}


def part_kind(ref):
    m = re.match(r"[A-Za-z]+", ref.strip())
    prefix = m.group(0).upper() if m else ""
    if prefix in PART_KIND_EXTRA:
        return PART_KIND_EXTRA[prefix]
    for kind_id, _label, prefixes in PART_KINDS:
        if prefix in prefixes:
            return kind_id
    return "other"


def kind_summary(rows):
    """How many parts and rows of each kind, in page order; empty kinds left out."""
    out = []
    for kind_id, label, _prefixes in PART_KINDS:
        mine = [r for r in rows if r["kind"] == kind_id]
        if mine:
            out.append({"id": kind_id, "label": label, "lines": len(mine),
                        "parts": sum(r["qty"] for r in mine)})
    return out


def read_stackup(src, path):
    tree = sexpr(src.read(path))
    setup = kid(tree, "setup")
    st = kid(setup, "stackup") if setup else None
    if not st:
        fail("No stackup in the .kicad_pcb. In KiCad open Board Setup > "
             "Physical Stackup, press OK, save and push.")
    layers = []
    for l in kids(st, "layer"):
        t = value(l, "type", "")
        th = value(l, "thickness")
        kind = ("copper" if t == "copper" else
                "mask" if "Mask" in t else
                "silk" if "Silk" in t else
                "paste" if "Paste" in t else
                "dielectric")
        if kind == "paste":
            continue  # paste is not part of the finished board
        layers.append({
            "name": l[1],
            "type": t,
            "kind": kind,
            "material": value(l, "material", "") or ("Copper" if kind == "copper" else ""),
            "thickness": float(th) if th else None,
            "epsilon_r": float(value(l, "epsilon_r")) if value(l, "epsilon_r") else None,
            "color": value(l, "color", ""),
        })
    copper = [l for l in layers if l["kind"] == "copper"]
    total = sum(l["thickness"] or 0 for l in layers)
    general = kid(tree, "general")
    return {
        "copper_layers": len(copper),
        "thickness": round(float(value(general, "thickness", total)), 3),
        "finish": value(st, "copper_finish", "") or "Not set",
        "layers": layers,
    }


# ------------------------------------------------------------ pictures

def kicad_cli():
    if shutil.which("kicad-cli"):
        return ["kicad-cli"]
    if shutil.which("flatpak"):
        r = subprocess.run(["flatpak", "info", "org.kicad.KiCad"], capture_output=True)
        if r.returncode == 0:
            return ["flatpak", "run", "--command=kicad-cli", "org.kicad.KiCad"]
    fail("kicad-cli not found. Install KiCad 8 or newer, or give PNG files under 'renders:'.")


def save_picture(png_bytes, out_path):
    """Trim the empty edges of a transparent render and save it as WebP."""
    from PIL import Image
    im = Image.open(io.BytesIO(png_bytes)).convert("RGBA")
    box = im.split()[-1].getbbox()
    if box:
        pad = 12
        box = (max(box[0] - pad, 0), max(box[1] - pad, 0),
               min(box[2] + pad, im.width), min(box[3] + pad, im.height))
        im = im.crop(box)
    if im.width > 1800:
        im = im.resize((1800, round(im.height * 1800 / im.width)), Image.LANCZOS)
    im.save(out_path, "WEBP", quality=88, method=6)
    return im.width, im.height


# ------------------------------------------------- KiCad folder for 3D work

def workdir(slug):
    """A fresh work folder under ~/.cache (KiCad and Blender from Flathub can
    only see files in your home folder)."""
    path = os.path.join(os.path.expanduser("~"), ".cache", "board-pages", slug)
    shutil.rmtree(path, ignore_errors=True)
    os.makedirs(path)
    return path


def kicad_major():
    out = subprocess.run(kicad_cli() + ["version"], capture_output=True, text=True).stdout
    m = re.search(r"(\d+)\.", out)
    return int(m.group(1)) if m else 10


def model_library():
    """The folder of KiCad's 3D models, as seen from this PC."""
    import glob
    for pattern in ("/var/lib/flatpak/runtime/org.kicad.KiCad.Library.Packages3D/*/*/active/files/3dmodels",
                    os.path.expanduser("~/.local/share/flatpak/runtime/org.kicad.KiCad.Library.Packages3D/*/*/active/files/3dmodels"),
                    "/usr/share/kicad/3dmodels", "/usr/share/kicad-packages3D"):
        found = sorted(glob.glob(pattern))
        if found:
            return found[0]
    for k, v in os.environ.items():
        if re.match(r"KICAD\d+_3DMODEL_DIR", k) and os.path.isdir(v):
            return v
    return None


def kicad_folder(src, kicad_dir, work):
    """The KiCad folder as on GitHub, with its git submodules (part libraries
    such as KiCadoodle), so 3D models stored with the project are found."""
    folder = os.path.join(work, "kicad")
    os.makedirs(folder, exist_ok=True)
    subprocess.run(["tar", "-x", "-C", folder], input=git(src.repo, "archive", src.ref, kicad_dir, binary=True), check=True)
    for line in git(src.repo, "ls-tree", "-r", src.ref, "--", kicad_dir).splitlines():
        meta, path = line.split("\t", 1)
        mode, kind, sha = meta.split()
        if kind != "commit":
            continue
        sub = os.path.join(src.repo, path)
        try:
            tar = git(sub, "archive", sha, binary=True)
        except RuntimeError:
            say("Note: submodule %s is not checked out at %s; its 3D models are skipped "
                "(run: git submodule update --init)" % (path, sha[:7]))
            continue
        os.makedirs(os.path.join(folder, path), exist_ok=True)
        subprocess.run(["tar", "-x", "-C", os.path.join(folder, path)], input=tar, check=True)
    return os.path.join(folder, kicad_dir)


def fix_model_paths(pcb_in, pcb_out):
    """Write a copy of the board whose library 3D models point at the KiCad
    installed here (e.g. a board saved in KiCad 9 opened by KiCad 10, which
    ships .step models only). Your own files are never changed."""
    major = kicad_major()
    lib = model_library()
    with open(pcb_in) as f:
        text = f.read()
    missing = set()

    def swap(m):
        rel = m.group(1)
        stem = os.path.splitext(rel)[0]
        new = stem + ".step"
        if lib and not os.path.exists(os.path.join(lib, new)):
            # renamed in a newer library: same package, last detail differs
            folder, name = os.path.split(stem)
            prefix = name.rsplit("_", 1)[0] + "_"
            try:
                close = sorted(n for n in os.listdir(os.path.join(lib, folder))
                               if n.startswith(prefix) and n.endswith(".step"))
            except OSError:
                close = []
            if close:
                new = os.path.join(folder, close[0])
            else:
                missing.add(name)
        return '(model "${KICAD%d_3DMODEL_DIR}/%s"' % (major, new)

    text = re.sub(r'\(model "\$\{KICAD\d*_?3DMODEL_DIR\}/([^"]+)"', swap, text)
    for m in re.finditer(r'\(model "([^"$][^"]*)"', text):
        if not os.path.exists(m.group(1)):
            missing.add(os.path.basename(m.group(1)))
    with open(pcb_out, "w") as f:
        f.write(text)
    if missing:
        say("No 3D model on this PC for: %s" % ", ".join(sorted(missing)))


def render_with_kicad(src, kicad_dir, project, side, work, quality="basic"):
    """Draw one side of the board with KiCad's own 3D viewer."""
    folder = os.path.join(work, "kicad", kicad_dir)
    pcb = os.path.join(folder, "render.kicad_pcb")
    if not os.path.exists(pcb):
        kicad_folder(src, kicad_dir, work)
        fix_model_paths(os.path.join(folder, project + ".kicad_pcb"), pcb)
        shutil.copy(os.path.join(folder, project + ".kicad_pro"), os.path.join(folder, "render.kicad_pro"))
    out = os.path.join(work, side + ".png")
    say("KiCad is rendering the %s side..." % side)
    r = subprocess.run(kicad_cli() + ["pcb", "render", "--side", side, "--quality", quality,
                                      "--background", "transparent", "--width", "2400",
                                      "--height", "1600", "-o", out, pcb], capture_output=True)
    if r.returncode != 0 or not os.path.exists(out):
        fail("KiCad could not render the board:\n" + r.stderr.decode(errors="replace"))
    with open(out, "rb") as f:
        return f.read()


def blender_cmd():
    if shutil.which("blender"):
        return ["blender"]
    if shutil.which("flatpak"):
        if subprocess.run(["flatpak", "info", "org.blender.Blender"], capture_output=True).returncode == 0:
            return ["flatpak", "run", "org.blender.Blender"]
    fail("Blender not found. Install it (e.g. from Flathub: org.blender.Blender), "
         "or use 'renders: kicad'.")


def render_with_blender(src, kicad_dir, project, work, samples, width, model, exposure=None):
    """KiCad exports the board as a 3D model, Blender renders it like a photo.
    Returns the top and bottom PNGs and, if asked, a web 3D model."""
    folder = kicad_folder(src, kicad_dir, work)
    pcb = os.path.join(folder, "render.kicad_pcb")
    fix_model_paths(os.path.join(folder, project + ".kicad_pcb"), pcb)
    shutil.copy(os.path.join(folder, project + ".kicad_pro"), os.path.join(folder, "render.kicad_pro"))
    glb = os.path.join(work, "board.glb")
    say("KiCad is exporting the 3D board...")
    r = subprocess.run(kicad_cli() + ["pcb", "export", "glb", "--subst-models", "--include-tracks",
                                      "--include-pads", "--include-zones", "--include-silkscreen",
                                      "--include-soldermask", "--cut-vias-in-body", "-f", "-o", glb, pcb],
                       capture_output=True)
    if not os.path.exists(glb):
        fail("KiCad could not export the board:\n" + r.stderr.decode(errors="replace"))
    script = os.path.join(work, "blender_render.py")
    shutil.copy(os.path.join(os.path.dirname(__file__), "blender_render.py"), script)
    out = os.path.join(work, "out")
    os.makedirs(out)
    say("Blender is rendering (%d samples; about a minute on a GPU)..." % samples)
    args = blender_cmd() + ["-b", "--factory-startup", "--python", script, "--",
                            glb, out, "--samples", str(samples), "--width", str(width)]
    if not model:
        args.append("--no-model")
    if exposure is not None:              # a fixed brightness from the settings file
        args += ["--exposure", str(exposure)]  # (otherwise Blender picks it by itself)
    proc = subprocess.Popen(args, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    for line in proc.stdout:
        if line.startswith("[board-render]"):
            say("  " + line[len("[board-render] "):].rstrip())
    proc.wait()
    pngs = {}
    for side in ("top", "bottom"):
        path = os.path.join(out, side + ".png")
        if not os.path.exists(path):
            fail("Blender did not make %s.png. Run again and read the lines above." % side)
        with open(path, "rb") as f:
            pngs[side] = f.read()
    model_path = os.path.join(out, "model.glb")
    return pngs, (model_path if model and os.path.exists(model_path) else None)


# ------------------------------------------------------------ main

def url_path(path):
    # Spaces etc. must be encoded, but characters such as & ( ) + are left as
    # they are: KiCanvas takes a sheet's file name from the end of its link
    # without decoding it, so "Battery%26BMS.kicad_sch" would not match the
    # "Battery&BMS.kicad_sch" that the root sheet asks for. A comma stays
    # encoded because the viewer uses commas to separate several files.
    return urllib.parse.quote(path, safe="/&()+=@$~!")


def human_size(n):
    for unit in ("B", "KB", "MB", "GB"):
        if n < 1024 or unit == "GB":
            return ("%d %s" if unit == "B" else "%.1f %s") % (n, unit)
        n /= 1024.0


def start_diagram(name, board_title):
    """Make a starter for a clickable block diagram, if there is no file yet.
    An existing file is never changed."""
    if not re.fullmatch(r"[A-Za-z0-9_-]+", name):
        fail("diagram: '%s' can only have letters, numbers, - and _" % name)
    path = os.path.join(BLOG, "_data", "diagrams", name + ".yml")
    if os.path.exists(path):
        return
    with open(os.path.join(BLOG, "tools", "board", "diagram-starter.yml")) as f:
        starter = f.read()
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w") as f:
        # json.dumps puts the title in quotes, so a ":" in it is safe
        f.write(starter.replace("MY BOARD", json.dumps(board_title, ensure_ascii=False)))
    say("Made a starter block diagram: _data/diagrams/%s.yml. Fill it in before you publish." % name)


def main():
    ap = argparse.ArgumentParser(description="Make or refresh a board page.")
    ap.add_argument("board", help="name of a file in tools/board/boards/, without .yml")
    ap.add_argument("--offline", action="store_true", help="do not fetch from GitHub first")
    args = ap.parse_args()

    slug = args.board
    cfg_path = os.path.join(BLOG, "tools", "board", "boards", slug + ".yml")
    if not os.path.exists(cfg_path):
        fail("No settings file %s. Copy tools/board/boards/_template.yml to start one." % cfg_path)
    with open(cfg_path) as f:
        cfg = yaml.safe_load(f)

    for key in ("title", "repo", "branch", "local_repo", "kicad_dir", "project"):
        if not cfg.get(key):
            fail("'%s' is missing in %s" % (key, cfg_path))

    print("Board page: %s" % cfg["title"])
    repo = os.path.expanduser(cfg["local_repo"])
    if not os.path.isdir(os.path.join(repo, ".git")):
        fail("%s is not a git repo. Clone %s there, or fix local_repo." % (repo, cfg["repo"]))
    src = Source(repo, cfg["branch"], args.offline)
    say("Using %s at commit %s (%s)" % (src.ref, src.commit, src.date))

    kdir = cfg["kicad_dir"].strip("/")
    project = cfg["project"]
    gh = "https://github.com/%s" % cfg["repo"]
    blob = lambda p: "%s/blob/%s/%s" % (gh, cfg["branch"], url_path(p))
    raw = lambda p: "%s/raw/%s/%s" % (gh, cfg["branch"], url_path(p))

    asset_dir = os.path.join(BLOG, "assets", "boards", slug)
    os.makedirs(asset_dir, exist_ok=True)
    asset_url = "/assets/boards/%s/" % slug

    # 1. Components
    parts, sheet_files = read_parts(src, kdir, project)
    rows = group_parts(parts)
    fitted = sum(r["qty"] for r in rows if not r["dnp"])
    with open(os.path.join(asset_dir, "components.csv"), "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["Qty", "References", "Value", "Part number", "Manufacturer",
                    "Package", "Footprint", "Description", "Datasheet", "Do not fit", "Schematic sheet"])
        for r in rows:
            w.writerow([r["qty"], r["refs"], r["value"], r["mpn"], r["manufacturer"], r["package"],
                        r["footprint"], r["description"], r["datasheet"], "yes" if r["dnp"] else "", r["sheets"]])
    no_mpn = [r for r in rows if not r["mpn"]]
    say("Components: %d parts in %d rows from %d schematic sheets (%d rows without a part number)"
        % (len(parts), len(rows), len(sheet_files), len(no_mpn)))

    # 2. Stackup
    pcb_path = "%s/%s.kicad_pcb" % (kdir, project)
    stackup = read_stackup(src, pcb_path)
    say("Stackup: %d copper layers, %.2f mm, %s" % (stackup["copper_layers"], stackup["thickness"], stackup["finish"]))

    # 3. Pictures (and the 3D model for the page's 3D view)
    renders = cfg.get("renders", "kicad")
    pictures = {}
    model_url = None
    work = workdir(slug)
    if renders == "blender":
        want_model = cfg.get("model3d", True)
        pngs, model = render_with_blender(src, kdir, project, work, int(cfg.get("render_samples", 256)),
                                          int(cfg.get("render_width", 2400)), want_model,
                                          cfg.get("render_exposure"))
        if model:
            shutil.copy(model, os.path.join(asset_dir, "model.glb"))
            model_url = asset_url + "model.glb"
            say("3D model for the page: %.1f MB" % (os.path.getsize(model) / 1e6))
    for side in ("top", "bottom"):
        if renders == "blender":
            png = pngs[side]
        elif renders == "kicad" or not (isinstance(renders, dict) and renders.get(side)):
            png = render_with_kicad(src, kdir, project, side, work, cfg.get("render_quality", "basic"))
        else:
            png = src.read("%s/%s" % (kdir, renders[side]), binary=True)
        w, h = save_picture(png, os.path.join(asset_dir, side + ".webp"))
        pictures[side] = {"src": asset_url + side + ".webp", "width": w, "height": h}
        say("Picture: %s side (%dx%d)" % (side, w, h))
    if not model_url and os.path.exists(os.path.join(asset_dir, "model.glb")):
        os.remove(os.path.join(asset_dir, "model.glb"))
    shutil.rmtree(work, ignore_errors=True)

    # 4. Block diagrams
    diagrams = []
    for i, d in enumerate(cfg.get("block_diagrams") or []):
        if d.get("diagram"):  # a clickable one, from _data/diagrams/
            start_diagram(str(d["diagram"]), cfg["title"])
            diagrams.append({"title": d.get("title", ""), "diagram": str(d["diagram"])})
            say("Block diagram: %s (clickable)" % d.get("title", d["diagram"]))
            continue
        ext = os.path.splitext(d["file"])[1].lower()
        name = "block-%d%s" % (i + 1, ext)
        with open(os.path.join(asset_dir, name), "wb") as f:
            f.write(src.read(d["file"], binary=True))
        diagrams.append({"title": d.get("title", ""), "src": asset_url + name, "source": blob(d["file"])})
        say("Block diagram: %s" % d.get("title", d["file"]))

    # 5. Downloads
    downloads = []
    for d in cfg.get("downloads") or []:
        p = "%s/%s" % (kdir, d["file"])
        downloads.append({"label": d["label"], "url": raw(p), "file": os.path.basename(p),
                          "size": human_size(src.size(p)), "icon": d.get("icon", "fas fa-download")})

    # 6. The data file the page reads
    data = {
        "title": cfg["title"],
        "description": cfg.get("description", "").strip(),
        "features": cfg.get("features") or [],
        "revision": str(cfg.get("revision", "")),
        "branch": cfg["branch"],
        "commit": src.commit,
        "updated": src.date,
        "github": "%s/tree/%s/%s" % (gh, cfg["branch"], url_path(kdir)),
        "pictures": pictures,
        "model": model_url,
        "downloads": downloads,
        "components": {
            "parts": len(parts),
            "fitted": fitted,
            "unique": len(rows),
            "no_mpn": len(no_mpn),
            "kinds": kind_summary(rows),
            "csv": asset_url + "components.csv",
            "rows": rows,
        },
        "stackup": stackup,
        "block_diagrams": diagrams,
        "schematic": [blob("%s/%s" % (kdir, s)) for s in sheet_files],
        "pcb": blob(pcb_path),
    }
    data_dir = os.path.join(BLOG, "_data", "boards")
    os.makedirs(data_dir, exist_ok=True)
    with open(os.path.join(data_dir, slug + ".yml"), "w") as f:
        f.write("# Made by tools/board/make_board.py from %s@%s. Do not edit by hand:\n"
                "# change tools/board/boards/%s.yml and run the script again.\n" % (cfg["repo"], src.commit, slug))
        yaml.safe_dump(data, f, allow_unicode=True, sort_keys=False, width=1000)
    say("Wrote _data/boards/%s.yml" % slug)

    # 7. The post (only the first time)
    posts = os.path.join(BLOG, "_posts")
    existing = [n for n in os.listdir(posts) if n.endswith(".md") and
                re.search(r"^board:\s*%s\s*$" % re.escape(slug), open(os.path.join(posts, n)).read(), re.M)]
    if existing:
        say("Post already there: _posts/%s (left as it is)" % existing[0])
    else:
        post = cfg.get("post") or {}
        date = str(post.get("date") or datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S +0530"))
        name = "%s-%s-Board.md" % (date[:10], re.sub(r"[^A-Za-z0-9]+", "-", cfg["title"]).strip("-"))
        fm = {
            "title": "%s – Board" % cfg["title"],
            "date": date,
            "categories": post.get("categories") or ["Hardware", "Boards"],
            "tags": post.get("tags") or [],
            "comments": True,
            "toc": False,
            "board": slug,
            # shown under the title, so the board block does not repeat it
            "description": re.sub(r"\s+", " ", cfg.get("description", "")).strip(),
            "image": {"path": pictures["top"]["src"], "alt": "%s, top side" % cfg["title"]},
        }
        with open(os.path.join(posts, name), "w") as f:
            f.write("---\n")
            yaml.safe_dump(fm, f, allow_unicode=True, sort_keys=False, width=1000)
            f.write("---\n\n"
                    "{% include board.html %}\n\n"
                    "<!-- Write anything else about the board below this line. -->\n")
        say("Made the post: _posts/%s" % name)

    print("Done.")


if __name__ == "__main__":
    main()
