import * as T from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
// Blog version of the "Xtail 3D" phone app. Build with build.sh, see docs/front-3d.md
const D=await (await fetch('data.json')).json();
// follow the light or dark mode of the blog page around the viewer
const root=document.documentElement,BG={light:'#e9ecea',dark:'#24282b'};
const theme=()=>{let m=null;try{m=parent.document.documentElement.getAttribute('data-mode')}catch(e){}return m||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light')};
root.dataset.theme=theme();
const $=s=>document.querySelector(s),V=a=>new T.Vector3(...a),rad=Math.PI/180;
const stage=$('#stage'),cv=$('#c'),sheet=$('#sheet'),info=$('#info'),lab=$('#lab'),note=$('#note');
const NOTE='Drag to turn, zoom in and out, tap a part.\nOnly for looking, not for cutting.';
const esc=s=>s.replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
let R;try{R=new T.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'low-power'})}catch(e){const f=$('#fail');f.hidden=false;f.textContent='This browser could not start the 3D view. Try the newest Chrome, Edge, Firefox or Safari.';throw e}
R.setPixelRatio(Math.min(devicePixelRatio||1,2.5));
const scene=new T.Scene();scene.background=new T.Color(BG[root.dataset.theme]);scene.add(new T.HemisphereLight('#ffffff','#8a9099',2.2));
const sun=new T.DirectionalLight('#ffffff',2.1);scene.add(sun,sun.target);
const cam=new T.PerspectiveCamera(28,1,20,8000);cam.up.set(0,0,1);
const ctl=new OrbitControls(cam,cv);ctl.enableDamping=true;ctl.dampingFactor=.12;ctl.minDistance=120;ctl.maxDistance=4500;ctl.zoomSpeed=1.1;
// the wheel scrolls the blog post until the reader has clicked on the model
cv.addEventListener('wheel',e=>{if(!ctl.enabled||!touched)e.stopImmediatePropagation()},{capture:true});let touched=false;cv.addEventListener('pointerdown',()=>{touched=true});
// ---------- model
const buf=(s,C)=>new C(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer);
const axis=V(D.steer[1]).normalize(),hub=V(D.steer[0]);
const steer=new T.Group();steer.position.copy(hub);const inner=new T.Group();inner.position.copy(hub).negate();steer.add(inner);scene.add(steer);
const parts=D.parts.map(p=>{
  let g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(buf(p.pos,Float32Array),3));if(p.nrm)g.setAttribute('normal',new T.BufferAttribute(buf(p.nrm,Float32Array),3));g.setIndex(new T.BufferAttribute(buf(p.idx,Uint32Array),1));
  if(!p.nrm){g=g.toNonIndexed();g.computeVertexNormals()}
  if(p.m&&!p.pivot)g.applyMatrix4(new T.Matrix4().fromArray(p.m));
  const glass=p.id=='windshield';
  const mat=new T.MeshStandardMaterial({color:p.color,roughness:.6,metalness:0,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1});
  const mesh=new T.Mesh(g,mat),line=new T.LineSegments(new T.EdgesGeometry(g,30),new T.LineBasicMaterial({color:root.dataset.theme=='dark'?'#050607':'#101214',transparent:true,opacity:.5}));
  const node=new T.Group();node.add(mesh,line);if(p.pivot)node.position.fromArray(p.pivot);
  (p.id=='tank'?scene:inner).add(node);
  const q={...p,mesh,line,mat,node,glass,home:node.position.clone(),on:true};mesh.userData.p=q;return q});
const sets=[];for(const p of parts){let s=sets.find(s=>s.key==p.set);if(!s)sets.push(s={key:p.set,name:p.name,num:p.num,frame:p.frame,color:p.color,parts:[]});s.parts.push(p)}
// ---------- state
const st={tab:null,ghost:false,sel:null,turn:0,wide:0,small:0,apart:0,pts:[]};
let need=true;const draw=()=>{need=true};
function look(){for(const p of parts){p.node.visible=p.on;const op=p.glass?(st.ghost?.12:.45):(st.ghost&&!p.frame?.14:1);
  p.mat.transparent=op<1;p.mat.opacity=op;p.mat.depthWrite=op>=1;p.mat.needsUpdate=true;p.line.material.opacity=op<1?.22:.5;p.mesh.renderOrder=op<1?5:0;p.mat.emissive.set(st.sel==p?'#8a3000':'#000000')}draw()}
function pose(){steer.quaternion.setFromAxisAngle(axis,st.turn*rad);for(const p of parts){p.node.position.copy(p.home).addScaledVector(V(p.ex),st.apart/100);if(p.pivot)p.node.rotation.x=(p.id=='wide_lamp'?st.wide:st.small)*rad}draw()}
// ---------- camera
const VW={corner:[.75,-1,.35],front:[0,-1,.02],rider:[0,1,.55],left:[1,0,.02],right:[-1,0,.02],top:[0,-.02,1]};
let fly=null;
function frame(dir,now){const b=new T.Box3();scene.updateMatrixWorld(true);for(const p of parts)if(p.on)b.expandByObject(p.mesh);if(b.isEmpty())b.set(V([-200,-150,0]),V([200,200,450]));
  const c=b.getCenter(new T.Vector3()),d=dir?V(dir).normalize():cam.position.clone().sub(ctl.target).normalize();
  // fit what is visible
  const f=d.clone().negate(),r=new T.Vector3().crossVectors(f,cam.up).normalize(),u=new T.Vector3().crossVectors(r,f),tv=Math.tan(cam.fov*rad/2),th=tv*cam.aspect;let dist=0;
  const q=new T.Vector3();for(const p of parts)if(p.on){const a=p.mesh.geometry.attributes.position,n=Math.max(1,a.count>>9);for(let i=0;i<a.count;i+=n){q.fromBufferAttribute(a,i).applyMatrix4(p.mesh.matrixWorld).sub(c);const z=q.dot(d);dist=Math.max(dist,Math.abs(q.dot(r))/th+z,Math.abs(q.dot(u))/tv+z)}}
  dist=dist||1200;
  const to={p:c.clone().addScaledVector(d,dist*1.09),t:c};
  if(now||matchMedia('(prefers-reduced-motion:reduce)').matches){cam.position.copy(to.p);ctl.target.copy(c);fly=null;ctl.update()}else fly={t0:performance.now(),d0:cam.position.clone().sub(ctl.target),c0:ctl.target.clone(),d1:to.p.clone().sub(c),c1:c};draw()}
function flying(t){const k=Math.min(1,(t-fly.t0)/420),e=k*k*(3-2*k),s0=new T.Spherical().setFromVector3(zy(fly.d0)),s1=new T.Spherical().setFromVector3(zy(fly.d1));let dt=s1.theta-s0.theta;dt=Math.atan2(Math.sin(dt),Math.cos(dt));
  const s=new T.Spherical(s0.radius+(s1.radius-s0.radius)*e,s0.phi+(s1.phi-s0.phi)*e,s0.theta+dt*e),v=new T.Vector3().setFromSpherical(s);ctl.target.lerpVectors(fly.c0,fly.c1,e);cam.position.set(v.x,-v.z,v.y).add(ctl.target);if(k>=1)fly=null;need=true}
const zy=v=>new T.Vector3(v.x,v.z,-v.y);
ctl.addEventListener('start',()=>{fly=null});ctl.addEventListener('change',draw);
function size(){const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();draw()}
new ResizeObserver(size).observe(stage);
// ---------- tap
const ray=new T.Raycaster(),pt=(x,y)=>{const b=cv.getBoundingClientRect();return new T.Vector2((x-b.left)/b.width*2-1,1-(y-b.top)/b.height*2)};
let dn=null;
cv.addEventListener('pointerdown',e=>{dn=dn||!e.isPrimary?null:{x:e.clientX,y:e.clientY,t:e.timeStamp};});
cv.addEventListener('pointercancel',()=>dn=null);
cv.addEventListener('pointerup',e=>{const d=dn;dn=null;if(!d||Math.hypot(e.clientX-d.x,e.clientY-d.y)>9||e.timeStamp-d.t>600)return;tap(e.clientX,e.clientY)});
function hit(x,y){ray.setFromCamera(pt(x,y),cam);const h=ray.intersectObjects(parts.filter(p=>p.on).map(p=>p.mesh),false);const clear=p=>p.glass||(st.ghost&&!p.frame);
  return h.find(a=>!clear(a.object.userData.p))||(st.tab=='measure'?null:h[0])||null}
function tap(x,y){const h=hit(x,y);if(st.tab=='measure'){if(h)addPoint(h,x,y);return}st.sel=h?h.object.userData.p:null;look();card()}
function card(){const p=st.sel;info.hidden=!p;if(!p)return;const side=/_l$/.test(p.id)?' (your left)':/_r$/.test(p.id)?' (your right)':'';
  info.innerHTML=`<button class="x" aria-label="Close">×</button><h2>${p.num?`<span class="num" style="background:${p.color}">${p.num}</span>`:''}${esc(p.name)}${side}</h2><p>${esc(p.about)}</p><div class="row"><button class="btn" data-a="hide">Hide it</button><button class="btn" data-a="only">Show only this</button></div>`;
  info.onclick=e=>{const a=e.target.dataset.a;if(a=='hide')parts.forEach(q=>{if(q==p)q.on=false});else if(a=='only')parts.forEach(q=>q.on=q.set==p.set);else if(!e.target.classList.contains('x'))return;st.sel=null;clearPts();look();card();panel();if(a=='only')frame()}}
// ---------- measure
const mk=new T.Group();scene.add(mk);
function addPoint(h,x,y){const m=h.object,a=m.geometry.attributes.position,b=cv.getBoundingClientRect();let best=null,bd=26;const v=new T.Vector3(),s=new T.Vector3();
  // snap to a corner only if it is close to the finger and close to the surface that was touched
  for(let i=0;i<a.count;i++){v.fromBufferAttribute(a,i).applyMatrix4(m.matrixWorld);s.copy(v).project(cam);const d=Math.hypot((s.x+1)/2*b.width+b.left-x,(1-s.y)/2*b.height+b.top-y);if(d<bd&&v.distanceTo(cam.position)<h.distance+25){bd=d;best=v.clone()}}
  if(st.pts.length>1)st.pts=[];st.pts.push(best||h.point.clone());marks();panel()}
function marks(){mk.clear();st.pts.forEach(p=>{const m=new T.Mesh(new T.SphereGeometry(1,16,12),new T.MeshBasicMaterial({color:'#d81b1b',depthTest:false}));m.position.copy(p);m.renderOrder=20;mk.add(m)});
  if(st.pts.length==2){const l=new T.Line(new T.BufferGeometry().setFromPoints(st.pts),new T.LineBasicMaterial({color:'#d81b1b',depthTest:false}));l.renderOrder=19;mk.add(l)}draw()}
function clearPts(){st.pts=[];marks()}
function place(){for(const m of mk.children)if(m.isMesh)m.scale.setScalar(cam.position.distanceTo(m.position)*.0075);
  lab.hidden=st.pts.length<2;if(st.pts.length==2){const q=st.pts[0].clone().add(st.pts[1]).multiplyScalar(.5).project(cam),w=stage.clientWidth,h=stage.clientHeight;lab.textContent=st.pts[0].distanceTo(st.pts[1]).toFixed(1)+' mm';lab.style.transform=`translate(${(q.x+1)/2*w}px,${(1-q.y)/2*h}px) translate(-50%,-150%)`;if(q.z>1)lab.hidden=true}}
// ---------- panels
const slider=(k,t,lo,hi,u)=>`<label class="sl">${t}<span>${st[k]}${u}</span><input type="range" data-k="${k}" data-u="${u}" min="${lo}" max="${hi}" step="1" value="${st[k]}"></label>`;
const press=(a,t,on)=>`<button class="btn" data-a="${a}"${on===undefined?'':` aria-pressed="${on}"`}>${t}</button>`;
const onlyFrame=()=>parts.every(p=>p.on==!!p.frame);
function panel(){document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-selected',b.dataset.t==st.tab));sheet.hidden=!st.tab;const y=sheet.scrollTop;let h='';
  if(st.tab=='view')h=`<div class="views">${[['corner','Corner'],['front','Front'],['rider','Rider side'],['left','Left'],['right','Right'],['top','Top']].map(([k,t])=>press('v:'+k,t)).join('')}</div><div class="row">${press('frameonly','Steel frame only',onlyFrame())}${press('ghost','See-through bike',st.ghost)}</div>`;
  if(st.tab=='parts'){const li=f=>sets.filter(s=>!!s.frame==f).map(s=>{const on=s.parts.some(p=>p.on);return `<div class="li${on?'':' off'}"><button class="nm" data-a="s:${s.key}">${s.num?`<span class="num" style="background:${s.color}">${s.num}</span>`:`<span class="dot" style="background:${s.color}"></span>`}${esc(s.name)}</button><button class="tg" data-a="t:${s.key}" aria-label="${on?'Hide':'Show'} ${esc(s.name)}">${on?'Hide':'Show'}</button></div>`}).join('');
    h=`<div class="row">${press('all','Show all')}${press('frameonly','Steel frame only',onlyFrame())}</div><h3 style="margin-top:14px">Steel frame, to make</h3>${li(true)}<h3 style="margin-top:14px">Bike and lamps</h3>${li(false)}`}
  if(st.tab=='move')h=slider('turn','Turn the handlebar',-35,35,'°')+slider('wide','Tilt the headlight',-12,12,'°')+slider('small','Tilt the small lamps',-12,12,'°')+slider('apart','Take the parts apart',0,100,'%')+`<div class="row">${press('straight','Put everything back')}</div>`;
  if(st.tab=='measure'){const n=st.pts.length;let t=n==0?'Tap the first point. It jumps to the nearest corner.':n==1?'Now tap the second point.':'';if(n==2){const d=st.pts[0].clone().sub(st.pts[1]);t=`<b style="color:var(--ink)">${d.length().toFixed(1)} mm straight.</b> Sideways ${Math.abs(d.x).toFixed(1)}, front to back ${Math.abs(d.y).toFixed(1)}, up ${Math.abs(d.z).toFixed(1)}. Tap again for a new one.`}
    h=`<p class="help">${t}</p><p class="help">Only for checking. For cutting, use the paper patterns and measure your real bike.</p>${n?`<div class="row">${press('clear','Clear')}</div>`:''}`}
  sheet.innerHTML='<div>'+h+'</div>';sheet.scrollTop=y;note.textContent=st.tab=='measure'?'':NOTE}
function setTab(t){st.tab=st.tab==t?null:t;sheet.scrollTop=0;if(st.tab=='measure'){st.sel=null;if(st.apart){st.apart=0;pose()}look();card()}else clearPts();panel()}
document.querySelector('nav').onclick=e=>{const b=e.target.closest('button');if(b)setTab(b.dataset.t)};
sheet.addEventListener('input',e=>{const k=e.target.dataset.k;if(!k)return;st[k]=+e.target.value;e.target.previousElementSibling.textContent=st[k]+e.target.dataset.u;clearPts();pose()});
sheet.addEventListener('change',e=>{if(e.target.dataset.k=='apart')frame()});
sheet.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;const [a,...r]=b.dataset.a.split(':'),k=r.join(':');
  if(a=='v'){frame(VW[k]);return}
  if(a=='clear')clearPts();
  if(a=='ghost')st.ghost=!st.ghost;
  if(a=='all')parts.forEach(p=>p.on=true);
  if(a=='frameonly'){const o=onlyFrame();parts.forEach(p=>p.on=o||!!p.frame)}
  if(a=='t'){const s=sets.find(s=>s.key==k),on=s.parts.some(p=>p.on);s.parts.forEach(p=>p.on=!on);if(st.sel&&!st.sel.on)st.sel=null}
  if(a=='s'){const s=sets.find(s=>s.key==k);s.parts.forEach(p=>p.on=true);st.sel=s.parts[0]}
  if(a=='straight'){st.turn=st.wide=st.small=st.apart=0;pose()}
  if(a!='s'&&st.sel&&!st.sel.on)st.sel=null;
  look();card();panel();if(['all','frameonly','straight'].includes(a))frame()});
$('#reset').onclick=()=>{Object.assign(st,{ghost:false,sel:null,turn:0,wide:0,small:0,apart:0});parts.forEach(p=>p.on=true);clearPts();pose();look();card();panel();frame(VW.corner)};
// ---------- go
size();look();pose();panel();frame(VW.corner,true);
R.setAnimationLoop(t=>{if(document.hidden)return;if(fly)flying(performance.now());ctl.update();if(!need)return;need=false;sun.position.copy(cam.position).add(new T.Vector3(500,200,900));sun.target.position.copy(ctl.target);place();R.render(scene,cam)});
document.addEventListener('visibilitychange',draw);cv.addEventListener('webglcontextrestored',draw);
window.ready=1;
try{new MutationObserver(()=>{root.dataset.theme=theme();scene.background.set(BG[root.dataset.theme]);draw()}).observe(parent.document.documentElement,{attributes:true,attributeFilter:['data-mode']})}catch(e){}
