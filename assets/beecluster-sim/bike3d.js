// 3D scene for the simulation: the bike, and a trail made from the same route as the map.
// Units are metres. Bike: x forward, y up, z to the rider's right, origin on the ground between the wheels.
// The bike is modelled here in code after the owner's side-on photo of their Xpulse 200 4V. The far side, front and back are estimated.
// No outside 3D model is used, and the maker's badge is left out.
window.Bike3D=(canvas,route)=>{
const T=THREE,V=(x,y,z=0)=>new T.Vector3(x,y,z),PI=Math.PI,cl=(v,a,b)=>Math.max(a,Math.min(b,v));
const R=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;R.toneMapping=T.ACESFilmicToneMapping;R.localClippingEnabled=true;
const scene=new T.Scene(),cam=new T.PerspectiveCamera(30,2,.05,2500);

// ---------- textures and materials ----------
const tex=(w,h,f,rx=1,ry=1,srgb=1)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rx,ry);t.anisotropy=4;if(srgb)t.colorSpace=T.SRGBColorSpace;return t};
let sd=11;const rnd=()=>(sd=sd*16807%2147483647)/2147483647;
const noise=(base,spread,n,s)=>(x,w,h)=>{x.fillStyle=base;x.fillRect(0,0,w,h);for(let i=0;i<n;i++){const v=rnd()<.5?0:255;x.fillStyle=`rgba(${v},${v},${v},${rnd()*spread})`;const r=rnd()*s+1;x.beginPath();x.ellipse(rnd()*w,rnd()*h,r,r*.7,rnd()*3,0,7);x.fill()}};
const grain=tex(128,128,noise('#808080',.5,2600,1.2),3,3,0);
const M=(color,rough,metal=0,o={})=>new T.MeshStandardMaterial({color,roughness:rough,metalness:metal,...o});
const paint=c=>new T.MeshPhysicalMaterial({color:c,roughness:.38,metalness:.02,clearcoat:1,clearcoatRoughness:.07,side:T.DoubleSide});
const m={white:paint('#e9ebea'),red:paint('#c4141b'),black:M('#121314',.55,.1,{side:T.DoubleSide}),plastic:M('#1b1d1f',.72,0,{bumpMap:grain,bumpScale:.4,side:T.DoubleSide}),seat:M('#17181a',.85,0,{bumpMap:grain,bumpScale:1.2}),
 frame:M('#1a1c1e',.38,.5),alloy:M('#b9bdc0',.34,.95),dark:M('#4b4f53',.42,.85),case_:M('#6b6f73',.48,.8),chrome:M('#f0f2f4',.08,1),steel:M('#8d9195',.3,1),pipe:M('#8d6c50',.34,.9),rubber:M('#191715',.92,0,{bumpMap:grain,bumpScale:.8}),knob:M('#1f1b17',.97),brz:M('#8c7d5e',.38,.9),
 rim:M('#17181a',.3,.7),fork:M('#26282a',.35,.7),spring:M('#e7e9ea',.35,.3),gold:M('#b8893a',.3,.9),glass:new T.MeshPhysicalMaterial({color:'#dfeaf0',roughness:.04,transparent:true,opacity:.28,clearcoat:1,side:T.DoubleSide}),smoke:new T.MeshPhysicalMaterial({color:'#22282c',roughness:.06,transparent:true,opacity:.5,clearcoat:1,side:T.DoubleSide}),
 clear:new T.MeshPhysicalMaterial({color:'#eaf2f6',roughness:.03,transparent:true,opacity:.34,clearcoat:1,side:T.DoubleSide}),
 lamp:M('#ffffff',.3,0,{emissive:'#fff3d6',emissiveIntensity:2.2}),amber:M('#ff8a00',.35,0,{emissive:'#ff7a00',emissiveIntensity:.25}),tail:M('#a00d0d',.35,0,{emissive:'#ff1505',emissiveIntensity:.6}),screen:M('#000000',.2,0,{emissive:'#7bc96a',emissiveIntensity:.9}),plate:M('#e9e9e2',.6),batt:M('#20242a',.5,.05),term:M('#c4141b',.5),fuel:new T.MeshPhysicalMaterial({color:'#ff9d1c',emissive:'#ff8a00',emissiveIntensity:.35,roughness:.15,transparent:true,opacity:.75,side:T.DoubleSide})};
// materials that fade out so that the part inside can be seen
// Paint scheme. The top half of the picture is the left side of the bike, the bottom half is the right side.
const X=u=>.75-(u-376)/357,Y=v=>(552-v)/357,LV={x0:-.75,x1:1,y0:.45,y1:1.05};
const livery=tex(2048,1404,(c,W,H)=>{const s=1170/357;c.fillStyle='#eceeee';c.fillRect(0,0,W,H);const poly=(p,f)=>{c.fillStyle=f;c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill()};
 for(const k of[0,1]){const base=()=>k?c.setTransform(-s,0,0,s,1.5*1170+376*s,1.05*1170-552*s+702):c.setTransform(s,0,0,s,.25*1170-376*s,1.05*1170-552*s);c.save();c.setTransform(1,0,0,1,0,0);c.beginPath();c.rect(0,k*702,W,702);c.clip();base();
  const B=c.createLinearGradient(520,190,690,270);B.addColorStop(0,'#1c2f86');B.addColorStop(.5,'#2b48b0');B.addColorStop(1,'#16246b');
  poly([[505,206],[530,208],[548,213],[572,221],[578,212],[602,209],[632,216],[655,234],[672,250],[690,268],[725,268],[725,150],[500,150]],B);poly([[540,206],[565,201],[590,203],[566,205]],'#5c76d0');
  poly([[582,268],[598,277],[607,280],[600,270],[622,281],[651,294],[634,296],[612,289],[618,296],[600,296],[590,286],[596,284]],B);
  poly([[731,296],[744,303],[747,343],[733,335]],B);poly([[757,294],[767,292],[767,336],[757,326]],B);
  const word=(w,x,y,rot,font,f,wd)=>{c.save();c.font=font;const q=wd||c.measureText(w).width;if(k){c.translate(x+q*Math.cos(rot),y+q*Math.sin(rot));c.scale(-1,1);c.rotate(-rot)}else{c.translate(x,y);c.rotate(rot)}c.fillStyle=f;c.fillText(w,0,0,q);c.restore()};
  word('200',556,248,.21,'italic 900 47px Inter,Arial,sans-serif',B,96);
  poly([[548,247],[563,240],[590,250],[640,262],[600,256],[575,250]],'#eceeee');
  poly([[566,230],[572,224],[600,219],[604,209],[610,218],[636,216],[612,223],[604,238],[600,224]],'#e01a22');word('PULSE',607,232,.24,'italic 800 16px Inter,Arial,sans-serif','#ffffff',56);
  word('4V',537,280,.02,'italic 900 11px Inter,Arial,sans-serif','#d11f26',15);poly([[552,280],[569,280],[567,282],[552,282]],'#1c2f86');c.restore();if(!k&&window.LIVERY){const im=new Image();im.onload=()=>{base();c.save();c.beginPath();[[500,185],[725,185],[725,305],[500,305]].forEach(p=>c.lineTo(...p));c.clip();c.drawImage(im,500,185,225,120);c.restore();livery.needsUpdate=true};im.src=LIVERY}}},1,1);
livery.wrapS=livery.wrapT=T.ClampToEdgeWrapping;livery.anisotropy=8;
m.livery=paint('#ffffff');m.livery.map=livery;m.side=m.livery.clone();m.tank=m.livery.clone();m.sideD=m.plastic.clone();m.seatF=m.seat.clone();
for(const k of['side','tank','sideD','seatF'])m[k].transparent=true;
// flat projection of the paint scheme, chosen per triangle so that lettering reads correctly on both sides
const dress=o=>{const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry,p=g.attributes.position,uv=[];for(let i=0;i<p.count;i+=3){const R=p.getZ(i)+p.getZ(i+1)+p.getZ(i+2)>0;for(let j=i;j<i+3;j++){const x=p.getX(j),y=p.getY(j),u=(R?x-LV.x0:LV.x1-x)*1170/2048,v=1-cl((LV.y1-y)*1170,2,700)/1404-(R?.5:0);uv.push(u,v)}}g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));o.geometry=g;return o};

// ---------- shape helpers ----------
const bike=new T.Group(),body=new T.Group();bike.add(body);
const add=(g,mat,p=body)=>{const o=g.isObject3D?g:new T.Mesh(g,mat);o.traverse(q=>{if(q.isMesh){q.castShadow=!q.material.transparent||q.material===m.side||q.material===m.tank;q.receiveShadow=true}});p.add(o);return o};
const tube=(pts,r,mat,p,seg=48)=>add(new T.TubeGeometry(new T.CatmullRomCurve3(pts,false,'centripetal'),seg,r,12),mat,p);
const cyl=(a,b,r1,r2,mat,p,n=24)=>{const d=b.clone().sub(a),o=add(new T.CylinderGeometry(r2,r1,d.length(),n),mat,p);o.position.copy(a).addScaledVector(d,.5);o.quaternion.setFromUnitVectors(V(0,1),d.normalize());return o};
const rbox=(w,h,d,r,mat,x=0,y=0,z=0,p)=>{const s=new T.Shape(),a=w/2-r,b=h/2-r,e=Math.min(r,d/2.1)*.6;s.moveTo(-a,-h/2+e);s.absarc(a-e,-b+e,Math.max(r-0,.0005),-PI/2,0);s.absarc(a-e,b-e,r,0,PI/2);s.absarc(-a+e,b-e,r,PI/2,PI);s.absarc(-a+e,-b+e,r,PI,1.5*PI);const g=new T.ExtrudeGeometry(s,{depth:d-2*e,bevelSize:e,bevelThickness:e,bevelSegments:3,curveSegments:6});g.translate(0,0,-d/2+e);const o=add(g,mat,p);o.position.set(x,y,z);return o};
// turned part whose axis is z
const turn=(prof,mat,x,y,z,p,n=48)=>{const g=new T.LatheGeometry(prof.map(q=>new T.Vector2(q[0],q[1])),n);g.rotateX(PI/2);const o=add(g,mat,p);o.position.set(x,y,z);return o};
const cr=(a,b,c,d,t)=>.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t);
// smooth body through sections [x, bottom, top, half width, squareness, narrower at top]
const loft=(S,mat,p,N=40,A=36)=>{const pos=[],ix=[],uv=[];for(let i=0;i<=N;i++){const u=i/N*(S.length-1),k=Math.min(S.length-2,u|0),t=u-k,q=j=>{const s=c=>S[cl(c,0,S.length-1)][j]??(j===4?2.6:0);return cr(s(k-1),s(k),s(k+1),s(k+2),t)};const[x,b,tp,w,n,ta]=[0,1,2,3,4,5].map(q);
  for(let a=0;a<A;a++){const f=a/A*2*PI,c=Math.cos(f),s=Math.sin(f),sy=Math.sign(s)*Math.abs(s)**(2/n),sz=Math.sign(c)*Math.abs(c)**(2/n);pos.push(x,(b+tp)/2+(tp-b)/2*sy,sz*w*(1-ta*(sy+1)/2));uv.push(i/N*2,a/A*4)}}
 for(let i=0;i<N;i++)for(let a=0;a<A;a++){const b=(a+1)%A,p0=i*A+a,p1=i*A+b,p2=p0+A,p3=p1+A;ix.push(p0,p1,p2,p1,p3,p2)}
 for(const[e,f]of[[0,1],[N,0]]){const c=pos.length/3,o=e*A;let y=0;for(let a=0;a<A;a++)y+=pos[(o+a)*3+1]/A;pos.push(pos[o*3]+(f?-.006:.006),y,0);uv.push(0,0);for(let a=0;a<A;a++){const b=(a+1)%A;f?ix.push(c,o+b,o+a):ix.push(c,o+a,o+b)}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();return add(g,mat,p)};
// curved panel between two edges, on both sides of the bike when mirror is set
const patch=(top,bot,bulge,mat,mirror=true,p,th=.006)=>{const N=28,H=10,make=s=>{const c1=new T.CatmullRomCurve3(top),c2=new T.CatmullRomCurve3(bot),pos=[],ix=[],uv=[];for(let l=0;l<2;l++)for(let i=0;i<=N;i++){const a=c1.getPoint(i/N),b=c2.getPoint(i/N);for(let j=0;j<=H;j++){const t=j/H,q=a.clone().lerp(b,t);const k=bulge*Math.sin(PI*t)*Math.sin(PI*(.15+.7*i/N))-l*th;pos.push(q.x,q.y,(q.z+k)*s);uv.push(i/N,t)}}
  const W=H+1,L=(N+1)*W;for(let i=0;i<N;i++)for(let j=0;j<H;j++){const a=i*W+j,b=a+1,c=a+W,d=c+1;ix.push(a,b,c,b,d,c,L+a,L+c,L+b,L+b,L+c,L+d)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));if(s<0)ix.reverse();g.setIndex(ix);g.computeVertexNormals();add(g,mat,p)};make(1);if(mirror)make(-1)};
const both=f=>{f(1);f(-1)};

// shaped panel from an outline measured on the side view, on both sides
const plate=(out,z,th,mat,o={})=>{const res=[];for(const s of o.one?[o.one]:[1,-1]){const sh=new T.Shape(),P=out.map(([u,v])=>o.m?[u,v]:[X(u),Y(v)]),rr=o.r??.008,path=(c,P)=>{const n=P.length;for(let i=0;i<n;i++){const a=P[(i+n-1)%n],b=P[i],d=P[(i+1)%n],l1=Math.hypot(a[0]-b[0],a[1]-b[1]),l2=Math.hypot(d[0]-b[0],d[1]-b[1]),k1=Math.min(rr/l1,.45),k2=Math.min(rr/l2,.45),p=[b[0]+(a[0]-b[0])*k1,b[1]+(a[1]-b[1])*k1],q=[b[0]+(d[0]-b[0])*k2,b[1]+(d[1]-b[1])*k2];i?c.lineTo(...p):c.moveTo(...p);c.quadraticCurveTo(...b,...q)}c.closePath()};path(sh,P);
 for(const h of o.holes||[]){const c=new T.Path();path(c,h.map(([u,v])=>[X(u),Y(v)]));sh.holes.push(c)}
 const g=new T.ExtrudeGeometry(sh,{depth:th,bevelSize:.003,bevelThickness:.004,bevelSegments:3,curveSegments:5}),p=g.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,(p.getZ(i)+(typeof z==='function'?z(p.getX(i),p.getY(i)):z)));if(s<0){g.scale(1,1,-1);for(let i=0;i<p.count;i+=3){for(const a of[p]){const x=a.getX(i),y=a.getY(i),q=a.getZ(i);a.setXYZ(i,a.getX(i+1),a.getY(i+1),a.getZ(i+1));a.setXYZ(i+1,x,y,q)}}}g.computeVertexNormals();const e=add(g,mat,o.p);if(mat.map===livery)dress(e);res.push(e)}return res};

// ---------- wheels ----------
const FA=V(.75,.345),RA=V(-.66,.325);
const wheel=(R,rimR,w,c,front)=>{const g=new T.Group();g.position.copy(c);const mid=(R+rimR)/2,h=(R-rimR)/2,tm=front?(m.tyF=m.rubber.clone()):(m.tyR=m.rubber.clone()),km=front?(m.knF=m.knob.clone()):(m.knR=m.knob.clone());
 const pr=[];for(let i=0;i<=28;i++){const a=i/28*2*PI,s=Math.sin(a),co=Math.cos(a);pr.push([mid+h*Math.sign(co)*Math.abs(co)**.85,w/2*Math.sign(s)*Math.abs(s)**.8])}turn(pr,tm,0,0,0,g,72);
 const n=front?46:42,kg=new T.BoxGeometry(.016,.026,.024),rows=[[-.36,.92,.35],[-.13,1,0],[.13,1,0],[.36,.92,-.35]],im=new T.InstancedMesh(kg,km,n*4),d=new T.Object3D();let q=0;
 for(let i=0;i<n;i++)rows.forEach(([z,k,t],r)=>{const a=(i+(r%2?.5:0))/n*2*PI,rr=mid+h*(r===0||r===3?.86:1.0)-.001;d.position.set(Math.cos(a)*rr,Math.sin(a)*rr,z*w);d.rotation.set(0,0,a);d.rotateY(-t*1.7);d.scale.set(1,1,front?.85:1.15);d.updateMatrix();im.setMatrixAt(q++,d.matrix)});im.castShadow=im.receiveShadow=true;g.add(im);
 const rw=w*.36;turn([[rimR+.012,-rw],[rimR+.012,-rw+.006],[rimR-.004,-rw+.01],[rimR-.012,-rw*.3],[rimR-.012,rw*.3],[rimR-.004,rw-.01],[rimR+.012,rw-.006],[rimR+.012,rw],[rimR-.006,rw],[rimR-.02,rw*.35],[rimR-.02,-rw*.35],[rimR-.006,-rw],[rimR+.012,-rw]],m.rim,0,0,0,g,72);
 turn([[.0,-.062],[.03,-.062],[.046,-.05],[.046,-.044],[.026,-.036],[.026,.036],[.046,.044],[.046,.05],[.03,.062],[0,.062]],m.alloy,0,0,0,g);
 const sp=new T.InstancedMesh(new T.CylinderGeometry(.0016,.0016,1,6),m.chrome,36);for(let i=0;i<36;i++){const a=i/36*2*PI,s=i%2?1:-1,o=(i%4<2?1:-1)*.62,A=V(Math.cos(a+o)*.043,Math.sin(a+o)*.043,.046*s),B=V(Math.cos(a)*(rimR-.014),Math.sin(a)*(rimR-.014),.004*s),v=B.clone().sub(A);d.position.copy(A).addScaledVector(v,.5);d.scale.set(1,v.length(),1);d.quaternion.setFromUnitVectors(V(0,1),v.normalize());d.updateMatrix();sp.setMatrixAt(i,d.matrix)}g.add(sp);
 const r=front?.138:.11,z=front?-.072:.078,s=new T.Shape();for(let i=0;i<=120;i++){const a=i/120*2*PI,x=r+.0035*Math.cos(a*12);i?s.lineTo(x*Math.cos(a),x*Math.sin(a)):s.moveTo(x,0)}const ho=(x,y,q)=>{const p=new T.Path();p.absarc(x,y,q,0,2*PI);s.holes.push(p)};ho(0,0,r*.66);for(let i=0;i<36;i++){const a=i/36*2*PI;ho(Math.cos(a)*r*(.77+.075*(i%3)),Math.sin(a)*r*(.77+.075*(i%3)),.0042)}
 const dg=new T.ExtrudeGeometry(s,{depth:.004,bevelEnabled:false,curveSegments:10});const dm=add(dg,front?(m.discF=m.brz.clone()):(m.discR=m.brz.clone()),g);dm.position.z=z;for(let i=0;i<6;i++){const a=i/6*2*PI;cyl(V(Math.cos(a)*.04,Math.sin(a)*.04,z+.002),V(Math.cos(a+.25)*r*.7,Math.sin(a+.25)*r*.7,z+.002),.0055,.0055,m.black,g,8)}
 if(!front){const t=new T.Shape();for(let i=0;i<=78;i++){const a=i/78*2*PI,x=.096+(i%2?.005:-.002);i?t.lineTo(x*Math.cos(a),x*Math.sin(a)):t.moveTo(x,0)}const o=new T.Path();o.absarc(0,0,.03,0,2*PI);t.holes.push(o);for(let i=0;i<6;i++){const a=i/6*2*PI,p=new T.Path();p.absarc(Math.cos(a)*.062,Math.sin(a)*.062,.016,0,2*PI);t.holes.push(p)}const e=add(new T.ExtrudeGeometry(t,{depth:.006,bevelEnabled:false}),m.dark,g);e.position.z=-.081}
 body.add(g);return g};
const WF=wheel(.345,.267,.094,FA,1),WR=wheel(.325,.229,.124,RA,0);
cyl(V(.75,.345,-.125),V(.75,.345,.125),.011,.011,m.steel);cyl(V(-.66,.325,-.13),V(-.66,.325,.13),.012,.012,m.steel);

// ---------- fork, front end ----------
const fk=(y,z)=>V(.75-(y-.345)*.55-.012,y,z);
both(s=>{const z=.105*s;cyl(fk(.335,z),fk(.60,z),.030,.0265,m.fork);cyl(fk(.86,z),fk(1.02,z),.0215,.0215,m.alloy);cyl(fk(1.015,z),fk(1.03,z),.024,.024,m.dark);cyl(V(.75,.345,.086*s),V(.75,.345,.13*s),.027,.027,m.fork);
 for(let i=0;i<19;i++){const y=.585+i*.0145;cyl(fk(y,z),fk(y+.0078,z),.027+.006*(i%2),.034,m.rubber);cyl(fk(y+.0075,z),fk(y+.0148,z),.034,.027,m.rubber)}const q=rbox(.02,.052,.008,.003,m.amber,fk(.49,0).x,.49,z+.03*s);q.rotation.z=.5});
for(const y of[.845,1.0]){const o=rbox(.07,.034,.27,.014,m.dark,fk(y,0).x-.01,y,0);o.rotation.z=.5}
cyl(V(.455,.84),V(.37,.995),.032,.032,m.frame);
const cal=rbox(.065,.1,.046,.014,m.black,.655,.435,-.075);cal.rotation.z=.75;rbox(.05,.075,.05,.01,m.black,-.565,.385,.082).rotation.z=-.6;
tube([V(.66,.47,-.09),V(.63,.6,-.13),V(.5,.86,-.12),V(.42,1.08,-.16),V(.36,1.15,-.27)],.0042,m.black);
dress(loft([[470,262,232,.055,2.5],[440,257,233,.08,2.7],[400,262,242,.088,2.7],[360,270,255,.082,2.6],[330,279,267,.066,2.4],[306,286,280,.036,2.1]].reverse().reverse().map(([u,b,q,w,n])=>[X(u),Y(b),Y(q),w,n]),m.livery));
plate([[478,260],[490,261],[512,299],[500,291]],.055,.012,m.livery);
// lower mudguard behind the front wheel
{const pr=[];for(let i=0;i<=12;i++){const a=(i/12-.5)*2;pr.push(new T.Vector2(.372-.035*Math.abs(a)**3,a*.066))}const g=new T.LatheGeometry(pr,40,0,1.65);g.rotateX(PI/2);const o=add(g,m.plastic);o.position.set(.75,.345,0);o.rotation.z=3.32-0;o.userData.hug=1;both(s=>cyl(V(.69,.68,.06*s),fk(.62,.09*s),.007,.007,m.black))}
// headlamp, housing, screen
loft([[.40,.93,1.05,.06,2.6],[.45,.89,1.075,.098,2.8],[.515,.885,1.065,.108,2.8],[.55,.895,1.05,.10,2.6],[.565,.905,1.04,.09,2.4]],m.black);
plate([[452,176],[470,166],[492,192],[486,206],[470,200]],.098,.006,m.dark);
{const g=new T.SphereGeometry(.105,28,18,0,2*PI,0,1.15);g.rotateZ(-PI/2);g.scale(.62,1,1.06);const o=add(g,m.smoke);o.position.set(.545,.972,0)}
{const g=new T.Group();g.position.set(.568,.972,0);g.rotation.y=PI/2;body.add(g);turn([[.092,-.02],[.095,.0],[.092,.014],[.084,.02],[.08,.012],[.08,-.01]],m.black,0,0,0,g);turn([[0,.0],[.04,.001],[.08,-.004]],m.chrome,0,0,0,g);turn([[0,.024],[.04,.021],[.07,.013],[.082,.004]],m.glass,0,0,0,g);
 both(s=>rbox(.011,.108,.008,.004,m.lamp,.046*s,0,.012,g));rbox(.082,.011,.008,.004,m.lamp,0,0,.012,g);both(s=>turn([[0,.02],[.017,.012],[.02,0]],m.lamp,0,.036*s,.0,g))}
{const pos=[],ix=[],N=16,H=12;for(let i=0;i<=H;i++)for(let j=0;j<=N;j++){const t=i/H,a=(j/N-.5)*2,w=.108-.042*t*t;pos.push(.57-.15*t-.06*a*a,1.045+.235*t-.03*a*a*t,a*w)}for(let i=0;i<H;i++)for(let j=0;j<N;j++){const a=i*(N+1)+j;ix.push(a,a+1,a+N+1,a+1,a+N+2,a+N+1)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(ix);g.computeVertexNormals();add(g,m.clear);const o=rbox(.05,.004,.17,.001,m.plate,.578,1.082,0);o.rotation.z=2.18}
// bars, controls, mirrors, the cluster itself
tube([V(.28,1.15,-.41),V(.335,1.165,-.29),V(.375,1.14,-.17),V(.40,1.065,-.075),V(.40,1.06,0),V(.40,1.065,.075),V(.375,1.14,.17),V(.335,1.165,.29),V(.28,1.15,.41)],.011,m.frame,undefined,90);
both(s=>{cyl(V(.40,1.0,.05*s),V(.40,1.065,.05*s),.016,.014,m.dark);cyl(V(.329,1.163,.30*s),V(.277,1.149,.415*s),.0175,.0175,m.rubber);cyl(V(.277,1.149,.415*s),V(.268,1.147,.435*s),.02,.02,m.dark);cyl(V(.332,1.163,.292*s),V(.328,1.162,.302*s),.026,.026,m.rubber);
 tube([V(.36,1.158,.255*s),V(.40,1.15,.29*s),V(.375,1.137,.36*s),V(.345,1.13,.43*s)],.0058,m.alloy,undefined,24);rbox(.05,.042,.05,.01,m.black,.35,1.165,.245*s);if(s>0)rbox(.055,.035,.045,.01,m.black,.375,1.195,.225);
 tube([V(.35,1.18,.235*s),V(.335,1.24,.26*s),V(.32,1.30,.315*s)],.0055,m.black,undefined,20);const g=new T.Group();g.position.set(.315,1.335,.335*s);g.rotation.y=PI/2+.12*s;body.add(g);rbox(.15,.088,.022,.034,m.black,0,0,0,g);rbox(.134,.072,.004,.028,m.chrome,0,0,-.013,g)});
{const g=new T.Group();g.position.set(.435,1.135,0);g.rotation.set(0,-PI/2,0);g.rotateX(-.62);body.add(g);rbox(.155,.098,.022,.012,m.black,0,0,0,g);rbox(.132,.076,.003,.006,m.screen,0,0,.0125,g)}

// ---------- frame, engine ----------
both(s=>{tube([V(.40,.95,.02*s),V(.24,.80,.075*s),V(.02,.73,.115*s),V(-.12,.66,.12*s),V(-.135,.46,.115*s),V(-.12,.29,.11*s)],.0165,m.frame);tube([V(.405,.88,.02*s),V(.345,.62,.045*s),V(.285,.36,.095*s),V(.2,.25,.11*s),V(-.12,.285,.11*s)],.0145,m.frame);tube([V(-.09,.72,.115*s),V(-.42,.765,.10*s),V(-.88,.86,.085*s)],.012,m.frame);tube([V(-.13,.50,.115*s),V(-.36,.66,.11*s),V(-.62,.80,.095*s)],.0105,m.frame);
 // swing arm
 rbox(.075,.044,.014,.01,m.alloy,-.665,.325,.122*s);
 cyl(V(-.665,.325,.128*s),V(-.665,.325,.145*s),.018,.018,m.steel,undefined,6);
 // pegs
 cyl(V(-.09,.335,.125*s),V(-.09,.335,.245*s),.011,.011,m.steel);rbox(.05,.016,.1,.006,m.rubber,-.09,.345,.2*s);rbox(.05,.09,.012,.008,m.dark,-.1,.36,.128*s)});
cyl(V(-.15,.415,-.13),V(-.15,.415,.13),.02,.02,m.steel);
plate([[-.17,.41],[-.26,.418],[-.73,.352],[-.735,.297],[-.60,.30],[-.17,.345]],.1,.014,m.alloy,{m:1});plate([[-.25,.50],[-.42,.485],[-.80,.452],[-.81,.435],[-.55,.43],[-.36,.42],[-.24,.43]],.088,.01,m.plastic,{m:1,one:-1});
plate([[668,398],[702,392],[737,415],[706,436],[690,462],[670,464]],.116,.012,m.frame,{holes:[[[702,408],[718,415],[704,424]]]});for(const[u,v]of[[680,416],[682,455]])both(s=>cyl(V(X(u),Y(v),.128*s),V(X(u),Y(v),.142*s),.011,.011,m.steel,undefined,6));
{const a=V(-.165,.70),b=V(-.245,.43),pts=[],d=b.clone().sub(a);const n=d.clone().normalize(),u=V(0,0,1),v=n.clone().cross(u);for(let i=0;i<=180;i++){const t=i/180,f=t*7*2*PI;pts.push(a.clone().addScaledVector(d,.14+t*.7).addScaledVector(u,Math.cos(f)*.036).addScaledVector(v,Math.sin(f)*.036))}tube(pts,.0062,m.spring,undefined,360);cyl(a,b,.013,.017,m.chrome);cyl(a,a.clone().addScaledVector(d,.13),.036,.036,m.dark);cyl(a.clone().addScaledVector(d,.85),b,.036,.03,m.dark)}
const eng=new T.Group();body.add(eng);m.eng=M('#26282b',.5,.6);m.fin=M('#1b1c1e',.5,.5);m.cov=m.alloy.clone();m.cov.roughness=.42;
{const s=new T.Shape();[[-.13,.33],[-.10,.28],[.02,.262],[.15,.275],[.2,.33],[.2,.42],[.16,.49],[.06,.525],[-.08,.515],[-.135,.45]].forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));const g=new T.ExtrudeGeometry(s,{depth:.15,bevelSize:.018,bevelThickness:.022,bevelSegments:4});g.translate(0,0,-.075);add(g,m.eng,eng);
 const cover=(x,y,r,s,mt=m.fin,m2=m.eng)=>{turn([[0,.044],[r*.6,.044],[r*.72,.038],[r*.9,.03],[r,.012],[r,-.01]].map(p=>[p[0],p[1]*s]),mt,x,y,.097*s,eng);turn([[0,.052*s],[r*.42,.05*s],[r*.46,.04*s]],m2,x,y,.097*s,eng);for(let i=0;i<9;i++){const a=i/9*2*PI+.2,bx=x+Math.cos(a)*r*.96,by=y+Math.sin(a)*r*.96;cyl(V(bx,by,.1*s),V(bx,by,.119*s),.0055,.0055,m.steel,eng,6)}};cover(-.01,.385,.094,1);cover(.115,.365,.068,1);cover(.108,.40,.076,-1,m.cov,m.cov);cover(-.012,.405,.056,-1);rbox(.05,.09,.03,.012,m.cov,.062,.462,-.105,eng).rotation.z=-.5;
 const cy=new T.Group();cy.position.set(.125,.505,0);cy.rotation.z=-.2;cy.scale.set(.95,.78,.95);eng.add(cy);rbox(.115,.16,.115,.02,m.eng,0,.085,0,cy);for(let i=0;i<9;i++){const w=i>6?.168:.155;const o=rbox(w,.0058,w,.002,m.fin,0,.022+i*.0155,0,cy);}rbox(.158,.055,.15,.018,m.eng,0,.185,0,cy);rbox(.135,.05,.125,.018,m.cov,0,.232,0,cy);both(s=>[-.045,.045].forEach(x=>cyl(V(x,.25,.045*s),V(x,.262,.045*s),.006,.006,m.steel,cy,6)));cyl(V(-.02,.19,-.07),V(-.02,.19,-.098),.022,.018,m.steel,cy);
 plate([[511,306],[525,303],[549,384],[541,396]],.062,.012,m.plastic);rbox(.03,.11,.13,.008,m.fin,.335,.61,0,eng);for(let i=0;i<8;i++)rbox(.034,.0035,.126,.001,m.steel,.337,.57+i*.012,0,eng);
 tube([V(.05,.62,0),V(-.02,.615,0),V(-.1,.61,0)],.026,m.black,eng,20);rbox(.05,.05,.06,.012,m.dark,-.015,.62,0,eng);}
{const p0=[V(.185,.60,.03),V(.27,.595,.045),V(.325,.52,.06),V(.31,.40,.085),V(.235,.305,.125),V(.08,.285,.145),V(-.08,.33,.15),V(-.17,.44,.152),V(-.27,.51,.16)];tube(p0,.0185,m.pipe,undefined,110);const a=V(-.25,.50,.16),b=V(-.35,.55,.172),c=V(-.72,.705,.18),d=V(-.775,.728,.18);cyl(a,b,.022,.055,m.black);cyl(b,c,.056,.068,m.black,undefined,40);cyl(c,V(-.728,.708,.18),.071,.071,m.alloy,undefined,40);cyl(V(-.728,.708,.18),d,.068,.044,m.dark,undefined,40);cyl(d,V(-.80,.738,.18),.02,.02,m.black);
 patch([V(-.33,.60,.232),V(-.5,.67,.243),V(-.67,.74,.25)],[V(-.35,.53,.232),V(-.52,.60,.243),V(-.69,.67,.25)],.008,m.plastic,false)}
// bash plate
{const pos=[],ix=[],path=new T.CatmullRomCurve3([V(.262,.39),V(.24,.30),V(.19,.236),V(.06,.226),V(-.045,.24)]);for(let i=0;i<=24;i++){const p=path.getPoint(i/24);for(let j=0;j<=10;j++){const a=(j/10-.5)*2;pos.push(p.x,p.y+.07*Math.max(0,Math.abs(a)-.6)*2,a*.128)}}for(let i=0;i<24;i++)for(let j=0;j<10;j++){const a=i*11+j;ix.push(a,a+11,a+1,a+1,a+11,a+12)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(ix);g.computeVertexNormals();const q=m.alloy.clone();q.side=T.DoubleSide;add(g,q)}
// chain
{const c=[],n=(x,y,r,a,b)=>{for(let i=0;i<=8;i++){const f=a+(b-a)*i/8;c.push(V(x+Math.cos(f)*r,y+Math.sin(f)*r,-.079))}};n(-.66,.325,.097,PI*.55,PI*1.45);n(-.105,.385,.034,-PI/2,PI/2);const ch=new T.CatmullRomCurve3(c,true,'centripetal'),im=new T.InstancedMesh(new T.BoxGeometry(.0135,.0105,.011),m.steel,110),d=new T.Object3D();for(let i=0;i<110;i++){const p=ch.getPointAt(i/110),t=ch.getTangentAt(i/110);d.position.copy(p);d.rotation.z=Math.atan2(t.y,t.x);d.scale.set(1,i%2?1:.7,i%2?1:.6);d.updateMatrix();im.setMatrixAt(i,d.matrix)}im.castShadow=true;body.add(im);patch([V(-.12,.455,-.1),V(-.35,.455,-.1),V(-.6,.44,-.1)],[V(-.12,.43,-.1),V(-.35,.43,-.1),V(-.6,.415,-.1)],0,m.plastic,false)}
cyl(V(-.03,.30,-.12),V(-.33,.275,-.155),.010,.009,m.frame);rbox(.055,.012,.04,.005,m.frame,-.345,.27,-.16);
tube([V(.13,.31,-.14),V(.2,.31,-.16),V(.23,.315,-.19)],.0065,m.steel,undefined,16);

// ---------- body ----------
const tankS=[[503,256,244,.13,2.8,.06],[506,270,230,.146,3,.08],[512,282,216,.152,3,.1],[522,292,206,.156,3,.16],[538,299,200,.158,3,.24],[555,301,196,.158,2.8,.28],[600,302,191,.158,2.8,.3],[640,300,203,.150,2.8,.28],[664,298,222,.140,2.8,.22],[686,296,254,.130,2.7,.12],[708,294,288,.12,2.4,0]].map(([u,b,q,w,n,k])=>[X(u),Y(b),Y(q),w,n,k]).reverse();
dress(loft(tankS,m.tank,undefined,64,56));const fuel=loft(tankS.map(([x,b,t,w,n,k])=>[(x-.12)*.95+.12,b+.012,Math.max(b+.014,t-.012),w*.92,n,k]),m.fuel);const lvl=new T.Plane(V(0,-1),1);m.fuel.clippingPlanes=[lvl];fuel.visible=false;fuel.castShadow=false;
cyl(V(.14,1.008),V(.139,1.021),.036,.034,m.chrome);cyl(V(.139,1.021),V(.138,1.025),.026,.024,m.black);
plate([[606,300],[650,299],[698,337],[681,367],[655,350]],.122,.012,m.sideD);for(const d of[0,12])plate([[630+d,308-d*.1],[634+d,308-d*.1],[649+d,322],[645+d,322]],.137,.002,m.fin,{r:.002});both(s=>cyl(V(X(666),Y(348),.136*s),V(X(666),Y(348),.144*s),.012,.011,m.steel));
plate([[651,299],[706,293],[793,284],[779,317],[747,352],[730,375],[703,377],[682,366],[701,344],[698,335]],(x,y)=>.126-.05*Math.max(0,.62-y),.012,m.side,{r:.012,holes:[[[699,357],[712,343],[727,352],[712,364]]]});
plate([[697,357],[712,341],[729,352],[712,366]],.112,.006,m.sideD);
plate([[794,284],[848,261],[864,272],[855,288],[801,316],[781,318]],.124,.012,m.side,{r:.012});for(const[u,v]of[[805,303],[840,283]])both(s=>cyl(V(X(u),Y(v),.138*s),V(X(u),Y(v),.144*s),.009,.008,m.black));
loft([[657,227,221,.07,2.4],[668,250,226,.10,2.8],[684,274,236,.122,3],[708,292,245,.132,3],[750,289,248,.136,3.2],[800,281,241,.136,3.2],[850,262,223,.128,3.1],[888,240,213,.105,2.8],[906,229,219,.07,2.4]].map(([u,b,q,w,n])=>[X(u),Y(b),Y(q),w,n]).reverse(),m.seatF,undefined,64,44);
loft([[-.80,.79,.83,.06,2.6],[-.6,.755,.83,.10,2.7],[-.42,.725,.78,.112,2.8]],m.plastic,undefined,30,30);
// battery inside// battery inside the side panel
m.battT=m.batt.clone();const bat=new T.Group();bat.position.set(-.275,.655,0);body.add(bat);rbox(.15,.092,.088,.006,m.battT,0,0,0,bat);rbox(.153,.018,.09,.005,m.black,0,.045,0,bat);rbox(.03,.02,.02,.003,m.term,.05,.06,-.028,bat);rbox(.03,.02,.02,.003,m.black,-.05,.06,-.028,bat);const lab=tex(256,128,(x,w,h)=>{x.fillStyle='#2f7a24';x.fillRect(0,0,w,h);x.fillStyle='#fff';x.font='700 64px Inter,Arial';x.textAlign='center';x.fillText('12 V',w/2,86)});both(s=>{const o=add(new T.PlaneGeometry(.11,.05),new T.MeshStandardMaterial({map:lab,roughness:.5}),bat);o.position.set(0,-.005,.0447*s);if(s<0)o.rotation.y=PI});
// tail: rack, light, fender, plate, indicators
plate([[857,262],[890,232],[925,216],[955,208],[958,215],[934,225],[926,250],[880,268],[870,276]],.108,.012,m.dark,{holes:[[[886,250],[905,235],[927,226],[921,243],[889,261]]]});for(const u of[925,948])cyl(V(X(u),Y(213),-.115),V(X(u),Y(213),.115),.0075,.0075,m.dark);rbox(.09,.012,.17,.005,m.black,X(925),Y(212),0);
rbox(.03,.05,.13,.014,m.tail,X(940),Y(238),0);loft([[860,282,262,.07,2.7],[910,281,253,.075,2.7],[960,280,257,.074,2.6],[995,305,285,.068,2.6],[1036,374,366,.056,2.4]].map(([u,b,q,w,n])=>[X(u),Y(b),Y(q),w,n]),m.plastic);const pl=rbox(.006,.105,.18,.003,m.plate,-1.075,.60,0);pl.rotation.z=-.5;
m.indL=m.amber;m.indR=m.amber.clone();both(s=>{const q=s>0?m.indR:m.indL;for(const[x,y,z]of[[.44,.915,.10],[-.93,.76,.06]]){cyl(V(x,y,z*s),V(x-.01,y,(z+.055)*s),.0065,.0065,m.black);const o=rbox(.055,.028,.045,.012,q,x-.01,y,(z+.075)*s)}});
const beam=new T.SpotLight('#fff1d0',0,45,.42,.7,1.4);beam.position.set(.63,.97,0);beam.target.position.set(12,.1,0);body.add(beam,beam.target);
const glow=new T.PointLight('#ff2010',0,3,2);glow.position.set(-.98,.87,0);body.add(glow);

// ---------- world ----------
const hemi=new T.HemisphereLight('#bcd0e8','#4a4032',.7),sun=new T.DirectionalLight('#ffd9a8',3);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-3.5,right:3.5,top:3.5,bottom:-3.5,near:1,far:30});sun.shadow.bias=-.0006;sun.shadow.normalBias=.012;scene.add(hemi,sun,sun.target,bike);
const pts=route.P,DS=route.DS;
const dirt=tex(256,256,(x,w,h)=>{noise('#9a7a55',.16,1500,3)(x,w,h);for(const c of[.33,.67]){const g=x.createLinearGradient(w*(c-.09),0,w*(c+.09),0);g.addColorStop(0,'#5d452e00');g.addColorStop(.5,'#5d452e99');g.addColorStop(1,'#5d452e00');x.fillStyle=g;x.fillRect(0,0,w,h)}noise('#0000',.2,500,2)(x,w,h)});
const grass=tex(256,256,(x,w,h)=>{noise('#77804a',.1,1200,5)(x,w,h);for(let i=0;i<2600;i++){x.strokeStyle=['#5f6d38','#8c9252','#a29a5e','#4f5e30'][rnd()*4|0];x.globalAlpha=.55;const a=rnd()*w,b=rnd()*h;x.beginPath();x.moveTo(a,b);x.lineTo(a+rnd()*6-3,b-rnd()*7);x.stroke()}},160,160);
const ground=new T.Mesh(new T.PlaneGeometry(800,800).rotateX(-PI/2),new T.MeshStandardMaterial({map:grass,roughness:1}));ground.receiveShadow=true;scene.add(ground);
{const pos=[],uv=[],ix=[],nm=[];pts.forEach((p,i)=>{const c=Math.cos(p.h),s=Math.sin(p.h),w=2.3+.25*Math.sin(i*.7)+.2*Math.sin(i*1.9);for(const q of[-1,1]){pos.push(p.x+c*w*q,.012,p.y+s*w*q);uv.push((q+1)/2,i*DS/4);nm.push(0,1,0)}if(i){const a=i*2;ix.push(a-2,a-1,a,a-1,a+1,a)}});const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('normal',new T.Float32BufferAttribute(nm,3));g.setIndex(ix);const o=new T.Mesh(g,new T.MeshStandardMaterial({map:dirt,roughness:1,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));o.receiveShadow=true;o.frustumCulled=false;scene.add(o)}
const blob=(r,d,k)=>{const g=new T.IcosahedronGeometry(r,d),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),f=1+k*(Math.sin(x*3.1/r+1)*Math.cos(z*2.7/r)+.5*Math.sin(y*5.3/r+x*4/r));p.setXYZ(i,x*f,y*f*.8,z*f)}g.computeVertexNormals();return g};
const cnt={tree:150,crown2:150,trunk:150,rock:130,tuft:900},mk=(g,c,n,o)=>{const q=new T.InstancedMesh(g,o?new T.MeshBasicMaterial(o):new T.MeshStandardMaterial({color:'#fff',roughness:1,flatShading:true}),n);q.frustumCulled=false;q.count=0;const k=new T.Color();for(let i=0;i<n;i++)q.setColorAt(i,k.set(c).offsetHSL((rnd()-.5)*.04,(rnd()-.5)*.1,(rnd()-.5)*.09));scene.add(q);return q};
const tuftT=tex(128,64,(x,w,h)=>{x.clearRect(0,0,w,h);for(let i=0;i<60;i++){const a=12+rnd()*(w-24),l=18+rnd()*42;x.strokeStyle=['#6f7a3c','#9a9a58','#b0a468','#58682f'][rnd()*4|0];x.lineWidth=1.6;x.beginPath();x.moveTo(a,h);x.quadraticCurveTo(a,h-l*.6,a+(rnd()-.5)*26,h-l);x.stroke()}});
const tuftG=(()=>{const pos=[],uv=[],nm=[];for(const a of[0,1.05,2.1]){const c=Math.cos(a)*.34,s=Math.sin(a)*.34,q=[[-c,0,-s,0,0],[c,0,s,1,0],[c,.36,s,1,1],[-c,0,-s,0,0],[c,.36,s,1,1],[-c,.36,-s,0,1]];for(const v of q){pos.push(v[0],v[1],v[2]);uv.push(v[3],v[4]);nm.push(0,1,0)}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('normal',new T.Float32BufferAttribute(nm,3));return g})();
const I={tree:mk(blob(1,2,.16),'#50682f',cnt.tree),crown2:mk(blob(.7,2,.2),'#5f7836',cnt.tree),trunk:mk(new T.CylinderGeometry(.09,.15,1,7).translate(0,.5,0),'#5a4630',cnt.tree),rock:mk(blob(.5,1,.2),'#8b8172',cnt.rock),tuft:mk(tuftG,'#ffffff',cnt.tuft,{side:T.DoubleSide,map:tuftT,alphaTest:.4})};
const far2=(x,y,min)=>{for(let i=0;i<pts.length;i+=2)if((pts[i].x-x)**2+(pts[i].y-y)**2<min*min)return false;return true};
const items=[];for(let s=0;s<pts.length*DS;s+=1){const p=pts[Math.min(pts.length-1,s/DS|0)],put=(k,d,min)=>{const q=rnd()<.5?-1:1,x=p.x+Math.cos(p.h)*d*q,y=p.y+Math.sin(p.h)*d*q;if(far2(x,y,min))items.push({k,s,x,y,r:rnd()*6.3,z:.6+rnd()*.8})};if(rnd()<.34)put('tree',7.5+rnd()**2*50,7);if(rnd()<.3)put('rock',3.4+rnd()**2*16,3);for(let q=0;q<4;q++)put('tuft',2.6+rnd()**2*16,2.5)}
let win=-1;const D=new T.Object3D();const refill=s=>{const w=s/15|0;if(w===win)return;win=w;const n={tree:0,rock:0,tuft:0};for(const i of items){const d=i.s-s,lim=i.k==='tuft'?[-30,150]:[-70,330];if(d<lim[0]||d>lim[1]||n[i.k]>=cnt[i.k])continue;const j=n[i.k]++;D.rotation.set(0,i.r,0);
  if(i.k==='tree'){const h=1.5+i.z*1.6;D.position.set(i.x,0,i.y);D.scale.set(.6+i.z*.6,h,.6+i.z*.6);D.updateMatrix();I.trunk.setMatrixAt(j,D.matrix);D.position.y=h+.7;D.scale.set(1.8*i.z+.5,1.5*i.z+.5,1.8*i.z+.5);D.updateMatrix();I.tree.setMatrixAt(j,D.matrix);D.position.set(i.x+Math.cos(i.r)*1.2*i.z,h+.2,i.y+Math.sin(i.r)*1.2*i.z);D.updateMatrix();I.crown2.setMatrixAt(j,D.matrix)}
  else{D.position.set(i.x,i.k==='rock'?.05:0,i.y);D.scale.setScalar(i.z*(i.k==='rock'?.8:1));D.updateMatrix();I[i.k].setMatrixAt(j,D.matrix)}}
 I.trunk.count=I.crown2.count=I.tree.count=n.tree;I.rock.count=n.rock;I.tuft.count=n.tuft;for(const k in I)I[k].instanceMatrix.needsUpdate=true};
const hill=(rad,h,seed)=>{const pos=[],ix=[],N=160;for(let i=0;i<=N;i++){const a=i/N*2*PI,y=h*(.55+.25*Math.sin(a*3+seed)+.2*Math.sin(a*7+seed*2)+.12*Math.sin(a*17+seed)+.06*Math.sin(a*41));pos.push(Math.cos(a)*rad,-6,Math.sin(a)*rad,Math.cos(a)*rad*1.06,y,Math.sin(a)*rad*1.06);if(i){const b=i*2;ix.push(b-2,b-1,b,b-1,b+1,b)}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(ix);const o=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide,fog:false}));scene.add(o);return o};
const H1=hill(900,170,1),H2=hill(650,85,4);
const skyC=document.createElement('canvas');skyC.width=4;skyC.height=256;const skyT=new T.CanvasTexture(skyC);skyT.colorSpace=T.SRGBColorSpace;const sky=new T.Mesh(new T.SphereGeometry(1800,24,24),new T.MeshBasicMaterial({map:skyT,side:T.BackSide,fog:false,toneMapped:false}));scene.add(sky);
const pm=new T.PMREMGenerator(R);
const envFor=(top,mid,low,pw)=>{const s=new T.Scene(),g=new T.SphereGeometry(20,24,16),p=g.attributes.position,c=[],a=new T.Color(top),b=new T.Color(mid),d=new T.Color(low),t=new T.Color();for(let i=0;i<p.count;i++){const y=p.getY(i)/20;y>0?t.copy(b).lerp(a,Math.min(1,y*1.6)):t.copy(b).lerp(d,Math.min(1,-y*5));c.push(t.r,t.g,t.b)}g.setAttribute('color',new T.Float32BufferAttribute(c,3));s.add(new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide})));const box=(x,y,z,w,h,i)=>{const o=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(i,i,i),side:T.DoubleSide}));o.position.set(x,y,z);o.lookAt(0,0,0);s.add(o)};box(0,14,0,9,16,pw);box(12,7,9,5,9,pw*1.4);box(-12,6,-9,4,9,pw);return pm.fromScene(s,.02).texture};
let themeKey=null;const theme=day=>{if(themeKey===day)return;themeKey=day;const c=day?{top:'#4f93d6',mid:'#dcecf5',low:'#8a7b58',fog:'#c9d8dc',h1:'#a9bccb',h2:'#8ea48b',sun:'#fff3dc',si:2.6,hi:.7,ex:1.0,g:'#ffffff'}:{top:'#1b2c4a',mid:'#e2a068',low:'#3a3026',fog:'#a98468',h1:'#6d6473',h2:'#4d4c50',sun:'#ffc48a',si:3.0,hi:.75,ex:1.0,g:'#c9b8a0'};
 const x=skyC.getContext('2d'),g=x.createLinearGradient(0,0,0,256);g.addColorStop(0,c.top);g.addColorStop(.32,c.top);g.addColorStop(.5,c.mid);g.addColorStop(1,c.mid);x.fillStyle=g;x.fillRect(0,0,4,256);skyT.needsUpdate=true;scene.fog=new T.Fog(c.fog,day?90:70,day?520:420);H1.material.color.set(c.h1);H2.material.color.set(c.h2);sun.color.set(c.sun);sun.intensity=c.si;hemi.intensity=c.hi;ground.material.color.set(c.g);I.tuft.material.color.set(day?'#f2f2ea':'#8a765a');R.toneMappingExposure=c.ex;scene.environment=envFor(c.top,c.mid,c.low,day?5:4);sunDir.set(day?.5:-.62,day?.9:.5,day?.45:.62).normalize()};
const sunDir=V(.5,.9,.45);

// ---------- things for the front camera to find ----------
// Made only when the simulation sends `seen`. Each has a box in its own space: length, height, width.
const ell=(g,mt,x,y,z,a,b,c)=>{const o=add(new T.SphereGeometry(1,20,14),mt,g);o.position.set(x,y,z);o.scale.set(a,b,c);return o};
const signTex=q=>{const t=tex(256,256,(c,w)=>{c.clearRect(0,0,w,w);c.textAlign='center';if(q.kind==='limit'){c.fillStyle='#fff';c.beginPath();c.arc(128,128,124,0,7);c.fill();c.strokeStyle='#d01820';c.lineWidth=26;c.beginPath();c.arc(128,128,106,0,7);c.stroke();c.fillStyle='#111';c.font='800 112px Inter,Arial,sans-serif';c.fillText(q.v,128,168)}
 else{c.lineJoin='round';c.fillStyle='#fff';c.strokeStyle='#d01820';c.lineWidth=26;c.beginPath();c.moveTo(128,24);c.lineTo(238,220);c.lineTo(18,220);c.closePath();c.fill();c.stroke();c.save();if(!q.r){c.translate(256,0);c.scale(-1,1)}c.strokeStyle=c.fillStyle='#111';c.lineWidth=17;c.beginPath();c.moveTo(108,196);c.lineTo(108,138);c.lineTo(140,138);c.stroke();c.beginPath();c.moveTo(138,112);c.lineTo(170,138);c.lineTo(138,164);c.fill();c.restore()}});return t};
const build={
 car(){const g=new T.Group(),c=paint('#b8262b');rbox(3.9,.55,1.72,.16,c,0,.62,0,g);rbox(2.3,.62,1.5,.2,m.smoke.clone(),-.2,1.14,0,g).material.opacity=.92;rbox(1.75,.06,1.36,.02,c,-.25,1.46,0,g);rbox(.12,.18,1.74,.04,m.plastic,-1.93,.45,0,g);rbox(.02,.12,.5,.01,m.plate,-2.0,.62,0,g);both(s=>{for(const x of[-1.2,1.25])turn([[0,-.1],[.31,-.1],[.31,.1],[0,.1]],m.rubber,x,.31,.78*s,g,24);rbox(.05,.2,.3,.02,g.userData.tl=g.userData.tl||m.tail.clone(),-1.96,.8,.68*s,g)});g.userData.box=[4,1.5,1.75];return g},
 cow(){const g=new T.Group(),a=M('#d9cfbf',.9),b=M('#6b4a32',.9);ell(g,a,0,1.0,0,.75,.38,.3);ell(g,b,.18,1.1,0,.3,.3,.31);ell(g,a,.72,1.28,0,.26,.2,.15);ell(g,b,.98,1.33,0,.24,.13,.12);both(s=>{for(const x of[-.5,.48])cyl(V(x,.85,.16*s),V(x,0,.16*s),.075,.045,a,g,10);cyl(V(.92,1.43,.07*s),V(.95,1.6,.16*s),.022,.006,m.black,g,8)});cyl(V(-.74,1.12,0),V(-.86,.6,0),.02,.03,b,g,8);g.userData.box=[2,1.6,.62];return g},
 person(){const g=new T.Group(),a=M('#35507a',.9),b=M('#c9763f',.85),c=M('#7a5136',.8);both(s=>{cyl(V(0,.82,.09*s),V(.02*s,.03,.1*s),.085,.055,a,g,10);cyl(V(0,1.36,.21*s),V(.05,.88,.26*s),.05,.04,b,g,10)});ell(g,b,0,1.12,0,.14,.34,.21);ell(g,c,0,1.6,0,.1,.13,.1);ell(g,m.black,-.015,1.66,0,.108,.1,.108);g.userData.box=[.4,1.75,.6];return g},
 sign(q){const g=new T.Group();cyl(V(0,0),V(0,2.0),.035,.035,m.alloy,g,10);const o=add(new T.PlaneGeometry(.8,.8),new T.MeshBasicMaterial({map:signTex(q),alphaTest:.5,side:T.FrontSide}),g);o.position.set(-.05,2.05,0);o.rotation.y=-PI/2;g.userData.box=[.1,.84,.84,1.63];return g}};
const made=new Map(),place=seen=>{for(const o of made.values())o.visible=false;for(const q of seen){let o=made.get(q.id);if(!o){o=build[q.type](q);scene.add(o);made.set(q.id,o)}o.visible=true;const c=Math.cos(q.p.h),s=Math.sin(q.p.h);o.position.set(q.p.x+c*q.d,0,q.p.y+s*q.d);o.rotation.y=PI/2-q.p.h+(q.turn||0);if(o.userData.tl)o.userData.tl.emissiveIntensity=q.brake?6:.8}};
// screen box of each thing, as a detector would give it
const boxes=(seen,W,H)=>seen.map(q=>{const o=made.get(q.id),[l,h,w,y0=0]=o.userData.box;let a=1e9,b=1e9,c=-1e9,d=-1e9;o.updateMatrixWorld(true);for(let i=0;i<8;i++){const v=V((i&1?.5:-.5)*l,i&2?y0+h:y0,(i&4?.5:-.5)*w).applyMatrix4(o.matrixWorld).project(cam);if(v.z>1)return null;const x=(v.x+1)/2*W,y=(1-v.y)/2*H;a=Math.min(a,x);b=Math.min(b,y);c=Math.max(c,x);d=Math.max(d,y)}return c<6||a>W-6||d<6||b>H-6?null:{q,x:a,y:b,w:c-a,h:d-b}}).filter(Boolean);

// ---------- cameras ----------
// target in bike space, distance, angle around the bike (0 = from the front, 90 = rider's right), height angle, sway
const F={all:[V(-.02,.62),4.15,0,12,0],front:[V(.75,.36),1.75,52,9,9],rear:[V(-.66,.34),1.75,138,10,9],battery:[V(-.26,.68),1.35,-94,10,8],fuel:[V(.10,.86),1.75,-66,20,9],sideL:[V(.02,.62),4.3,-90,3,0],sideR:[V(.02,.62),4.3,90,3,0],back:[V(0,.62),4.3,150,14,0],engine:[V(.06,.47),1.5,-74,5,10],brakes:[V(.72,.37,-.07),1.2,-66,8,8]};
const cur={t:V(0,.6),d:4.3,a:35,e:13},st={fade:{side:1,tank:1}};let first=true,orbit=35;
const near=(a,b)=>a+((b-a+540)%360-180);
let ratio=0,slow=0;
const api={R,scene,bike,ok:true,
 frame(o){const{dt,T:tm,p,part='all',mode='bike',day,lean=0,pitch=0,dist=0,calm}=o;theme(!!day);refill(o.s);place(o.seen||[]);
  const W=canvas.clientWidth||548,H=canvas.clientHeight||348,want=slow>40?1:cl((o.scale||1)*(devicePixelRatio||1),1,2);if(ratio!==want){ratio=want;R.setPixelRatio(want);R.setSize(W,H,false);cam.aspect=W/H}
  if(dt>.045)slow=Math.min(60,slow+1);else slow=Math.max(slow>40?41:0,slow-.5);
  bike.position.set(p.x,0,p.y);bike.rotation.y=PI/2-p.h;body.rotation.x=lean/57.3;body.rotation.z=-pitch*.012;body.position.y=calm?0:.004*Math.sin(tm*21)*Math.min(1,o.v/8);
  WF.rotation.z=-dist/.345%(2*PI);WR.rotation.z=-dist/.325%(2*PI);
  // lamps
  m.tail.emissiveIntensity=o.brake?5:.7;glow.intensity=o.brake?1.6:0;m.indL.emissiveIntensity=o.indL?4:.15;m.indR.emissiveIntensity=o.indR?4:.15;beam.intensity=(o.beam?90:28)*(day?.3:1);
  // see inside: the tank for fuel, the side panel for the battery
  const fs=part==='battery'?.13:1,ft=part==='fuel'?.3:1,k=Math.min(1,dt*5);st.fade.side+=(fs-st.fade.side)*k;st.fade.tank+=(ft-st.fade.tank)*k;
  m.side.opacity=m.sideD.opacity=st.fade.side;m.seatF.opacity=1;m.tank.opacity=st.fade.tank;for(const q of['side','sideD','seatF','tank'])m[q].depthWrite=m[q].opacity>.9;fuel.visible=st.fade.tank<.93;const fy=.72+(.985-.72)*cl(o.fuel/13,0,1);lvl.set(V(0,-1),fy);
  const pulse=.5+.5*Math.sin(tm*4),hi=(q,c,x)=>{q.emissive.set(c);q.emissiveIntensity=x};hi(m.battT,'#7bc96a',part==='battery'?.12+.2*pulse:0);hi(m.eng,'#7bc96a',0);if(o.mil)hi(m.eng,'#ff9500',.1+.3*pulse);hi(m.discF,'#ffe2b0',part==='brakes'?.03+.1*pulse:0);
  const lo=o.tyreLow;hi(m.knR,lo?'#ff2010':'#7bc96a',lo?.3+.5*pulse:part==='rear'?0:0);hi(m.tyR,lo?'#ff2010':'#000',lo?.12+.2*pulse:0);
  bike.updateMatrixWorld(true);sun.target.position.set(p.x,.5,p.y);sun.position.set(p.x,.5,p.y).addScaledVector(sunDir,15);
  if(mode==='front'){bike.visible=false;const c=V(.62,1.12).applyMatrix4(body.matrixWorld),t=V(9,.55).applyMatrix4(body.matrixWorld);if(!calm)c.y+=.012*Math.sin(tm*13)*Math.min(1,o.v/10);cam.up.copy(V(0,1).transformDirection(body.matrixWorld));cam.position.copy(c);cam.lookAt(t);cam.fov=62;first=true}
  else{bike.visible=true;const f=F[part]||F.all;if(!calm)orbit=(orbit+dt*(part==='all'?16:0))%360;const ta=part==='all'?orbit:f[2]+(calm?0:f[4]*Math.sin(tm*.5)),q=first?1:Math.min(1,dt*2.6);first=false;cur.t.lerp(f[0],q);cur.d+=(f[1]-cur.d)*q;cur.a+=(near(cur.a,ta)-cur.a)*(part==='all'&&Math.abs(near(cur.a,ta)-cur.a)<3?1:q);cur.e+=(f[3]-cur.e)*q;
   const t=cur.t.clone().applyMatrix4(body.matrixWorld),a=cur.a/57.3,e=cur.e/57.3,off=V(Math.cos(a)*Math.cos(e),Math.sin(e),Math.sin(a)*Math.cos(e)).multiplyScalar(cur.d).applyAxisAngle(V(0,1),bike.rotation.y);cam.up.set(0,1,0);cam.position.copy(t).add(off);cam.position.y=Math.max(.12,cam.position.y);cam.lookAt(t);cam.fov=30}
  // follow the camera with the far scenery
  const cx=cam.position.x,cz=cam.position.z;sky.position.set(cx,0,cz);H1.position.set(cx,0,cz);H2.position.set(cx,0,cz);const g=5;ground.position.set(Math.round(cx/g)*g,0,Math.round(cz/g)*g);
  mode==='front'?cam.clearViewOffset():cam.setViewOffset(W,H,-W*(part==='all'?.12:.09),H*.075,W,H);cam.updateProjectionMatrix();R.render(scene,cam);return mode==='front'&&o.seen?boxes(o.seen,W,H):[]}};
return api};
