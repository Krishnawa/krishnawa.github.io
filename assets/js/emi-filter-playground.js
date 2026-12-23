/*
 * EMI filter playground (_includes/emi-filter-playground.html).
 * Animated explainer, five designs to compare, and an auto design.
 * It has a small frequency-domain model of its own, up to 30 MHz. For real
 * design work use the full simulator in assets/js/emi-filter-sim.js.
 *
 * Change these first: O (operating point), SETS (the five designs),
 * PARTS (labels, standard values, slider range), LESSONS and SWEEPS.
 */
(() => {
const root = document.querySelector('[data-emi-play]');
if (!root) return;
root.innerHTML = `
<div id="ep-top"><div class="h2" role="heading" aria-level="2">EMI filter playground</div>
<div class="row"><label class="cls" for="ep-cls">CISPR 25 <select id="ep-cls" aria-label="CISPR 25 class (average limit)"><option value="5">Class 5 (strictest)</option><option value="4">Class 4</option><option value="3">Class 3</option><option value="2">Class 2</option><option value="1">Class 1</option></select></label><button id="ep-cmp" aria-pressed="true">Designs A–E: on</button><button id="ep-pin" aria-pressed="false">📌 Pin circuit: off</button><button id="ep-play">Pause motion</button><button id="ep-tour">▶ Play all lessons</button></div></div>
<div id="ep-stage"><section class="card">
<div id="ep-res"><div><small class="dm">Between the wires</small><strong id="ep-rD"></strong></div><div><small class="cm">Through the case</small><strong id="ep-rC"></strong></div><div><small id="ep-mh"></small><strong id="ep-rM"></strong></div></div>
<details class="mx"><summary>What is margin?</summary><p>Margin is how far the noise stays under the CISPR 25 limit: <b>margin = limit − noise</b>, both in dBµV, at the worst switching harmonic inside a protected radio band. <b>+6 dB</b> means the noise is half of what is allowed, <b>+20 dB</b> a tenth. <b>0 dB</b> sits right on the limit, and a <b>negative</b> margin fails the test. Aim for 6 dB or more, because a real measurement can differ from a model by a few dB.</p></details>
<div class="row vw" role="group" aria-label="Which noise to show"></div>
<div class="schp"><div class="schw"><button class="unpin" type="button" aria-label="Unpin the circuit">Unpin ✕</button><svg id="ep-sch" role="group" aria-label="Animated filter schematic. Tap a part to remove it or put it back."></svg><div class="row ds schd" role="group" aria-label="Design shown in the circuit"><span class="m">Design</span><button type="button" data-i="0"><i class="sw" style="background:var(--s0)"></i>A</button><button type="button" data-i="1"><i class="sw" style="background:var(--s1)"></i>B</button><button type="button" data-i="2"><i class="sw" style="background:var(--s2)"></i>C</button><button type="button" data-i="3"><i class="sw" style="background:var(--s3)"></i>D</button><button type="button" data-i="4"><i class="sw" style="background:var(--s4)"></i>E</button><span class="m schn"></span></div><div class="nvc" role="group" aria-label="Edit a part value"></div></div></div>
<small>Tap a part to remove it or put it back. On a phone, turn it sideways or pinch to zoom for a bigger circuit. Bigger, livelier dots mean more noise current (log scale). Grey dots are the normal supply current.</small><details class="mx"><summary>What is “Meter 50 Ω”?</summary><p>It is the test receiver (or spectrum analyser) that measures the noise. In a CISPR 25 test each supply wire goes through a LISN to the metal case, here the ground plane, and the receiver’s <b>50 Ω input</b> sits across the LISN’s measurement port. There is one on each wire. The noise in every graph is the voltage across that 50 Ω, in dBµV. The LISN also gives the wire the same impedance in every lab, so results can be compared.</p></details>
<div id="ep-cap" aria-live="polite"><div class="h3" role="heading" aria-level="4" id="ep-ct"></div><p id="ep-cx"></p></div>
</section><aside class="card" id="ep-les"><div class="h3" role="heading" aria-level="4">Lessons</div><div class="g" id="ep-l1"></div><div class="h3" role="heading" aria-level="4">Watch a value change</div><div class="g" id="ep-l2"></div></aside></div>

<div class="h2" role="heading" aria-level="3">Auto design from your frequency</div>
<div class="card"><p>Enter your converter. The tool picks standard values that bring the switching noise under the CISPR 25 <span id="ep-clsn">Class 5</span> average limit (pick the class at the top), and <span id="ep-autoto">saves them as design E</span>.</p>
<div id="ep-op" class="flds"></div>
<div class="row" style="margin-top:12px"><button id="ep-auto" class="pri">Calculate my filter</button></div>
<div id="ep-steps" aria-live="polite"></div></div>

<div class="h2" role="heading" aria-level="3">Choose the component values</div>
<div class="card"><div class="ds"><div class="row" id="ep-tabs" role="group" aria-label="Design to edit"></div>
<label class="nm" for="ep-name">Name <input type="text" id="ep-name" maxlength="28"></label>
<div class="row dup"><label for="ep-copy">Copy into <select id="ep-copy"></select></label><button id="ep-dup">⧉ Duplicate and edit</button></div>
<small class="m">Copies these values over the design you pick and opens the copy, so the original stays as it is.</small>
<div class="row dup"><button id="ep-sim">⇣ Open this design in the detailed simulator</button></div><small class="m" id="ep-simm">Copies the parts, the switching frequency, the input voltage and Vout / Iout into the detailed simulator further down, where every part has its full set of values (ESR, ESL, rating, DC bias, saturation).</small></div>
<fieldset id="ep-en" class="en"><legend>Parts in this design (tick to fit, untick to remove)</legend></fieldset>
<div id="ep-load" class="flds"></div>
<div id="ep-parts" class="flds"></div>
<div class="row" style="margin-top:12px"><button id="ep-reset">Reset all designs</button></div></div>

<div class="ds"><div class="h2" role="heading" aria-level="3">Compare the designs</div>
<div class="card"><div class="row" id="ep-show" role="group" aria-label="Designs to show"></div><div class="tkey" aria-label="Arrow legend"><span><b class="g">▲</b> green: higher is better</span><span><b class="r">▼</b> red: lower is worse</span><span class="m">Part values have no arrows: there is no better direction (a bigger part filters more but costs size and money).</span></div><div class="scr"><table id="ep-tab"></table></div>
<small>Noise is checked at the input voltage shown in the graphs, stability at the lowest one. Attenuation and impedance: higher is better. Margin (limit − noise) and stability gap: higher is better, and 6 dB or more is a good target. Below 0 dB fails.</small></div></div>

<div class="h2" role="heading" aria-level="3">Graphs</div>
<div class="row ds" style="margin-bottom:8px"><span class="row" id="ep-mode" role="group" aria-label="Designs in the graphs"><button data-g="all">All designs</button><button data-g="one">Selected design only</button></span></div>
<div class="row vw" role="group" aria-label="Which noise to show in the graphs" style="margin-bottom:8px"></div>
<div id="ep-key" class="key"></div>
<div class="gr" id="ep-gr"></div>
<details class="card hl" id="ep-hl"><summary><b>List every harmonic</b> (selected design, levels in dBµV)</summary><div class="scr"><table><thead><tr><th>Harmonic</th><th>Frequency</th><th>Noise</th><th>Limit</th><th>Margin</th></tr></thead><tbody></tbody></table></div></details>

<div class="h2" role="heading" aria-level="3">What attenuation means in numbers</div>
<p>Attenuation tells you how many times smaller the noise gets. Decibels are just a short way to write that number.</p>
<div class="two"><div class="card"><div class="h3" role="heading" aria-level="4">dB translator</div><div id="ep-dbn"></div>
<label for="ep-dbs" class="m">Attenuation</label><input type="range" id="ep-dbs" min="0" max="80" step="1" value="40"><div class="row" id="ep-dbb"></div>
<div style="margin-top:14px"><small>Noise going in: 13 mV</small><div class="bar"><i style="width:100%;background:var(--dm)"></i></div><small id="ep-dbo"></small><div class="bar"><i id="ep-dbi" style="background:var(--dm)"></i></div></div>
<p class="m" style="margin-top:12px">Every 20 dB divides by 10. Every 6 dB halves it. Adding dB means multiplying the divisions: 20 dB + 6 dB = ÷10 then ÷2 = ÷20.</p></div>
<div class="card"><div class="h3" role="heading" aria-level="4">The noise, step by step at <span id="ep-lf"></span></div><small>Bar length is dBµV. The dashed line is the average limit.</small><div class="lad" id="ep-ladD"></div><hr><div class="lad" id="ep-ladC"></div></div></div>
<p class="m" style="margin-top:14px">Model: ceramics keep 56 % of their value (Y capacitors 89 % on average) for DC bias, 1 nH in each capacitor, 10 ns edges, 85 % efficiency, choke coupling 0.99, 0.8 V or less lost before the converter. It stops at 30 MHz, because above that the board layout decides the result.</p>
`;
const $=i=>document.getElementById('ep-'+i),PI=Math.PI,NS='http://www.w3.org/2000/svg',calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
// ---------- complex numbers and formatting ----------
const C=(r,i=0)=>[r,i],add=(a,b)=>[a[0]+b[0],a[1]+b[1]],mul=(a,b)=>[a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]],inv=a=>{const d=a[0]*a[0]+a[1]*a[1];return[a[0]/d,-a[1]/d]},div=(a,b)=>mul(a,inv(b)),par=(a,b)=>inv(add(inv(a),inv(b))),ab=a=>Math.hypot(a[0],a[1]);
const sig=v=>{const a=Math.abs(v);return a>=100?v.toFixed(0):a>=10?(+v.toFixed(1)).toString():(+v.toFixed(2)).toString()};
const eng=(v,u)=>{if(!v)return'0 '+u;const p=[[1e6,'M'],[1e3,'k'],[1,''],[1e-3,'m'],[1e-6,'µ'],[1e-9,'n'],[1e-12,'p']];const q=p.find(p=>Math.abs(v)>=p[0]*.9995)||p[6];return sig(v/q[0])+' '+q[1]+u};
const times=d=>{const r=10**(d/20);return r<1?'×'+(1/r).toFixed(1):'÷'+(r>=1000?Math.round(r/10)*10:r>=20?Math.round(r):+r.toFixed(1)).toLocaleString('en')};
const parse=t=>{const m=String(t).trim().replace(',','.').match(/^([\d.]+)\s*(meg|[pnuµμmkM]?)/);if(!m||!(+m[1]>0))return NaN;return+m[1]*({p:1e-12,n:1e-9,u:1e-6,'µ':1e-6,'μ':1e-6,m:1e-3,k:1e3,M:1e6,meg:1e6}[m[2]]||1)};
const esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`),dB=v=>20*Math.log10(Math.max(v,1e-12)*1e6),sg=v=>(v<0?'−':'+')+Math.abs(v).toFixed(1);
// ---------- data ----------
const O0={f:1e6,vlo:9,vhi:32,vin:32,vo:3.3,io:1,Cs:1e-11,tgt:6,cls:5},ON={Lf:1,Cf:1,Cin:1,Cd:1,Cx:1,Lcm:1,Cy:1};
const srf=l=>+(1e8/(l/1e-6)**.6).toPrecision(2);
const BASE={Lf:1e-6,srf:1e8,Cf:1e-5,Cin:1e-5,Cd:2.2e-5,Rd:.3,Cx:2.2e-6,Lcm:1e-5,Cy:2.2e-7};
const mk=(name,v={},on={})=>({name,v:{...BASE,...v},on:{...ON,...on},show:true});
const SETS=()=>[mk('Starting design'),mk('Small choke',{Lcm:1.8e-6,Lf:2.2e-6,srf:srf(2.2e-6),Rd:.5}),mk('Bigger inductor',{Lf:4.7e-6,srf:srf(4.7e-6),Rd:1}),mk('Smallest parts',{Lf:4.7e-7,srf:srf(4.7e-7),Cf:2.2e-6,Cin:4.7e-6,Cx:4.7e-7,Cy:4.7e-8}),mk('Auto design')];
const LI=[1e-7,2.2e-7,4.7e-7,1e-6,1.5e-6,2.2e-6,3.3e-6,4.7e-6,6.8e-6,1e-5,1.5e-5,2.2e-5,3.3e-5,4.7e-5],CA=[1e-6,2.2e-6,4.7e-6,1e-5,2.2e-5,4.7e-5];
const PARTS=[
['Lf','Filter inductor (Lf)','H',1e-7,1e-4,LI],['srf','Self-resonance of Lf','Hz',2e6,5e8,[5e6,1e7,2e7,4e7,6e7,1e8,2e8]],
['Cf','Filter capacitor (Cf)','F',1e-7,1e-4,[4.7e-7,...CA]],['Cin','Input capacitor at the converter (Cin)','F',1e-6,1e-4,CA],
['Cd','Bulk damping capacitor (Cd)','F',1e-6,1e-3,[1e-5,2.2e-5,4.7e-5,1e-4,2.2e-4,4.7e-4]],['Rd','Damping resistance (ESR of Cd)','Ω',1e-2,1e1,[.05,.1,.2,.3,.5,.75,1,1.5,2]],
['Cx','X capacitor (Cx)','F',1e-8,2e-5,[1e-7,2.2e-7,4.7e-7,1e-6,2.2e-6,4.7e-6,1e-5]],['Lcm','Common-mode choke (Lcm)','H',1e-6,1e-3,[1e-6,1.8e-6,4.7e-6,1e-5,2.2e-5,4.7e-5,1e-4,2.2e-4,4.7e-4]],
['Cy','Y capacitors (Cy), each','F',1e-9,1e-6,[1e-9,4.7e-9,1e-8,4.7e-8,1e-7,2.2e-7,4.7e-7]]];
const OPS=[['f','Switching frequency','Hz',1e5,5e6,[1e5,2.5e5,4e5,5e5,1e6,1.5e6,2.1e6,3e6]],['vlo','Lowest input voltage','V',5,60,[5,9,12,13.5,24,32,48]],['vhi','Highest input voltage','V',5,60,[5,9,12,13.5,24,32,48]],['vo','Output voltage','V',.8,24,[1.2,1.8,3.3,5,12]],['io','Output current','A',.1,10,[.5,1,2,3,5]],['Cs','Stray capacitance, switch node to case','F',1e-12,1e-10,[5e-12,1e-11,2e-11,5e-11]],['tgt','Margin you want','dB',0,20,[3,6,10]],['vin','Input voltage shown in the graphs','V',5,60,[5,9,12,13.5,24,32,48]]];
// CISPR 25 average limits below 30 MHz, dBµV: [from, to, Class 5 level, step per class]
const LIM5=[[1.5e5,3e5,50,10,'LW'],[5.3e5,1.8e6,34,8,'MW'],[5.9e6,6.2e6,33,6,'SW'],[2.6e7,2.8e7,24,6,'CB']];
let LIM=[];const setLim=c=>{LIM=LIM5.map(l=>[l[0],l[1],l[2]+(5-c)*l[3],l[4]])},band=f=>LIM.find(l=>f>=l[0]&&f<=l[1]),lmw=()=>LIM[1][2];setLim(5);
let pin=false,nv={},cmp=true,O={...O0},sets=SETS(),ai=0,V=sets[0].v,on=sets[0].on,view='dm',gm='all',run=!calm,ph=.05,lesson=-1,sweep=null,touring=false,tourT=0,capt='',capf=null,steps='';
// ---------- circuit model ----------
const lisn=w=>par(C(50),C(0,w*5e-6)),cap=(c,w,esl=1e-9,esr=.005)=>C(esr,w*esl-1/(w*c)),OPEN=C(1e9),SHORT=C(1e-6);
const coilZ=(l,w,fr,rp=5e3)=>{const cw=1/((2*PI*fr)**2*l);return par(par(add(C(0,w*l),C(.05)),C(0,-1/(w*cw))),C(rp))};
const zLf=(w,v=V)=>coilZ(v.Lf,w,v.srf),zLcm=(w,v=V)=>coilZ(v.Lcm*.995,w,2e8/Math.sqrt(v.Lcm/1e-6)),zCf=(w,v=V)=>cap(v.Cf*.56,w),zCy=(w,v=V)=>cap(v.Cy*1.78,w,7.5e-10,.02);
const vb=(o=O)=>o.vin-.5-.3*9/Math.max(o.vin,9),duty=(o=O)=>Math.min(.95,o.vo*1.008/vb(o)),sinc=x=>x?Math.sin(PI*x)/(PI*x):1;
const har=(A,n,o=O)=>Math.SQRT2*A/(n*PI)*Math.sin(n*PI*duty(o))*sinc(n*o.f*1e-8);
function net(w,v,o){const z2=mul(lisn(w),C(2)),zx=o.Cx?cap(v.Cx*.56,w):OPEN,zk=o.Lcm?C(.05,w*.02*v.Lcm):SHORT,za=o.Cf?zCf(w,v):OPEN,zl=o.Lf?zLf(w,v):SHORT,zi=o.Cin?cap(v.Cin*.56,w,5e-10):OPEN,zd=o.Cd?cap(v.Cd,w,5e-9,v.Rd):OPEN;
  const n3=par(zx,z2),b3=add(zk,n3),n2=par(za,b3),b2=add(zl,n2);return{z2,zx,za,zi,zd,n3,b3,n2,b2,zo:par(par(zi,zd),b2)}}
function DM(w,v=V,o=on){const k=net(w,v,o),V1=k.zo,i1=div(V1,k.b2),V2=mul(i1,k.n2),i2=div(V2,k.b3),V3=mul(i2,k.n3);return{V1,V2,V3,VL:mul(V3,C(.5)),ii:div(V1,k.zi),id:div(V1,k.zd),i1,i2,ic:div(V2,k.za),ix:div(V3,k.zx),iL:div(V3,k.z2)}}
function CM(w,v=V,o=on){const zp=mul(lisn(w),C(.5)),zc=o.Lcm?zLcm(w,v):SHORT,zy=o.Cy?zCy(w,v):OPEN,b=add(zc,zp),n=par(zy,b),I=inv(add(C(0,-1/(w*O.Cs)),n)),U=mul(I,n);return{I,iy:div(U,zy),ic:div(U,b),VL:mul(div(U,b),zp)}}
const amp=(o=O)=>vb(o);
const D=()=>{const w=2*PI*O.f,h=Math.abs(har(O.io,1)),d=DM(w);return Object.fromEntries(Object.entries(d).map(([k,x])=>[k,ab(x)*h]))},K=()=>{const w=2*PI*O.f,h=Math.abs(har(amp(),1)),d=CM(w);return Object.fromEntries(Object.entries(d).map(([k,x])=>[k,ab(x)*h]))};
// level at harmonic n for one design. kind: dm, cm or both (added, worst case)
const level=(n,v,o,kind,op=O)=>{const w=2*PI*op.f*n;return(kind!='cm'?ab(DM(w,v,o).VL)*Math.abs(har(op.io,n,op)):0)+(kind!='dm'?ab(CM(w,v,o).VL)*Math.abs(har(amp(op),n,op)):0)};
function margin(v,o,kind,op=O){let m=1e9,at=0;for(let n=1;n*op.f<=3e7;n++){const l=band(n*op.f);if(!l)continue;const q=l[2]-dB(level(n,v,o,kind,op));if(q<m){m=q;at=n*op.f}}return at?{m,at,ok:1}:{m:lmw()-dB(level(1,v,o,kind,op)),at:op.f,ok:0}}
const zconv=(op=O)=>vb(op)**2*.85/(op.vo*op.io);
const lg=(a,b,n)=>Array.from({length:n+1},(_,i)=>a*(b/a)**(i/n));
const low=()=>({...O,vin:Math.min(O.vlo,O.vhi,O.vin)});
function stab(v,o,op=low()){let p=0,at=0;for(const f of lg(1e3,op.f/5,160)){const z=ab(net(2*PI*f,v,o).zo);if(z>p){p=z;at=f}}return{gap:20*Math.log10(zconv(op)/p),z:p,at}}
const noF={Lf:0,Cf:0,Cx:0,Lcm:0,Cd:0};
const attD=(f,v=V,o=on)=>{const w=2*PI*f;return 20*Math.log10(ab(DM(w,v,{...o,...noF,Cin:1}).VL)/ab(DM(w,v,o).VL))},attC=(f,v=V,o=on)=>{const w=2*PI*f;return 20*Math.log10(ab(CM(w,v,{...o,Lcm:0,Cy:0}).VL)/ab(CM(w,v,o).VL))};
// ---------- auto design ----------
function auto(){
  const up=(list,x)=>list.find(q=>q>=x*.98)||list[list.length-1],v={...BASE},o={...ON},M=O.tgt,hi=Math.max(O.vlo,O.vhi),lo=Math.min(O.vlo,O.vhi),op={...O,vin:lo},
    vs=[lo,Math.min(hi,Math.max(lo,2*O.vo+.8)),hi],worst=k=>vs.map(vin=>({...margin(v,o,k,{...O,vin}),vin})).reduce((a,b)=>b.m<a.m?b:a);
  const d=Math.min(.5,duty(op)),rip=.05;v.Cin=up(CA,op.io*d*(1-d)/(op.f*rip)/.56);
  const ce=v.Cin*.56,N=dB(ab(DM(2*PI*op.f,v,{...o,...noF}).V1)*Math.abs(har(op.io,1,op)));
  let done=false;for(const cf of CA.slice(2)){v.Cf=cf;for(const l of LI){v.Lf=l;v.srf=srf(l);v.Rd=Math.sqrt(l/ce);v.Cd=up([1e-5,2.2e-5,4.7e-5,1e-4,2.2e-4,4.7e-4],4*ce);const c=1/(2*PI*Math.sqrt(l*cf*.56));if(c<op.f/8&&worst('dm').m>=M+6){done=true;break}}if(done)break}
  v.Rd=+v.Rd.toPrecision(1);
  let ok=false;for(const y of[1e-7,2.2e-7,4.7e-7]){v.Cy=y;for(const l of PARTS[7][5]){v.Lcm=l;if(worst('both').m>=M){ok=true;break}}if(ok)break}
  const m=worst('both'),s=stab(v,o,op),fc=1/(2*PI*Math.sqrt(v.Lf*v.Cf*.56));
  sets[4]={name:'Auto design '+eng(op.f,'Hz'),v,o,on:o,show:true};
  steps=`<ol><li><b>Input capacitor:</b> ${eng(v.Cin,'F')}, so the ripple at the converter stays near ${eng(rip,'V')}.</li><li><b>Noise to remove at ${eng(op.f,'Hz')}:</b> about ${N.toFixed(0)} dBµV before the filter.</li><li><b>Filter inductor and capacitor:</b> ${eng(v.Lf,'H')} with ${eng(v.Cf,'F')}. The corner is ${eng(fc,'Hz')}, ${(op.f/fc).toFixed(0)} times below your switching frequency. Pick an inductor with self-resonance above ${eng(Math.max(10*op.f,1e7),'Hz')} and a rating above ${sig(Math.max(.1,op.vo*op.io/.85/vb(op)*1.5))} A.</li><li><b>Damping:</b> ${eng(v.Cd,'F')} with about ${eng(v.Rd,'Ω')} in series.</li><li><b>Common-mode part:</b> ${eng(v.Lcm,'H')} choke with ${eng(v.Cy,'F')} from each wire to the case.</li></ol><p><b>Result: ${sg(m.m)} dB margin</b> ${m.ok?`at ${eng(m.at,'Hz')} and ${sig(m.vin)} V, the worst point from ${sig(lo)} to ${sig(hi)} V`:`against ${lmw()} dBµV (no harmonic falls in a limited band below 30 MHz)`}, stability gap ${s.gap.toFixed(0)} dB. ${m.m>=M?'':'These standard values can’t reach your target. Lower the stray capacitance or add a second filter stage. '}This covers up to 30 MHz only. Confirm it with a measurement.</p>`;
  pick(4);gm='all'}
// ---------- fields: standard value, typed value, slider ----------
const fld=c=>`<div class="fld"><label for="ep-t-${c[0]}">${c[1]}</label><div class="pair"><select id="ep-q-${c[0]}" aria-label="${c[1]}, standard values">${c[5].map(x=>`<option value="${x}">${eng(x,c[2])}</option>`).join('')}<option value="">Custom</option></select><input type="text" id="ep-t-${c[0]}" inputmode="text" autocomplete="off" spellcheck="false"></div>${c[0]=='tgt'?'':`<input type="range" id="ep-s-${c[0]}" min="0" max="1000" aria-label="${c[1]}, slider">`}</div>`;
// load current: the same setting as "Output current" in the auto design, shown here too
const LOADF=['ioL','Load current (converter output, same for every design)','A',.1,10,[.5,1,2,3,5]],LOADO={get ioL(){return O.io},set ioL(x){O.io=x}};
$('op').innerHTML=OPS.map(fld).join('');$('load').innerHTML=fld(LOADF);$('parts').innerHTML=PARTS.map(fld).join('');
// on/off switch for each part; srf belongs to Lf and Rd to Cd
const ENN={Lf:'Lf',Cf:'Cf',Cin:'Cin',Cd:'Cd',Cx:'Cx',Lcm:'Lcm',Cy:'Cy'},OWN={srf:'Lf',Rd:'Cd'};
$('en').insertAdjacentHTML('beforeend',Object.keys(ENN).map(k=>`<label><input type="checkbox" data-k="${k}"> ${ENN[k]}</label>`).join(''));
$('en').onchange=e=>{const k=e.target.dataset.k;if(!k)return;stopAuto();on[k]=e.target.checked?1:0;update();save()};
const ALLF=[...OPS.map(c=>[c,()=>O]),[LOADF,()=>LOADO],...PARTS.map(c=>[c,()=>V])],toX=(c,x)=>1000*Math.log(x/c[3])/Math.log(c[4]/c[3]);
function setV(c,g,x){if(!(x>=0))return paint();x=Math.max(c[3],Math.min(c[4],x));if(/^v(in|lo|hi)$/.test(c[0])&&x<O.vo*1.1+.8)x=O.vo*1.1+.8;if(c[0]=='vo')x=Math.min(x,(Math.min(O.vin,O.vlo,O.vhi)-.8)/1.1);stopAuto();g()[c[0]]=+x.toPrecision(3);if(c[0]=='Lf')V.srf=srf(V.Lf);update();save()}
for(const[c,g]of ALLF){$('q-'+c[0]).onchange=e=>e.target.value&&setV(c,g,+e.target.value);$('t-'+c[0]).onchange=e=>setV(c,g,parse(e.target.value));const s=$('s-'+c[0]);if(s)s.oninput=e=>setV(c,g,+(c[3]*(c[4]/c[3])**(e.target.value/1000)).toPrecision(2))}
// ---------- edit a value from the schematic: pick, type or slide ----------
const ED=document.createElement('div');ED.id='ep-ed';ED.className='ed';ED.hidden=true;ED.setAttribute('role','dialog');root.append(ED);let edk=null;
function openEd(k){const c=PARTS.find(q=>q[0]==k);edk=k;ED.innerHTML=`<div class="edh"><b>${c[1]}</b><button type="button" class="edx">Done</button></div><div class="pair"><select aria-label="${c[1]}, standard values">${c[5].map(x=>`<option value="${x}">${eng(x,c[2])}</option>`).join('')}<option value="">Custom</option></select><input type="text" inputmode="text" autocomplete="off" spellcheck="false" aria-label="${c[1]}, type a value such as 4.7u"></div><input type="range" min="0" max="1000" aria-label="${c[1]}, slider"><small class="m">Type a value such as 4.7u, 470n or 2.2µ and press Enter. Tap the part itself to remove it or put it back.</small>`;
  const[q,t,r]=ED.querySelectorAll('select,input'),g=()=>V;q.onchange=()=>q.value&&setV(c,g,+q.value);t.onchange=()=>setV(c,g,parse(t.value));t.onkeydown=e=>{if(e.key=='Enter')t.blur()};r.oninput=()=>setV(c,g,+(c[3]*(c[4]/c[3])**(r.value/1000)).toPrecision(2));
  ED.querySelector('.edx').onclick=closeEd;ED.hidden=false;edPaint();if(matchMedia('(pointer:fine)').matches){t.focus({preventScroll:true});t.select()}}
function closeEd(){ED.hidden=true;edk=null}
function edPaint(){if(!edk||ED.hidden)return;const c=PARTS.find(q=>q[0]==edk),x=V[edk],[q,t,r]=ED.querySelectorAll('select,input'),m=c[5].find(y=>Math.abs(y/x-1)<.005);q.value=m==null?'':m;if(document.activeElement!==t)t.value=eng(x,c[2]);if(document.activeElement!==r)r.value=toX(c,x)}
addEventListener('keydown',e=>{if(e.key=='Escape'&&!ED.hidden)closeEd()});
function paint(){edPaint();for(const[c,g]of ALLF){const x=g()[c[0]],t=$('t-'+c[0]),q=c[5].find(y=>Math.abs(y/x-1)<.005);$('q-'+c[0]).value=q==null?'':q;if(document.activeElement!==t||!t.dataset.d)t.value=eng(x,c[2]);const s=$('s-'+c[0]);if(s&&document.activeElement!==s)s.value=toX(c,x)}}
// ---------- designs ----------
const LET='ABCDE',col=i=>`var(--s${i})`;
function pick(i){touring=false;sweep=null;lesson=-1;ai=i;V=sets[i].v;on=sets[i].on;capt='Design '+LET[i]+': '+sets[i].name;capf=own;update();save()}
const own=()=>`Red noise at the meter: ${eng(D().VL,'V')}. Blue noise: ${eng(K().VL,'V')}. Tap parts, change values, or press a lesson.`;
function stopAuto(){sweep=null;touring=false;if(lesson>=0){lesson=-1;capt='Lesson circuit, with your changes';capf=own}}
$('tabs').innerHTML=[...LET].map((l,i)=>`<button data-i="${i}"><i class="sw" style="background:${col(i)}"></i>${l}</button>`).join('');$('tabs').onclick=e=>{const b=e.target.closest('button');if(b)pick(+b.dataset.i)};
$('show').innerHTML=[...LET].map((l,i)=>`<button data-i="${i}"></button>`).join('');$('show').onclick=e=>{const b=e.target.closest('button');if(b){const s=sets[+b.dataset.i];s.show=!s.show;update();save()}};
$('name').oninput=e=>{if(ai>=0){sets[ai].name=e.target.value;capt='Design '+LET[ai]+': '+sets[ai].name;update();save()}};
$('copy').innerHTML=[...LET].map((l,i)=>`<option value="${i}">${l}</option>`).join('');
// duplicate the values on screen into another slot and open the copy
// hand the open design to the detailed simulator on the same page
$('sim').onclick=()=>{const r=document.querySelector('.emi-sim[data-emi-sim]'),a=r&&r.__emi;if(!a){$('simm').textContent='The detailed simulator is not on this page.';return}
 a.applyMany({'src.vin':O.vin,'ld.fsw':O.f,'ld.mode':'out','ld.vo':O.vo,'ld.io':O.io,'ld.cpar':O.Cs,'ts.cls':String(O.cls),'ts.margin':O.tgt,
 'cmc.en':!!(on.Lcm||on.Cx||on.Cy),'cmc.l':on.Lcm?V.Lcm:1e-6,'cmc.k':.995,'cmc.sfr':2e8/Math.sqrt(V.Lcm/1e-6),'cx.en':!!on.Cx,'cx.c':V.Cx,'cy.en':!!on.Cy,'cy.c':V.Cy,
 'pi.en':true,'c1.en':!!on.Cf,'c1.c':V.Cf,'l1.en':!!on.Lf,'l1.l':V.Lf,'l1.sfr':V.srf,'l2.en':false,'c2.en':!!on.Cin,'c2.c':V.Cin,'c2.esr':.005,'cd.en':!!on.Cd,'cd.c':V.Cd,'cd.esr':V.Rd});
 r.scrollIntoView({behavior:calm?'auto':'smooth',block:'start'})};
$('dup').onclick=()=>{const i=+$('copy').value;if(i===ai)return;sets[i]={name:(ai>=0?sets[ai].name:capt.replace(/^Design .: /,'')).slice(0,23)+' copy',v:{...V},on:{...on},show:true};pick(i)};
$('reset').onclick=()=>{O={...O0,cls:O.cls};sets=SETS();auto();steps='';gm='all';pick(0)};
$('auto').onclick=()=>{auto();update();save()};
$('mode').onclick=e=>{const b=e.target.closest('button');if(b){gm=b.dataset.g;update()}};
const save=()=>{try{localStorage.setItem('emi-play:v2',JSON.stringify({O,sets,ai,cmp}))}catch(e){}};
$('cls').onchange=e=>{O.cls=+e.target.value;setLim(O.cls);update();save()};
root.querySelector('.schd').onclick=e=>{const b=e.target.closest('button');if(b)pick(+b.dataset.i)};
$('cmp').onclick=()=>{cmp=!cmp;if(!cmp)gm='one';update();save()};
// pin: keep the circuit at the top of the screen while the rest of the playground scrolls under it
{const P=root.querySelector('.schp'),W=root.querySelector('.schw'),set=x=>{pin=x;try{localStorage.setItem('emi-play:pin',x?'1':'0')}catch(e){}$('pin').setAttribute('aria-pressed',x);$('pin').textContent='📌 Pin circuit: '+(x?'on':'off');place()};
 const place=()=>{const r=P.getBoundingClientRect(),R=root.getBoundingClientRect(),tb=document.getElementById('topbar-wrapper')||document.getElementById('topbar'),t=Math.max(0,tb?tb.getBoundingClientRect().bottom:0),h=W.offsetHeight,go=pin&&r.top<t&&R.bottom>t+h+60;
  if(go){P.style.height=P.offsetHeight+'px';W.classList.add('pinned');Object.assign(W.style,{top:t+'px',left:r.left+'px',width:r.width+'px'})}else if(W.classList.contains('pinned')){W.classList.remove('pinned');W.removeAttribute('style');P.style.height=''}};
 try{pin=localStorage.getItem('emi-play:pin')=='1'}catch(e){}
 $('pin').onclick=()=>set(!pin);W.querySelector('.unpin').onclick=()=>set(false);addEventListener('scroll',place,{passive:true});addEventListener('resize',place);set(pin)}
// ---------- lessons ----------
const only=(...k)=>Object.fromEntries(Object.keys(ON).map(q=>[q,k.includes(q)?1:0])),off=(...k)=>Object.fromEntries(Object.keys(ON).map(q=>[q,k.includes(q)?0:1])),W1=()=>2*PI*O.f;
const LESSONS=[
['Noise is born','dm',9,{},only(),()=>`Inside the converter a switch opens and closes ${sig(O.f/1e6)} million times a second. Each time it closes it grabs ${O.io} A, then lets go. With no filter, that pulsing current is pulled straight through the supply cable, and this ideal model puts ${eng(D().VL,'V')} at the meter.`],
['Input cap: local tank','dm',9,{},only('Cin'),()=>`Cin sits right at the converter and hands over each gulp of current itself: ${eng(D().ii,'A')} circles in the short loop next to it. Only ${eng(D().VL,'V')} per line still reaches the meter.`],
['Lf + Cf: pi filter','dm',9,{},only('Cin','Cd','Lf','Cf'),()=>`Lf is ${eng(ab(zLf(W1())),'Ω')} at this frequency and Cf is only ${eng(ab(zCf(W1())),'Ω')}. Lf blocks the noise, and what gets through takes the easy path down Cf. ${eng(D().V1,'V')} becomes ${eng(D().V2,'V')}.`],
['X capacitor','dm',9,{},{...ON},()=>`Cx connects wire to wire, so it shorts red noise between V+ and V−. Working with the choke’s small leakage inductance, it cuts ${eng(D().V2,'V')} to ${eng(D().V3,'V')}.`],
['Noise leaks to the case','cm',32,{},off('Cy','Lcm'),()=>`The switch node jumps between 0 and ${O.vin} V. Through just ${eng(O.Cs,'F')} of stray capacitance it pushes ${eng(K().I,'A')} into the metal case. This blue current leaves on both wires together, so Lf and Cx can’t catch it.`],
['Y capacitors','cm',32,{},off('Lcm'),()=>`Cy connects each wire to the case. It gives the blue current a ${eng(ab(zCy(W1())),'Ω')} shortcut home, so only ${eng(K().ic,'A')} still goes round through the cable. It needs a short, wide connection to a metal case.`],
['Common-mode choke','cm',32,{},{...ON},()=>`Blue current flows the same way in both windings, so the magnetic fields add up and the choke acts as ${eng(ab(zLcm(W1())),'Ω')}. Supply current flows in opposite ways, the fields cancel, and it passes freely.`],
['A choke that is too small','both',32,{Lcm:1.8e-6},{...ON},()=>`At 1.8 µH the choke is only ${eng(ab(zLcm(W1())),'Ω')}. Red noise is well controlled, but blue noise is ${eng(K().VL,'V')}, ${dB(K().VL)>lmw()?'over':'under'} the ${eng(10**(lmw()/20)*1e-6,'V')} limit (${lmw()} dBµV, Class ${O.cls}).`],
['The right size','both',32,{},{...ON},()=>`Changing only the choke to 10 µH brings blue noise down to ${eng(K().VL,'V')}, ${dB(K().VL)>lmw()?'still over':'below'} the ${eng(10**(lmw()/20)*1e-6,'V')} limit (${lmw()} dBµV, Class ${O.cls}).`]];
const SWEEPS=[
['Sweep frequency','f',2e5,5e6,'both',32,()=>`At ${eng(O.f,'Hz')}, Lf is ${eng(ab(zLf(W1())),'Ω')} and Cf is ${eng(ab(zCf(W1())),'Ω')}. Watch the dots slide along the attenuation graph: the same parts filter better as frequency rises.`],
['Sweep choke','Lcm',1e-6,4.7e-5,'cm',32,()=>`A ${eng(V.Lcm,'H')} choke gives ${eng(ab(zLcm(W1())),'Ω')}. Watch the blue cable current shrink as it grows.`],
['Sweep inductor','Lf',1e-7,1e-5,'dm',9,()=>`Lf = ${eng(V.Lf,'H')}. The corner frequency is ${eng(1/(2*PI*Math.sqrt(V.Lf*V.Cf*.56)),'Hz')}. A bigger Lf moves the attenuation curve left, so there is more attenuation at your frequency.`],
['Sweep input voltage','vin',9,32,'both',9,()=>`At ${O.vin.toFixed(0)} V the switch is on ${(duty()*100).toFixed(0)} % of the time. Here red noise is worst at low voltage and blue noise at high voltage, so check both ends.`]];
$('l1').innerHTML=LESSONS.map((l,i)=>`<button data-i="${i}">▶ ${l[0]}</button>`).join('');$('l2').innerHTML=SWEEPS.map((l,i)=>`<button data-w="${i}">▶ ${l[0]}</button>`).join('');
function start(n,vw,vin,v,o,t,fn){lesson=n;ai=-1;O={...O0,cls:O.cls,vin};V={...BASE,...v};on={...o};view=vw;gm='one';capt=t;capf=fn}
function go(i){sweep=null;const l=LESSONS[i];start(i,l[1],l[2],l[3],l[4],l[0],l[5]);if(!calm)run=true;update()}
function goS(i){touring=false;const s=SWEEPS[i];start(100+i,s[4],s[5],{},{...ON},s[0],s[6]);sweep={k:s[1],a:s[2],b:s[3],t:0,o:s[1]=='f'||s[1]=='vin'};run=true;update()}
$('l1').onclick=e=>{const b=e.target.closest('button');if(b){touring=false;go(+b.dataset.i)}};$('l2').onclick=e=>{const b=e.target.closest('button');if(b)goS(+b.dataset.w)};
for(const v of root.querySelectorAll('.vw')){v.innerHTML='<button data-v="both">Both</button><button data-v="dm">Differential (red)</button><button data-v="cm">Common mode (blue)</button>';v.onclick=e=>{const b=e.target.closest('button');if(b){view=b.dataset.v;update()}}}
$('play').onclick=()=>{run=!run;if(!run)touring=false;update()};
$('tour').onclick=()=>{touring=!touring;if(touring){tourT=0;go(0)}update()};
// ---------- schematic ----------
let port=false,dots=[],lab={},parts={},cur=null,wpath={};
const P=(s,t)=>port?[t*1.12+10,(1000-s)*.86+8]:[s,t],pts=a=>'M'+a.map(p=>P(...p).map(v=>v.toFixed(1)).join(' ')).join('L');
const coil=(s0,t,dir)=>{const a=[];for(let i=0;i<4;i++)for(let k=0;k<=8;k++){const q=PI*k/8;a.push([s0+i*16+8-8*Math.cos(q),t-dir*9*Math.sin(q)])}return a},capS=(s,t)=>[[[s-13,t-4],[s+13,t-4]],[[s-13,t+4],[s+13,t+4]]],RT=110,RB=250,WT=30,WB=330;
function el(n,a,p,tx){const e=document.createElementNS(NS,n);for(const k in a)e.setAttribute(k,a[k]);if(tx!=null)e.textContent=tx;p.append(e);return e}
function txt(p,s,t,str,dl,dp,cls='',c){const[x,y]=P(s,t),d=port?dp:dl;return el('text',{x:x+d[0],y:y+d[1],'text-anchor':d[2]||'start',class:cls,style:c?`fill:var(--${c})`:''},p,str)}
function box(p,s0,t0,s1,t1,a){const A=P(s0,t0),B=P(s1,t1);return el('rect',{x:Math.min(A[0],B[0]),y:Math.min(A[1],B[1]),width:Math.abs(A[0]-B[0]),height:Math.abs(A[1]-B[1]),...a},p)}
function build(){
  const v=$('sch');port=false; // always horizontal; it scales to fit the window
  v.innerHTML='';v.setAttribute('viewBox',port?'0 0 424 876':'0 0 1000 362');v.classList.toggle('p',port);lab={};parts={};
  const st={fill:'none',stroke:'var(--ink)','stroke-width':2,'stroke-linejoin':'round'};
  el('path',{d:pts([[70,WT],[978,WT],[978,WB],[70,WB]]),fill:'none',stroke:'var(--line)','stroke-width':9,'stroke-linejoin':'round'},v);
  const G0=el('g',st,v),L=(...a)=>a.forEach(q=>el('path',{d:pts(q)},G0));
  L([[34,RT],[290,RT]],[[354,RT],[540,RT]],[[604,RT],[810,RT]],[[34,RB],[290,RB]],[[354,RB],[810,RB]],[[34,RT],[34,170]],[[34,190],[34,RB]],[[22,170],[46,170]],[[27,190],[41,190]]);
  for(const[r,w]of[[RT,WT],[RB,WB]]){const d=Math.sign(w-r);L([[110,r],[110,r+d*18]],[[110,r+d*62],[110,w]]);box(G0,98,r+d*18,122,r+d*62,{fill:'var(--card)'})}
  for(const t of[70,290])txt(v,110,t,port?'Meter':'Meter 50 Ω',[18,5],[0,-20,'middle']);
  txt(v,34,180,'Supply',[16,5],[0,-16,'middle']);if(port)txt(v,978,WT,'Case',[0,0],[14,24]);else txt(v,540,WT,'Metal case',[0,24,'middle'],[0,0]);
  const part=(k,name,hits,draw)=>{const g=el('g',{role:'button',tabindex:0,'aria-label':name},v),h=el('g',st,g);for(const q of hits)box(g,...q,{fill:'transparent',stroke:'none'});draw((...a)=>a.forEach(q=>el('path',{d:pts(q)},h)),g);parts[k]=g;const f=()=>{stopAuto();on[k]=on[k]?0:1;update();save()};g.onclick=f;g.onkeydown=e=>{if(e.key==' '||e.key=='Enter'){e.preventDefault();f()}}};
  const shunt=(k,s,n,name)=>part(k,name,[[s-20,RT+8,s+(port?20:52),RB-8]],(q,g)=>{q([[s,RT],[s,176]],[[s,184],[s,RB]],...capS(s,180));txt(g,s,180,n,[18,-6],[-13,-12,'end']);lab[k]=txt(g,s,180,'',[18,18],[13,-12],'v','dm')});
  shunt('Cx',190,'Cx','X capacitor');shunt('Cf',490,'Cf','Filter capacitor');shunt('Cd',636,'Cd','Bulk damping capacitor');shunt('Cin',722,'Cin','Input capacitor');
  part('Cy','Y capacitors',[[400,WT+8,462,RT-6],[400,RB+6,462,WB-8]],(q,g)=>{q([[424,RT],[424,74]],[[424,66],[424,WT]],...capS(424,70),[[424,RB],[424,286]],[[424,294],[424,WB]],...capS(424,290));for(const t of[70,290])txt(g,424,t,'Cy',[18,5],[0,-18,'middle']);lab.Cy=txt(g,418,180,'',[0,5,'middle'],[0,5,'middle'],'v','cm')});
  part('Lcm','Common-mode choke',[[284,RT-16,360,RB+16]],(q,g)=>{q(coil(290,RT,1),coil(290,RB,-1),[[294,126],[350,126]],[[294,234],[350,234]]);txt(g,322,180,'Lcm',[0,-4,'middle'],[0,-4,'middle']);lab.Lcm=txt(g,322,180,'',[0,16,'middle'],[0,17,'middle'],'v')});
  part('Lf','Filter inductor',[[534,RT-34,610,RT+34]],(q,g)=>{q(coil(540,RT,1));txt(g,572,RT,'Lf',[0,24,'middle'],[18,-3]);lab.Lf=txt(g,572,RT,'',[0,42,'middle'],[18,17],'v','dm')});
  box(v,810,86,912,274,{rx:6,fill:'var(--ink)'});
  // the value of each part, written next to it and kept up to date in update()
  nv={};for(const[k,x,y,a]of[['Cx',208,150,'start'],['Cf',508,150,'start'],['Cd',654,150,'start'],['Cin',740,150,'start'],['Lcm',322,156,'middle'],['Lf',572,86,'middle'],['Cy',442,96,'start']]){const g=el('g',{class:'nvg',role:'button',tabindex:0,'aria-label':'Edit the value of '+k},v);el('rect',{x:a=='start'?x-8:x-48,y:y-24,width:96,height:34,rx:6,class:'nvh'},g);nv[k]=el('text',{x,y,'text-anchor':a,class:'nv'},g);g.onclick=e=>{e.stopPropagation();openEd(k)};g.onkeydown=e=>{if(e.key=='Enter'||e.key==' '){e.preventDefault();openEd(k)}}}
  const bt=(t,d)=>{const e=txt(v,872,180,t,[0,d,'middle'],[0,d,'middle'],'v');e.style.fill='var(--bg)';return e};bt('Converter',-12);lab.sw=bt('',12);
  L([[912,180],[938,180]],[[946,180],[978,180]],[[938,167],[938,193]],[[946,167],[946,193]]);lab.Cs=txt(v,942,180,'',[-4,-26,'middle'],[-20,5,'end'],'v','cm');txt(v,942,180,'stray',[0,-42,'middle'],[20,5]);
  wpath={};const F=(id,kind,a)=>{const e=el('path',{d:pts(a)+(id=='DC'?'':'Z'),fill:'none',stroke:'none'},v);wpath[id]={e,kind,len:e.getTotalLength(),k:kind=='cm'?id.slice(0,-1):id}};
  F('DC','dc',[[34,180],[34,RT],[822,RT],[822,RB],[34,RB],[34,190]]);for(const[id,s]of[['ii',722],['id',636],['ic',490],['ix',190]])F(id,'dm',[[822,RT],[s,RT],[s,RB],[822,RB]]);F('iL','dm',[[822,RT],[110,RT],[110,WT],[70,WT],[70,WB],[110,WB],[110,RB],[822,RB]]);
  for(const[r,w,n]of[[RT,WT,'a'],[RB,WB,'b']]){F('cy'+n,'cm',[[905,180],[978,180],[978,w],[424,w],[424,r],[905,r]]);F('cc'+n,'cm',[[905,180],[978,180],[978,w],[110,w],[110,r],[905,r]])}
  dots=[];const G=el('g',{'pointer-events':'none'},v);for(const id in wpath){const p=wpath[id],n=id=='DC'?14:Math.max(5,Math.round(p.len/(port?75:85)));for(let i=0;i<n;i++)dots.push({p,dc:id=='DC',u:i/n,c:el('circle',{r:4,fill:`var(--${p.kind})`},G)})}
}
const lvl=i=>Math.max(0,Math.min(1,(20*Math.log10(Math.max(i,1e-9)*1e6)+6)/120));
function tick(){const s=Math.sin(2*PI*ph);
  for(const d of dots){let l,x;if(d.dc){l=.35;x=(d.u+ph*.12)%1}else{l=cur?lvl(cur[d.p.k]):0;x=(d.u+(s*(12+62*l))/d.p.len+2)%1}
    if(!d.dc&&(l<.03||(view!='both'&&view!=d.p.kind))){d.c.style.display='none';continue}d.c.style.display='';const p=d.p.e.getPointAtLength(x*d.p.len);d.c.setAttribute('cx',p.x);d.c.setAttribute('cy',p.y);d.c.setAttribute('r',d.dc?2.6:1.6+6*l);d.c.setAttribute('opacity',d.dc?.7:.35+.65*l)}
  if(lab.sw)lab.sw.textContent=((ph%1)+duty()/2)%1<duty()?'switch ON':'switch OFF';
  const c=$('cur');if(c){const x=+c.dataset.a+(ph%2)/2*(+c.dataset.b);c.setAttribute('x1',x);c.setAttribute('x2',x)}}
// ---------- graphs ----------
const GR=[
['g3','Attenuation','up','Higher is better',['Find your switching frequency on the bottom axis (the dotted line).','Go up to the curve. The number on the left is how much the noise is reduced.','20 dB = 10 times smaller, 40 dB = 100 times smaller. Below 0 the filter makes noise worse.']],
['g4','How each inductor performs at your frequency','up','Higher is better at your frequency',['The left, rising part of the curve is where the coil works as an inductor.','The peak is its self-resonance. To the right of the peak it acts like a capacitor and lets noise through.','A good inductor is high at the dotted line and peaks well to the right of it (10 times or more).']],
['g6','Stability','down','Lower curve is better, a bigger gap is better',['The curves are the filter’s output impedance. The dashed black line is the converter’s input impedance.','The curve must stay below the dashed line everywhere, with at least 6 dB (half) between them: below the green dotted line.','Where to read it: the highest point of the curve in the white part, where it comes closest to the dashed line. The bracket marks that gap. Hover or drag across the graph to read any frequency.','A tall, sharp peak means too little damping: add bulk capacitance, or bring its resistance closer to √(Lf / Cin).']],
['g2','FFT: noise spectrum at the meter','down','Lower is better',['A square pulse is a stack of sine waves at 1×, 2×, 3×… the switching frequency. Each stick is one of these harmonics, and nothing exists between them.','At a high switching frequency there are few harmonics below 30 MHz (only 30 at 1 MHz), so the plot looks sparse. Lower the switching frequency to see more.','The grey areas are the protected radio bands, the dashed line is the limit for the class you picked. Only sticks inside a grey area count.','Where to read the margin: find the stick inside a grey band that comes closest to its dashed line (the bracket marks it). The gap is the margin. Every stick should stay under the green dotted line, which is the limit minus the margin you want.','Hover or drag across the graph to read any harmonic.']],
['g1','Noise in time','down','Smaller is better',['This is what an oscilloscope would show over two switching cycles.','Compare the peak-to-peak numbers, not the shapes.','The vertical line moves together with the animation above.']],
['g5','Impedance of each part (selected design)','both','Inductors: higher. Capacitors: lower.',['Solid lines are inductors, which block noise. Dashed lines are capacitors, which short it.','The gap between solid and dashed at your frequency is what makes the filter work.','Where a dashed line turns upward, the capacitor has become an inductor and stops helping.']],
['g7','Margin against choke size (selected design)','up','Higher is better',['Read the common-mode margin for each choke value. The dot is your choke.','Above 0 passes, in the red area fails. Aim for your target line.','Each time the choke doubles you gain at most 6 dB.']]];
// controls repeated on top of every graph, all in step with the ones above the graphs
const SEL=new Set(['g5','g7']),gbar=id=>`<div class="gbar">`+(SEL.has(id)?`<span class="row ds gpk" role="group" aria-label="Design shown in this graph">${[...LET].map((l,i)=>`<button data-i="${i}"><i class="sw" style="background:${col(i)}"></i>${l}</button>`).join('')}</span>`:`<span class="row ds gsh" role="group" aria-label="Designs to show">${[...LET].map((l,i)=>`<button data-i="${i}"><i class="sw" style="background:${col(i)}"></i>${l}</button>`).join('')}</span><span class="row ds gmo" role="group" aria-label="Designs in the graphs"><button data-g="all">Compare shown</button><button data-g="one">Only <b class="gon">A</b></button></span>`)+(id=='g7'?'':`<span class="row gvw" role="group" aria-label="Which noise to show"><button data-v="both">Both</button><button data-v="dm">Diff.</button><button data-v="cm">Common</button></span>`)+`</div>`;
$('gr').innerHTML=GR.map(g=>`<div class="card"><div class="h3" role="heading" aria-level="4">${g[1]}</div><span class="bdg">${{up:'↑',down:'↓',both:'↕'}[g[2]]} ${g[3]}</span>${gbar(g[0])}<div class="gkey" id="ep-k${g[0]}"></div><svg id="ep-${g[0]}" role="img"></svg><p class="rd" id="ep-t${g[0]}"></p><div class="how"><b>How to read it</b><ol>${g[4].map(x=>`<li>${x}</li>`).join('')}</ol></div></div>`).join('');
$('gr').addEventListener('click',e=>{const b=e.target.closest('.gbar button');if(!b)return;const d=b.dataset,p=b.parentNode.classList;
  if(p.contains('gsh')){if(gm=='one')return pick(+d.i);const s=sets[+d.i];s.show=!s.show;save()}else if(p.contains('gpk'))return pick(+d.i);else if(d.g)gm=d.g;else if(d.v)view=d.v;update()});
function frame(id,o){const v=$(id),w=v.clientWidth||320,h=v.clientHeight||280,a=46,b=w-12,t=14,g=h-36,x=f=>a+Math.log(f/o.x0)/Math.log(o.x1/o.x0)*(b-a),y=o.ylog?q=>g-Math.log(q/o.y0)/Math.log(o.y1/o.y0)*(g-t):q=>g-(q-o.y0)/(o.y1-o.y0)*(g-t);
  let s=`<clipPath id="c${v.id}"><rect x="${a}" y="${t-4}" width="${b-a}" height="${g-t+4}"/></clipPath>`;
  for(const[q,l]of o.yt)s+=`<line x1="${a}" x2="${b}" y1="${y(q)}" y2="${y(q)}" stroke="var(--line)" stroke-width="${q===0?1.8:.7}"/><text x="${a-6}" y="${y(q)+4}" text-anchor="end">${l}</text>`;
  for(const[q,l]of o.xt)s+=`<line x1="${x(q)}" x2="${x(q)}" y1="${t}" y2="${g}" stroke="var(--line)" stroke-width=".7"/><text x="${Math.min(x(q),b-14)}" y="${g+17}" text-anchor="middle">${l}</text>`;
  s+=`<text x="${b}" y="${h-3}" text-anchor="end">${o.xl}</text><text x="${a+4}" y="${t+9}">${o.yl}</text>`;const F={v,a,b,t,g,x,y,s,o};v._F=F;return F}
const line=(F,xs,fn,c,dash)=>`<path clip-path="url(#c${F.v.id})" d="M${xs.map(q=>F.x(q).toFixed(1)+' '+Math.max(-999,Math.min(1999,F.y(fn(q)))).toFixed(1)).join('L')}" fill="none" stroke="${c}" stroke-width="2.4"${dash?' stroke-dasharray="7 5"':''}/>`;
const dot=(F,q,v,c,l='')=>{const y=Math.max(F.t,Math.min(F.g,F.y(v)));return`<circle cx="${F.x(q)}" cy="${y}" r="${l?8:6}" fill="${c}" stroke="var(--card)" stroke-width="2"/>${l?`<text x="${F.x(q)}" y="${y+4}" text-anchor="middle" class="dl">${l}</text>`:''}`},vl=(F,f)=>`<line x1="${F.x(f)}" x2="${F.x(f)}" y1="${F.t}" y2="${F.g}" stroke="var(--mut)" stroke-dasharray="3 3"/>`;
// a bracket between two levels at one frequency, with its label: where a margin or gap is read
const brk=(F,x,y1,y2,t,c='var(--ink)')=>{const a=Math.max(F.t,Math.min(F.g,y1)),b=Math.max(F.t,Math.min(F.g,y2)),r=x>F.b-120,tx=r?x-10:x+10;return`<g class="brk"><line x1="${x}" x2="${x}" y1="${a}" y2="${b}" stroke="${c}" stroke-width="2.4"/><line x1="${x-6}" x2="${x+6}" y1="${a}" y2="${a}" stroke="${c}" stroke-width="2.4"/><line x1="${x-6}" x2="${x+6}" y1="${b}" y2="${b}" stroke="${c}" stroke-width="2.4"/><text x="${tx}" y="${(a+b)/2+4}" text-anchor="${r?'end':'start'}" class="bt">${t}</text></g>`};
const FT=[[1e4,'10k'],[1e5,'100k'],[1e6,'1M'],[1e7,'10M'],[1e8,'100M']],probe={},pk=a=>Math.max(...a)-Math.min(...a);
const red='var(--dm)',blue='var(--cm)',end=(id,t)=>{$('t'+id).textContent=t;$(id).setAttribute('aria-label',t)};
function wave(v,o){const N=200,H=24,k=[];for(let n=1;n<=H;n++){const w=2*PI*O.f*n,i=har(O.io,n)*Math.SQRT2,u=har(amp(),n)*Math.SQRT2,d=DM(w,v,o),c=CM(w,v,o),q=sinc(n/(H+1));k.push([mul(d.V1,C(i*q)),add(mul(d.VL,C(view=='cm'?0:i*q)),mul(c.VL,C(view=='dm'?0:u*q)))])}
  const A=[],B=[];for(let j=0;j<=N;j++){const T=2*j/N;let x=0,y=0;for(let n=1;n<=H;n++){const c=Math.cos(2*PI*n*T),s=Math.sin(2*PI*n*T),z=k[n-1];x+=z[0][0]*c-z[0][1]*s;y+=z[1][0]*c-z[1][1]*s}A.push(-x);B.push(y)}return[A,B]}
// table of every harmonic of the selected design: level, limit, margin
function hlist(nn){const k=$('hl');if(!k||!k.open)return;const rows=nn.map(n=>{const f=n*O.f,l=band(f),d=dB(level(n,V,on,view)),m=l?l[2]-d:null;return`<tr${l?' class="in"':''}><td>${n}×</td><td>${eng(f,'Hz')}</td><td>${d.toFixed(1).replace('-','−')}</td><td>${l?l[3]+' '+l[2]:'–'}</td><td class="${m==null?'':m<0?'dm':'ok'}">${m==null?'–':sg(m)+' dB'}</td></tr>`}).join('');
  k.querySelector('tbody').innerHTML=rows}
function charts(){
  // a list of designs to draw: every shown set, or only the selected one
  const all=cmp&&gm=='all',LS=all?sets.map((s,i)=>({...s,c:col(i),l:LET[i],i})).filter(s=>s.show):[{v:V,on,l:'',i:ai}],FC=LS.find(s=>s.i==ai)||LS[0]||{v:V,on,l:''},fl=all&&LS.length>1?` (${FC.l})`:'',dm=view!='cm',cm=view!='dm',hz=f=>eng(f,'Hz');
  const cD=s=>all?s.c:red,cC=s=>all?s.c:blue,join=a=>a.filter(Boolean).join(all?'; ':', ')+'.';
  $('key').innerHTML=all?LS.map(s=>`<span><i class="sw" style="background:${s.c}"></i>${s.l} ${esc(s.name)}</span>`).join('')+(view=='both'?'<span class="m">Solid: differential. Dashed: common mode.</span>':''):'<span class="dm"><i class="sw" style="background:var(--dm)"></i>Differential</span><span class="cm"><i class="sw" style="background:var(--cm)"></i>Common mode</span>';
  const none=!LS.length;
  // legend of every colour and line that is on in each graph
  const ks=(c,d='',w=2.4)=>`<svg class="ks" width="26" height="12" aria-hidden="true"><line x1="1" x2="25" y1="6" y2="6" stroke="${c}" stroke-width="${w}"${d?` stroke-dasharray="${d}"`:''}/></svg>`,ka=c=>`<i class="ka" style="background:${c}"></i>`,K=(id,a)=>{$('k'+id).innerHTML=a.filter(Boolean).map(q=>`<span>${q[0]}${q[1]}</span>`).join('')},
    des=(sty='')=>all?LS.map(s=>[ks(s.c,sty),`${s.l} ${esc(s.name)}`]):[],two=(a,b)=>all?[...des(),dm&&cm&&[ks('var(--ink)'),`solid: ${a}`],dm&&cm&&[ks('var(--ink)','7 5'),`dashed: ${b}`]]:[dm&&[ks(red),a],cm&&[ks(blue),b]],
    fq=[ks('var(--mut)','3 3',1.5),'your switching frequency (or the hover point)'],brkK=t=>[`<svg class="ks" style="width:12px;height:14px" width="12" height="14" aria-hidden="true"><path d="M2 1H10M6 1V13M2 13H10" stroke="var(--ink)" stroke-width="2" fill="none"/></svg>`,t];
  K('g3',[...two('differential (between the wires)','common mode (through the case)'),fq]);
  K('g4',[...two('filter inductor Lf','common-mode choke'),fq]);
  K('g6',[...(all?des():[[ks(red),'filter output impedance']]),[ks('var(--ink)','7 4',2),'converter input impedance'],[ks('var(--ok)','2 4',2),'6 dB target'],[ka('rgba(127,127,127,.18)'),'not checked (above fsw / 5)'],brkK('smallest gap'+fl)]);
  K('g2',[...(all?des():[dm&&[ks(red),'differential harmonics'],cm&&[ks(blue),'common-mode harmonics']]),[ks('var(--ink)','5 3'),`CISPR 25 Class ${O.cls} average limit`],[ks('var(--ok)','2 4',2),`limit − ${O.tgt} dB (your target)`],[ka('rgba(127,127,127,.18)'),'radio band'],brkK('margin'+fl)]);
  K('g1',[[ks('var(--ink)'),'switch node'],...(all?des():[[ks(red),'ripple at the converter'],[ks(view=='cm'?blue:view=='dm'?red:'var(--ink)'),'noise at the meter']]),[ks('var(--mut)','3 3',1.5),'moves with the animation']]);
  K('g5',[['Lf',red,0],['Cf',red,1],['Lcm',blue,0],['Cy',blue,1]].filter(z=>on[z[0]]&&(view=='both'||(view=='dm')==(z[1]==red))).map(z=>[ks(z[1],z[2]?'7 5':''),z[0]+(z[2]?' (capacitor)':' (inductor)')]).concat([fq]));
  K('g7',[[ks(blue),'common-mode margin for each choke'],[ka(blue),'your choke'],[ks('var(--ink)','6 4',1.5),`target ${O.tgt} dB`],[ka('rgba(216,31,21,.15)'),'fails (below 0 dB)']]);
  {const xs=lg(1e4,3e7,200),F=frame('g3',{x0:1e4,x1:3e7,y0:-40,y1:160,yt:[[-40,'−40'],[0,'0'],[40,'40'],[80,'80'],[120,'120'],[160,'160']],xt:FT.slice(0,4),xl:'Frequency (Hz)',yl:'dB'}),f=probe.g3||O.f;
   F.v.innerHTML=F.s+LS.map(s=>(dm?line(F,xs,q=>attD(q,s.v,s.on),cD(s)):'')+(cm?line(F,xs,q=>attC(q,s.v,s.on),cC(s),all&&dm):'')).join('')+vl(F,f)+LS.map(s=>(dm?dot(F,f,attD(f,s.v,s.on),cD(s),s.l):'')+(cm?dot(F,f,attC(f,s.v,s.on),cC(s),s.l):'')).join('');
   end('g3',none?'No design is shown.':`At ${hz(f)}: `+join(LS.map(s=>[s.l,dm?`${all?'':'red '}${attD(f,s.v,s.on).toFixed(0)} dB (${times(attD(f,s.v,s.on))})`:'',cm?`${all?(dm?'/ ':''):'blue '}${attC(f,s.v,s.on).toFixed(0)} dB${all?'':` (${times(attC(f,s.v,s.on))})`}`:''].filter(Boolean).join(' '))))}
  {const xs=lg(1e4,3e8,260),F=frame('g4',{ylog:1,x0:1e4,x1:3e8,y0:1e-2,y1:1e5,yt:[[1e-2,'10m'],[.1,'0.1'],[1,'1'],[10,'10'],[100,'100'],[1e3,'1k'],[1e4,'10k'],[1e5,'100k']],xt:FT,xl:'Frequency (Hz)',yl:'Ω'}),f=probe.g4||O.f,z=(g,s)=>q=>ab(g(2*PI*q,s.v));
   F.v.innerHTML=F.s+LS.map(s=>(dm?line(F,xs,z(zLf,s),cD(s)):'')+(cm?line(F,xs,z(zLcm,s),cC(s),all&&dm):'')).join('')+vl(F,f)+LS.map(s=>(dm?dot(F,f,z(zLf,s)(f),cD(s),s.l):'')+(cm?dot(F,f,z(zLcm,s)(f),cC(s),s.l):'')).join('');
   end('g4',none?'No design is shown.':`At ${hz(f)}: `+join(LS.map(s=>[s.l,dm?`Lf ${eng(s.v.Lf,'H')} = ${eng(z(zLf,s)(f),'Ω')}${f>s.v.srf?' (past its peak)':''}`:'',dm&&cm?'·':'',cm?`choke ${eng(s.v.Lcm,'H')} = ${eng(z(zLcm,s)(f),'Ω')}`:''].filter(Boolean).join(' '))))}
  {const xs=lg(1e3,O.f,240),F=frame('g6',{ylog:1,x0:1e3,x1:O.f,y0:1e-3,y1:1e3,yt:[[1e-3,'1m'],[1e-2,'10m'],[.1,'0.1'],[1,'1'],[10,'10'],[100,'100'],[1e3,'1k']],xt:[[1e3,'1k'],...FT].filter(q=>q[0]<O.f*1.01),xl:'Frequency (Hz)',yl:'Ω'}),zc=zconv(low()),r=LS.map(s=>stab(s.v,s.on)),y=F.y(Math.min(900,zc)),y6=F.y(Math.min(900,zc/2)),pf=probe.g6,rs=stab(FC.v,FC.on);
   F.v.innerHTML=F.s+`<rect x="${F.x(O.f/5)}" width="${F.b-F.x(O.f/5)}" y="${F.t}" height="${F.g-F.t}" fill="var(--ink)" opacity=".06"/>`+LS.map((s,i)=>line(F,xs,q=>ab(net(2*PI*q,s.v,s.on).zo),all?s.c:red)+dot(F,r[i].at,r[i].z,all?s.c:red,s.l)).join('')+`<line x1="${F.a}" x2="${F.b}" y1="${y}" y2="${y}" stroke="var(--ink)" stroke-width="2" stroke-dasharray="7 4"/><text class="k" x="${F.b-4}" y="${y-6}" text-anchor="end">Converter: ${eng(zc,'Ω')}</text><line x1="${F.a}" x2="${F.b}" y1="${y6}" y2="${y6}" stroke="var(--ok)" stroke-width="2" stroke-dasharray="2 4"/><text class="tg" x="${F.b-4}" y="${y6+15}" text-anchor="end">6 dB target</text>`
    +(pf?vl(F,pf)+LS.map(s=>dot(F,pf,ab(net(2*PI*pf,s.v,s.on).zo),all?s.c:red,s.l)).join(''):brk(F,F.x(rs.at),F.y(rs.z),y,`gap ${rs.gap.toFixed(1)} dB${fl}`));
   end('g6',none?'No design is shown.':pf?`At ${hz(pf)}: converter ${eng(zc,'Ω')}; `+join(LS.map(s=>{const z=ab(net(2*PI*pf,s.v,s.on).zo);return`${s.l} filter ${eng(z,'Ω')}, gap ${(20*Math.log10(zc/z)).toFixed(1)} dB`.trim()})):`At ${sig(low().vin)} V in, the worst case, the smallest gap is: `+join(LS.map((s,i)=>`${s.l} ${r[i].gap.toFixed(0)} dB at ${hz(r[i].at)} ${r[i].gap>=6?'(stable)':'(risk)'}`.trim()))+' The bracket shows where it is read; the green dotted line is the 6 dB target. The shaded part is above the converter’s control range and is not checked.')}
  {const x0=Math.min(2e5,O.f*.8),F=frame('g2',{x0,x1:3e7,y0:-100,y1:120,yt:[[-80,'−80'],[-40,'−40'],[0,'0'],[40,'40'],[80,'80'],[120,'120']],xt:FT.slice(1,4).filter(q=>q[0]>=x0),xl:'Frequency (Hz)',yl:'dBµV'}),cl=q=>Math.max(-100,Math.min(120,q));let s=F.s;
   for(const l of LIM)if(l[1]>x0){const a=F.x(Math.max(x0,l[0]));s+=`<rect x="${a}" width="${Math.max(3,F.x(l[1])-a)}" y="${F.t}" height="${F.g-F.t}" fill="var(--ink)" opacity=".07"/><line x1="${a-2}" x2="${F.x(l[1])+2}" y1="${F.y(l[2])}" y2="${F.y(l[2])}" stroke="var(--ink)" stroke-width="2.4" stroke-dasharray="5 3"/><line x1="${a-2}" x2="${F.x(l[1])+2}" y1="${F.y(l[2]-O.tgt)}" y2="${F.y(l[2]-O.tgt)}" stroke="var(--ok)" stroke-width="2" stroke-dasharray="2 4"/>`}
   const nn=[];for(let n=1;n*O.f<=3e7&&n<=300;n++)nn.push(n);
   // one stick per switching harmonic (n × fsw); designs side by side
   if(all)LS.forEach((q,j)=>{const off=(j-(LS.length-1)/2)*2.4,y=nn.map(n=>cl(dB(level(n,q.v,q.on,view))));s+=nn.map((n,i)=>y[i]>-100?`<line x1="${F.x(n*O.f)+off}" x2="${F.x(n*O.f)+off}" y1="${F.g}" y2="${F.y(y[i])}" stroke="${q.c}" stroke-width="1.8" opacity=".85"/><circle cx="${F.x(n*O.f)+off}" cy="${F.y(y[i])}" r="2.4" fill="${q.c}"/>`:'').join('')+dot(F,O.f,y[0],q.c,q.l)})
   else for(const n of nn)for(const[k,c,o]of[['dm',red,-2],['cm',blue,2]]){if(view!='both'&&view!=k)continue;const y=cl(dB(level(n,V,on,k)));if(y>-100)s+=`<line x1="${F.x(n*O.f)+(n<12?o:0)}" x2="${F.x(n*O.f)+(n<12?o:0)}" y1="${F.g}" y2="${F.y(y)}" stroke="${c}" stroke-width="${n<12?3:1.6}"/>`}
   {let px=-99;for(const n of nn){const x=F.x(n*O.f);if(x-px>26&&n<=12){s+=`<text x="${x}" y="${F.t+10}" text-anchor="middle" class="k">${n}×</text>`;px=x}}}
   const ms=margin(FC.v,FC.on,view),pf=probe.g2,pn=pf&&Math.max(1,Math.min(nn.length,Math.round(pf/O.f)));
   if(pn){s+=vl(F,pn*O.f)}else if(ms.ok){const l=band(ms.at);s+=brk(F,F.x(ms.at)+(all?8:5),F.y(l[2]-ms.m),F.y(l[2]),`margin ${sg(ms.m)} dB${fl}`,ms.m<0?red:ms.m<O.tgt?'var(--warn,#b26b00)':'var(--ok)')}
   F.v.innerHTML=s;const r=LS.map(q=>margin(q.v,q.on,view));hlist(nn);
   end('g2',none?'No design is shown.':pn?`${pn}× = ${hz(pn*O.f)}: `+join(LS.map(q=>{const d=dB(level(pn,q.v,q.on,view)),l=band(pn*O.f);return`${q.l} ${d.toFixed(1).replace('-','−')} dBµV${l?`, margin ${sg(l[2]-d)} dB`:''}`.trim()}))+(band(pn*O.f)?` Limit ${band(pn*O.f)[2]} dBµV.`:' Not in a limited band.'):r[0].ok?'Room left under the limit, read at the worst harmonic inside a grey band: '+join(LS.map((q,i)=>`${q.l} ${sg(r[i].m)} dB at ${hz(r[i].at)}`.trim())):`At ${hz(O.f)} no harmonic falls inside a limited band below 30 MHz.`)}
  {const v=$('g1'),w=v.clientWidth||320,h=v.clientHeight||280,a=8,b=w-8,W=LS.map(s=>wave(s.v,s.on)),sh=(h-6)/3,sw=Array.from({length:201},(_,j)=>((j/100%1)+duty()/2)%1<duty()?1:0);
   const strip=(L,i,t)=>{const f=L.flatMap(q=>q[0]),hi=Math.max(...f),lo=Math.min(...f),r=hi-lo||1,y0=i*sh+24,yh=sh-32;return`<text class="k" x="${a}" y="${i*sh+15}">${t}</text>`+L.map(([d,c])=>`<path d="M${d.map((q,j)=>(a+j/200*(b-a)).toFixed(1)+' '+(y0+yh-(q-lo)/r*yh).toFixed(1)).join('L')}" fill="none" stroke="${c}" stroke-width="2"/>`).join('')},one=all?'':view=='cm'?blue:view=='dm'?red:'var(--ink)';
   v.innerHTML=none?'':strip([[sw,'var(--ink)']],0,`Switch node: 0 to ${sig(O.vin)} V`)+strip(W.map((q,i)=>[q[0],all?LS[i].c:red]),1,'Ripple at the converter'+(all?'':`: ${eng(pk(W[0][0]),'V')} peak to peak`))+strip(W.map((q,i)=>[q[1],all?LS[i].c:one]),2,'At the meter'+(all?'':`: ${eng(pk(W[0][1]),'V')} peak to peak`))+`<line id="ep-cur" data-a="${a}" data-b="${b-a}" y1="20" y2="${h}" stroke="var(--mut)" stroke-dasharray="3 3"/>`;
   end('g1',none?'No design is shown.':all?'Peak to peak at the meter: '+join(LS.map((s,i)=>`${s.l} ${eng(pk(W[i][1]),'V')}`)):`The ripple at the converter is about ${Math.round(pk(W[0][0])/pk(W[0][1])).toLocaleString('en')} times larger than what reaches the meter.`)}
  {const xs=lg(1e4,3e7,200),F=frame('g5',{ylog:1,x0:1e4,x1:3e7,y0:1e-3,y1:1e4,yt:[[1e-3,'1m'],[1e-2,'10m'],[.1,'0.1'],[1,'1'],[10,'10'],[100,'100'],[1e3,'1k'],[1e4,'10k']],xt:FT.slice(0,4),xl:'Frequency (Hz)',yl:'Ω'}),f=probe.g5||O.f,Z=[['Lf',red,0,zLf],['Cf',red,1,zCf],['Lcm',blue,0,zLcm],['Cy',blue,1,zCy]].filter(z=>on[z[0]]&&(view=='both'||(view=='dm')==(z[1]==red)));
   F.v.innerHTML=F.s+Z.map(z=>line(F,xs,q=>ab(z[3](2*PI*q)),z[1],z[2])).join('')+vl(F,f)+Z.map(z=>dot(F,f,ab(z[3](2*PI*f)),z[1])).join('');end('g5',Z.length?`At ${hz(f)}: `+Z.map(z=>`${z[0]=='Cy'?'both Cy':z[0]} ${eng(ab(z[3](2*PI*f)),'Ω')}`).join(', ')+'.':'All these parts are removed.')}
  {const xs=lg(1e-6,1e-3,60),fn=l=>margin({...V,Lcm:l},{...on,Lcm:1},'cm').m,F=frame('g7',{x0:1e-6,x1:1e-3,y0:-40,y1:60,yt:[[-40,'−40'],[-20,'−20'],[0,'0'],[20,'20'],[40,'40'],[60,'60']],xt:[[1e-6,'1µ'],[1e-5,'10µ'],[1e-4,'100µ'],[1e-3,'1m']],xl:'Choke (H)',yl:'Margin, dB'}),m=fn(V.Lcm);
   F.v.innerHTML=F.s+`<rect x="${F.a}" width="${F.b-F.a}" y="${F.y(0)}" height="${F.g-F.y(0)}" fill="var(--dm)" opacity=".1"/><line x1="${F.a}" x2="${F.b}" y1="${F.y(O.tgt)}" y2="${F.y(O.tgt)}" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="6 4"/><text class="k" x="${F.b-4}" y="${F.y(O.tgt)+16}" text-anchor="end">Target ${O.tgt} dB</text>`+line(F,xs,fn,blue)+dot(F,V.Lcm,m,blue)+(probe.g7?vl(F,probe.g7)+dot(F,probe.g7,fn(probe.g7),'var(--mut)'):'');end('g7',probe.g7?`A ${eng(probe.g7,'H')} choke would give ${sg(fn(probe.g7))} dB of common-mode margin (yours: ${eng(V.Lcm,'H')}, ${sg(m)} dB).`:`A ${eng(V.Lcm,'H')} choke at ${sig(O.vin)} V in gives ${sg(m)} dB of common-mode margin${on.Lcm?'':' if you put it back'}.`)}
}
for(const id of['g3','g4','g5','g6','g2','g7']){const v=$(id),mv=e=>{const F=v._F,r=v.getBoundingClientRect(),q=Math.max(0,Math.min(1,(e.clientX-r.left-F.a)/(F.b-F.a)));probe[id]=F.o.x0*(F.o.x1/F.o.x0)**q;charts()};v.addEventListener('pointermove',mv);v.addEventListener('pointerdown',mv);for(const k of['pointerleave','pointerup','pointercancel'])v.addEventListener(k,()=>{if(probe[id]){probe[id]=null;charts()}})}
// ---------- table, ladder, dB ----------
// arrows on a heading: green the better direction, red the worse one
const UP='<span class="ar" title="Higher is better"><b class="g">▲</b><b class="r">▼</b></span>';
function table(){const c=[['Lf','Lf','H'],['Cf','Cf','F'],['Lcm','Choke','H'],['Cy','Cy','F']];
  $('tab').innerHTML=`<thead><tr><th>Design</th><th>Result</th>${['Margin','Stability gap','Red att.','Blue att.','Lf impedance'].map(h=>`<th>${h} ${UP}</th>`).join('')}${c.map(q=>`<th>${q[1]}</th>`).join('')}</tr></thead><tbody>`+sets.map((s,i)=>{const m=margin(s.v,s.on,'both'),g=stab(s.v,s.on).gap,ok=m.m>=0&&g>=6;return`<tr class="${i==ai?'sel':''}"><th><i class="sw" style="background:${col(i)}"></i>${LET[i]} ${esc(s.name)}</th><td class="${ok?'ok':'dm'}">${m.m<0?'Too noisy':g<6?'Risk':m.m<O.tgt?'Pass, tight':'Pass'}</td><td>${sg(m.m)} dB</td><td>${g.toFixed(0)} dB</td><td>${attD(O.f,s.v,s.on).toFixed(0)} dB</td><td>${attC(O.f,s.v,s.on).toFixed(0)} dB</td><td>${s.on.Lf?eng(ab(zLf(W1(),s.v)),'Ω'):'–'}</td>${c.map(q=>`<td>${s.on[q[0]]?eng(s.v[q[0]],q[2]):'removed'}</td>`).join('')}</tr>`}).join('')+'</tbody>'}
function lad(id,c,rows,lim){let p=null;$(id).innerHTML=rows.map(([n,v])=>{const d=dB(v),q=p==null?null:p-d,st=q==null?'':Math.abs(q)<.3?'no change':`${times(q)} (${q>0?'−':'+'}${Math.abs(q).toFixed(0)} dB)`;p=d;return`<div><div><span>${n}</span><b>${st}</b></div><div class="bar"><i style="width:${Math.max(0,Math.min(100,d/1.3))}%;background:var(--${c})"></i><span class="lim" style="left:${lim/1.3}%"></span></div><small>${eng(v,'V')} = ${d.toFixed(0).replace('-','−')} dBµV</small></div>`}).join('')}
$('dbb').innerHTML=[6,20,40,60].map(d=>`<button data-d="${d}">${d} dB</button>`).join('');
const dbu=()=>{const d=+$('dbs').value,r=10**(d/20);$('dbn').textContent=`${d} dB = ${times(d)}`;$('dbo').textContent=`Noise coming out: ${eng(.013/r,'V')}`+(d>=40?' (too thin to see at true scale)':'');$('dbi').style.width=Math.max(.15,100/r)+'%'};
$('dbs').oninput=dbu;$('hl').addEventListener('toggle',()=>charts());$('dbb').onclick=e=>{const b=e.target.closest('button');if(b){$('dbs').value=b.dataset.d;dbu()}};
// ---------- update ----------
function update(){
  const d=D(),c=K();cur={ii:on.Cin?d.ii:0,id:on.Cd?d.id:0,ic:on.Cf?d.ic:0,ix:on.Cx?d.ix:0,iL:d.iL,cy:on.Cy?c.iy:0,cc:c.ic};
  $('en').querySelectorAll('input').forEach(c=>{c.checked=!!on[c.dataset.k]});
  for(const c of PARTS){const f=$('t-'+c[0]).closest('.fld');f.classList.toggle('off',!on[OWN[c[0]]||c[0]])}
  for(const k in parts){parts[k].classList.toggle('off',!on[k]);parts[k].setAttribute('aria-pressed',!!on[k])}
  {const b=root.querySelector('.nvc');if(!b.children.length){b.innerHTML=['Cx','Lcm','Cy','Lf','Cf','Cd','Cin'].map(k=>`<button type="button" data-k="${k}"></button>`).join('');b.onclick=e=>{const x=e.target.closest('button');if(x)openEd(x.dataset.k)}}for(const x of b.children){const k=x.dataset.k;x.innerHTML=`${k} <b>${eng(V[k],k[0]=='L'?'H':'F')}</b> ✎`;x.classList.toggle('off',!on[k]);x.setAttribute('aria-pressed',edk==k&&!ED.hidden)}}
  for(const k in nv){nv[k].textContent=eng(V[k],k[0]=='L'?'H':'F');nv[k].classList.toggle('off',!on[k])}
  const sd=view!='cm',sc=view!='dm',T=(k,x)=>{if(lab[k])lab[k].textContent=x};
  T('Cx',sd&&on.Cx?eng(d.ix,'A'):'');T('Cf',sd&&on.Cf?eng(d.ic,'A'):'');T('Cd',sd&&on.Cd?eng(d.id,'A'):'');T('Cin',sd&&on.Cin?eng(d.ii,'A'):'');T('Lf',sd&&on.Lf?eng(d.i1,'A'):'');T('Cy',sc&&on.Cy?eng(c.iy,'A'):'');T('Lcm',sc?eng(c.ic,'A'):eng(d.i2,'A'));T('Cs',sc?eng(c.I,'A'):'');if(lab.Lcm)lab.Lcm.style.fill=`var(--${sc?'cm':'dm'})`;
  $('rD').textContent=eng(d.VL,'V');$('rC').textContent=eng(c.VL,'V');const m=margin(V,on,view);$('mh').textContent={both:'Total margin',dm:'Red margin',cm:'Blue margin'}[view];$('rM').textContent=`${sg(m.m)} dB ${m.m>=0?'pass':'fail'}`;$('rM').style.color=`var(--${m.m>=0?'ok':'dm'})`;
  root.classList.toggle('nocmp',!cmp);$('cmp').textContent='Designs A–E: '+(cmp?'on':'off');$('cmp').setAttribute('aria-pressed',cmp);$('cls').value=O.cls;$('clsn').textContent='Class '+O.cls;$('autoto').textContent=cmp?'saves them as design E':'loads them into the values below';
  paint();const pr=(p,f)=>{for(const b of p.querySelectorAll('button'))b.setAttribute('aria-pressed',f(b.dataset))};
  root.querySelectorAll('.vw').forEach(v=>pr(v,q=>q.v==view));pr($('l1'),q=>+q.i==lesson);pr($('l2'),q=>+q.w+100==lesson);pr($('tabs'),q=>+q.i==ai);pr($('show'),q=>sets[q.i].show);pr($('mode'),q=>q.g==gm);
  {const d=root.querySelector('.schd');pr(d,q=>+q.i==ai);d.querySelector('.schn').textContent=ai>=0?sets[ai].name:'lesson circuit'}
  root.querySelectorAll('.gsh').forEach(v=>pr(v,q=>gm=='one'?+q.i==ai:sets[q.i].show));root.querySelectorAll('.gon').forEach(e=>{e.textContent=LET[ai]||'lesson'});root.querySelectorAll('.gmo').forEach(v=>pr(v,q=>q.g==gm));root.querySelectorAll('.gpk').forEach(v=>pr(v,q=>+q.i==ai));root.querySelectorAll('.gvw').forEach(v=>pr(v,q=>q.v==view));
  [...$('show').children].forEach((b,i)=>{b.innerHTML=`<i class="sw" style="background:${col(i)}"></i>${LET[i]} ${esc(sets[i].name)}`});
  {const c=$('copy');[...c.options].forEach((o,i)=>{o.textContent=LET[i]+(i===ai?' (this one)':' · '+sets[i].name);o.disabled=i===ai});if(document.activeElement!==c&&(+c.value===ai||c.dataset.ai!=ai)){c.value=(ai+1+5)%5;c.dataset.ai=ai}}
  if(document.activeElement!==$('name'))$('name').value=ai>=0?sets[ai].name:'Lesson circuit (pick A to E to edit a design)';$('name').disabled=ai<0;
  $('play').textContent=run?'Pause motion':'Play motion';$('play').setAttribute('aria-pressed',run);$('tour').textContent=touring?'Stop lessons':'▶ Play all lessons';
  $('ct').textContent=capt;$('cx').textContent=capf?capf():'';$('lf').textContent=eng(O.f,'Hz');if($('steps')._h!==steps){$('steps')._h=steps;$('steps').innerHTML=steps}
  const lim=(band(O.f)||[0,0,lmw()])[2],h=Math.abs(har(amp(),1)),q=o=>ab(CM(W1(),V,o).VL)*h;
  lad('ladD','dm',[['Red: ripple at the converter',d.V1],['After Lf and Cf',d.V2],['After choke leakage and Cx',d.V3],['On each wire at the meter',d.VL]],lim);
  lad('ladC','cm',[['Blue: with no Cy or choke',q({...on,Cy:0,Lcm:0})],['After Cy',q({...on,Lcm:0})],['After the choke, at the meter',q(on)]],lim);
  table();charts();tick()}
let last=0,vis=true,drawn=0;
function loop(t){const dt=Math.min(.1,(t-last)/1000);last=t;
  if(run&&!document.hidden){ph+=dt*.4;
    if(sweep){sweep.t+=dt/9;const u=sweep.t%2,x=u<1?u:2-u,e=x*x*(3-2*x);(sweep.o?O:V)[sweep.k]=sweep.a*(sweep.b/sweep.a)**e;if(sweep.k=='Lf')V.srf=srf(V.Lf);if(t-drawn>80){drawn=t;update()}}
    if(touring){tourT+=dt;if(tourT>11){tourT=0;if(lesson<LESSONS.length-1)go(lesson+1);else{touring=false;update()}}}
    if(vis)tick()}
  requestAnimationFrame(loop)}
const seen=new Map(),io=new IntersectionObserver(e=>{e.forEach(x=>seen.set(x.target,x.isIntersecting));vis=[...seen.values()].some(Boolean)});io.observe($('sch'));io.observe($('g1'));
let old=null;try{old=localStorage.getItem('emi-play:v2')}catch(e){}
auto();steps='';try{const s=JSON.parse(old);if(s&&s.sets.length==5){O={...O0,...s.O};cmp=s.cmp!==false;sets=s.sets.map(q=>({name:q.name,v:{...BASE,...q.v},on:{...ON,...q.on},show:q.show}));ai=s.ai>=0?s.ai:0}else ai=0}catch(e){ai=0}
setLim(O.cls);build();pick(ai);dbu();let lw=$('sch').clientWidth;const ro=new ResizeObserver(()=>{const n=$('sch').clientWidth;if(n!==lw){lw=n;build();update()}});ro.observe($('sch'));requestAnimationFrame(loop);
})();
