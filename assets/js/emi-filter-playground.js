/*
 * EMI filter playground (_includes/emi-filter-playground.html).
 * An animated explainer: noise currents, lessons, sweeps and five live graphs.
 * A small frequency-domain model of its own. For real design work use the
 * full simulator in assets/js/emi-filter-sim.js.
 */
(() => {
const root = document.querySelector('[data-emi-play]');
if (!root) return;
root.innerHTML = `
<div id="ep-top"><div class="h2" role="heading" aria-level="2">EMI filter playground</div>
<div class="row"><button id="ep-play" aria-pressed="true">Pause motion</button><button id="ep-tour">▶ Play all lessons</button></div></div>
<div id="ep-stage">
<section class="card">
<div id="ep-res"><div><small class="dm">Between the wires</small><strong id="ep-rD"></strong></div><div><small class="cm">Through the case</small><strong id="ep-rC"></strong></div><div><small id="ep-mh"></small><strong id="ep-rM" aria-live="off"></strong></div></div>
<div class="row" role="group" aria-label="Which noise to show" id="ep-view"><button data-v="both">Both</button><button data-v="dm" class="dmb">Differential (red)</button><button data-v="cm" class="cmb">Common mode (blue)</button></div>
<svg id="ep-sch" role="group" aria-label="Animated filter schematic. Tap a part to remove it or put it back."></svg>
<small>Tap a part to remove it or put it back. Bigger, livelier dots mean more noise current (log scale). Grey dots are the normal DC supply current.</small>
<div id="ep-cap" aria-live="polite"><div class="h3" role="heading" aria-level="4" id="ep-ct"></div><p id="ep-cx"></p></div>
</section>
<aside class="card" id="ep-les"><div class="h3" role="heading" aria-level="4">Lessons</div><div class="g" id="ep-l1"></div><div class="h3" role="heading" aria-level="4">Watch a value change</div><div class="g" id="ep-l2"></div></aside>
</div>
<div class="h2" role="heading" aria-level="3">Change the parts</div>
<div class="card"><div id="ep-ctl"></div></div>
<div class="h2" role="heading" aria-level="3">What attenuation means in numbers</div>
<p>Attenuation tells you how many times smaller the noise gets. Decibels are just a short way to write that number.</p>
<div class="two">
<div class="card"><div class="h3" role="heading" aria-level="4">dB translator</div><div id="ep-dbn"></div>
<label for="ep-dbs" class="m">Attenuation</label><input type="range" id="ep-dbs" min="0" max="80" step="1" value="47">
<div class="row" id="ep-dbb"></div>
<div style="margin-top:14px"><small>Noise going in: 13 mV</small><div class="bar"><i style="width:100%;background:var(--dm)"></i></div><small id="ep-dbo"></small><div class="bar"><i id="ep-dbi" style="background:var(--dm)"></i></div></div>
<p class="m" style="margin-top:12px">Every 20 dB divides by 10. Every 6 dB halves it. Adding dB means multiplying the divisions: 20 dB + 6 dB = ÷10 then ÷2 = ÷20.</p></div>
<div class="card"><div class="h3" role="heading" aria-level="4">The noise, step by step at <span id="ep-lf"></span></div><small>Bar length is dBµV. The dashed line is the CISPR 25 Class 5 average limit.</small>
<div class="lad" id="ep-ladD"></div><hr style="border:0;border-top:1px solid var(--line);margin:18px 0"><div class="lad" id="ep-ladC"></div></div>
</div>
<div class="h2" role="heading" aria-level="3">The graphs, live</div>
<p>Every graph follows the sliders and lessons. Drag a finger or mouse across graphs 3 and 4 to read any point.</p>
<div class="gr">
<div class="card"><div class="h3" role="heading" aria-level="4">1. What the noise looks like in time</div><small>Two switching cycles. The moving line matches the animation.</small><svg id="ep-g1" role="img"></svg><p class="rd" id="ep-t1"></p><p class="m">Top: the switch node. Middle: ripple left at U1. Bottom: what reaches the test meter. Read the peak-to-peak numbers, because each strip has its own scale.</p></div>
<div class="card"><div class="h3" role="heading" aria-level="4">2. Spectrum at the meter</div><div class="key"><span class="dm">Differential</span><span class="cm">Common mode</span><span class="d">Limit</span></div><svg id="ep-g2" role="img"></svg><p class="rd" id="ep-t2"></p><p class="m">A square pulse is really a stack of sine waves at 1×, 2×, 3×… the switching frequency. Each stick is one of them. Sticks inside a limit band must stay under its dashed line.</p></div>
<div class="card"><div class="h3" role="heading" aria-level="4">3. Attenuation against frequency</div><div class="key"><span class="dm">Pi filter + X cap</span><span class="cm">Choke + Y caps</span></div><svg id="ep-g3" role="img"></svg><p class="rd" id="ep-t3"></p><p class="m">Higher is better. Below the corner frequency the pi filter does nothing, and at a resonance the noise can even grow (the dips below 0). Above it, attenuation climbs until the parts stop behaving ideally.</p></div>
<div class="card"><div class="h3" role="heading" aria-level="4">4. Impedance of each part</div><div class="key"><span class="dm">L1</span><span class="dm d">C13</span><span class="cm">L4</span><span class="cm d">C1 + C31</span></div><svg id="ep-g4" role="img"></svg><p class="rd" id="ep-t4"></p><p class="m">Impedance is resistance to AC. Inductors rise with frequency, so they block. Capacitors fall, so they short noise away. The gap between a solid and a dashed line is what makes the filter work. Capacitor lines turn upward when their own tiny lead inductance takes over.</p></div>
<div class="card"><div class="h3" role="heading" aria-level="4">5. How big must L4 be?</div><svg id="ep-g5" role="img"></svg><p class="rd" id="ep-t5"></p><p class="m">Margin is limit minus noise. Above 0 passes; above 6 dB leaves room for tolerances. Each time L4 doubles you gain at most 6 dB, so a very large choke brings less and less for its size.</p></div>
<div class="card"><div class="h3" role="heading" aria-level="4">What this model includes</div><p>Start values: 1 µH L1, 10 µF C13, 9.4 µF C10 + C11, 2.2 µF C2, 220 nF C1 and C31. Ceramics are reduced to 56 % (C1 to 78 %) for DC bias at 32 V.</p><p>Assumed: 10 pF from the switch node to the case, 10 ns edges, 1 nH in each capacitor, L4 coupling of 0.99.</p><p>The spectrum stops at 30 MHz. Above that, board layout decides the result, so this page can't predict it. Use it to learn, then confirm with an EMC pre-scan.</p></div>
</div>
`;
const $=i=>document.getElementById('ep-'+i),PI=Math.PI,NS='http://www.w3.org/2000/svg';
// complex helpers
const C=(r,i=0)=>[r,i],add=(a,b)=>[a[0]+b[0],a[1]+b[1]],mul=(a,b)=>[a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]],inv=a=>{const d=a[0]*a[0]+a[1]*a[1];return[a[0]/d,-a[1]/d]},div=(a,b)=>mul(a,inv(b)),par=(a,b)=>inv(add(inv(a),inv(b))),ab=a=>Math.hypot(a[0],a[1]);
const BASE={vin:9,io:1,f:1e6,L1:1e-6,C13:10e-6,Cb:9.4e-6,C2:2.2e-6,L4:10e-6,Cy:220e-9,Cp:10e-12},ALL={L1:1,C13:1,Cb:1,C2:1,L4:1,Cy:1};
let S={...BASE},on={...ALL},view='both',run=!matchMedia('(prefers-reduced-motion:reduce)').matches,ph=0.05,lesson=-1,sweep=null,touring=false,tourT=0;
const lisn=w=>par(C(50),C(0,w*5e-6));
const cap=(c,w,esl=1e-9,esr=.005)=>C(esr,w*esl-1/(w*c)),OPEN=C(1e9),SHORT=C(1e-6);
const ind=(l,w,cw=2.5e-12)=>par(add(C(0,w*l),C(.05)),C(0,-1/(w*cw)));
const zL4=(w,s=S)=>ind(s.L4*.995,w,6e-13);
const vb=()=>S.vin-.5-.3*9/S.vin,duty=()=>Math.min(.9,3.327/vb());
const sinc=x=>x?Math.sin(PI*x)/(PI*x):1;
// source harmonic n (rms, signed) for amplitude A
const har=(A,n,f=S.f)=>Math.SQRT2*A/(n*PI)*Math.sin(n*PI*duty())*sinc(n*f*1e-8);
function DM(w,o=on){ // per 1 A of ripple current at U1
  const z2=mul(lisn(w),C(2)),zx=o.C2?cap(S.C2*.56,w):OPEN,zk=o.L4?ind(2*.01*S.L4,w,6e-13):SHORT,za=o.C13?cap(S.C13*.56,w):OPEN,zl=o.L1?ind(S.L1,w):SHORT,zb=o.Cb?cap(S.Cb*.56,w,5e-10):OPEN;
  const n3=par(zx,z2),b3=add(zk,n3),n2=par(za,b3),b2=add(zl,n2),V1=par(zb,b2),i1=div(V1,b2),V2=mul(i1,n2),i2=div(V2,b3),V3=mul(i2,n3);
  return{V1,V2,V3,VL:mul(V3,C(.5)),ib:div(V1,zb),i1,i2,ix:div(V3,zx),iL:div(V3,z2)}}
function CM(w,o=on,s=S){ // per 1 V at LX
  const zp=mul(lisn(w),C(.5)),zc=o.L4?zL4(w,s):SHORT,zy=o.Cy?cap(s.Cy*1.78,w,7.5e-10,.02):OPEN,b=add(zc,zp),n=par(zy,b),I=inv(add(C(0,-1/(w*s.Cp)),n)),V=mul(I,n);
  return{I,V,iy:div(V,zy),ic:div(V,b),VL:mul(div(V,b),zp)}}
const dB=v=>20*Math.log10(Math.max(v,1e-12)*1e6);
const LIM=[[.53e6,1.8e6,34],[5.9e6,6.2e6,33],[26e6,28e6,24]],LIMF=f=>(LIM.find(l=>f>=l[0]&&f<=l[1])||[0,0,34])[2];
const sig=v=>{const a=Math.abs(v);return a>=100?v.toFixed(0):a>=10?(+v.toFixed(1)).toString():(+v.toFixed(2)).toString()};
const eng=(v,u)=>{if(!v)return'0 '+u;const p=[[1e6,'M'],[1e3,'k'],[1,''],[1e-3,'m'],[1e-6,'µ'],[1e-9,'n'],[1e-12,'p']];const q=p.find(p=>Math.abs(v)>=p[0]*.9995)||p[6];return sig(v/q[0])+' '+q[1]+u};
const times=d=>{const r=10**(d/20);return r<1?'×'+(1/r).toFixed(1):'÷'+(r>=1000?Math.round(r/10)*10:r>=20?Math.round(r):r.toFixed(1)).toLocaleString('en')};

// ---------- sliders ----------
const ctl=[['f','Switching frequency','Hz',2e5,5e6,1],['vin','Input voltage','V',9,32,0],['io','Output current','A',.1,1.5,0],['L1','L1 pi inductor','H',1e-7,1e-5,1],['C13','C13 pi capacitor','F',1e-6,4.7e-5,1],['Cb','C10 + C11 at U1','F',1e-6,4.7e-5,1],['C2','C2 (X capacitor)','F',1e-7,1e-5,1],['L4','L4 common-mode choke','H',1e-6,1e-4,1],['Cy','C1, C31 (Y capacitors), each','F',1e-9,1e-6,1],['Cp','Stray switch-node to case','F',1e-12,1e-10,1]];
$('ctl').innerHTML=ctl.map(c=>`<div><label for="ep-s-${c[0]}"><span>${c[1]}</span><output id="ep-o-${c[0]}"></output></label><input type="range" id="ep-s-${c[0]}" min="0" max="1000"></div>`).join('');
const toV=(c,x)=>c[5]?c[3]*(c[4]/c[3])**(x/1000):c[3]+(c[4]-c[3])*x/1000,toX=(c,v)=>1000*(c[5]?Math.log(v/c[3])/Math.log(c[4]/c[3]):(v-c[3])/(c[4]-c[3]));
ctl.forEach(c=>$('s-'+c[0]).addEventListener('input',e=>{stopAuto();S[c[0]]=+toV(c,+e.target.value).toPrecision(2);update()}));

// ---------- lessons ----------
const off=(...k)=>Object.fromEntries(Object.keys(ALL).map(q=>[q,k.includes(q)?0:1])),only=(...k)=>Object.fromEntries(Object.keys(ALL).map(q=>[q,k.includes(q)?1:0]));
const D=()=>{const w=2*PI*S.f,h=Math.abs(har(S.io,1)),d=DM(w);return Object.fromEntries(Object.entries(d).map(([k,v])=>[k,ab(v)*h]))},K=()=>{const w=2*PI*S.f,h=Math.abs(har(vb()+.3*9/S.vin,1)),d=CM(w);return Object.fromEntries(Object.entries(d).map(([k,v])=>[k,ab(v)*h]))};
const LS=[
['Noise is born','dm',{},only(),()=>`Inside U1 a switch opens and closes ${sig(S.f/1e6)} million times a second. Each time it closes it grabs ${S.io} A, then lets go. With no filter, that pulsing current is pulled straight through your supply cable, and this ideal model puts ${eng(D().VL,'V')} at the meter.`],
['C10, C11: local tank','dm',{},only('Cb'),()=>`These capacitors sit right at U1 and hand over each gulp of current themselves: ${eng(D().ib,'A')} circles in the short loop on the right. Only ${eng(D().VL,'V')} per line still reaches the meter.`],
['L1 + C13: pi filter','dm',{},only('Cb','L1','C13'),()=>`L1 is ${eng(2*PI*S.f*S.L1,'Ω')} at this frequency and C13 is only ${eng(ab(cap(S.C13*.56,2*PI*S.f)),'Ω')}. The noise is blocked by L1, and what gets through takes the easy path down C13. ${eng(D().V1,'V')} becomes ${eng(D().V2,'V')}.`],
['C2: the X capacitor','dm',{},{...ALL},()=>`An X capacitor connects wire to wire. It shorts red noise between V+ and V−. Working with L4’s small leakage inductance, it cuts ${eng(D().V2,'V')} to ${eng(D().V3,'V')}.`],
['Noise leaks to the case','cm',{vin:32},off('Cy','L4'),()=>`The switch node jumps between 0 and ${S.vin} V. Through just ${eng(S.Cp,'F')} of stray capacitance it pushes ${eng(K().I,'A')} into the metal case. This blue current leaves on both wires together, so L1 and C2 can’t catch it.`],
['C1, C31: Y capacitors','cm',{vin:32},off('L4'),()=>`Y capacitors connect each wire to the case. They give the blue current a ${eng(ab(cap(S.Cy*1.78,2*PI*S.f,7.5e-10)),'Ω')} shortcut home, so only ${eng(K().ic,'A')} still goes round through the cable. They need a short, wide connection to a metal case.`],
['L4: common-mode choke','cm',{vin:32},{...ALL},()=>`Blue current flows the same way in both windings, so their magnetic fields add up and L4 acts as ${eng(ab(zL4(2*PI*S.f)),'Ω')}. Supply current flows in opposite ways, the fields cancel, and it passes freely.`],
['Small 1.8 µH choke','both',{vin:32,L4:1.8e-6},{...ALL},()=>`With a small 1.8 µH part, L4 is only ${eng(ab(zL4(2*PI*S.f)),'Ω')}. Red noise is well controlled, but blue noise is ${eng(K().VL,'V')}, just over the limit of 50 µV (34 dBµV).`],
['Everything at 10 µH','both',{vin:32},{...ALL},()=>`Changing only L4 to 10 µH brings blue noise down to ${eng(K().VL,'V')}, below the 50 µV limit. Both noise types now pass at the switching frequency.`]];
const SW=[
['Sweep frequency','f',2e5,5e6,'both',()=>`At ${eng(S.f,'Hz')}, L1 is ${eng(2*PI*S.f*S.L1,'Ω')} and C13 is ${eng(ab(cap(S.C13*.56,2*PI*S.f)),'Ω')}. Watch the dots slide along graphs 3 and 4: the same parts filter better as frequency rises.`],
['Sweep L4','L4',1e-6,4.7e-5,'cm',()=>`L4 = ${eng(S.L4,'H')} gives ${eng(ab(zL4(2*PI*S.f)),'Ω')}. Watch the blue cable current shrink, and the dot climb in graph 5.`],
['Sweep L1','L1',1e-7,1e-5,'dm',()=>`L1 = ${eng(S.L1,'H')}. The corner frequency is ${eng(1/(2*PI*Math.sqrt(S.L1*S.C13*.56)),'Hz')}. A bigger L1 moves the red curve in graph 3 to the left, so there is more attenuation at 1 MHz.`],
['Sweep input voltage','vin',9,32,'both',()=>`At ${S.vin.toFixed(0)} V the switch is on ${(duty()*100).toFixed(0)} % of the time. Red noise is worst at low voltage, blue noise at high voltage. That is why both ends must be checked.`]];
$('l1').innerHTML=LS.map((l,i)=>`<button data-i="${i}">▶ ${l[0]}</button>`).join('');$('l2').innerHTML=SW.map((l,i)=>`<button data-w="${i}">▶ ${l[0]}</button>`).join('');
let capf=null,capt='';
function go(i){sweep=null;lesson=i;const l=LS[i];S={...BASE,...l[2]};on={...l[3]};view=l[1];capt=l[0];capf=l[4];if(!matchMedia('(prefers-reduced-motion:reduce)').matches)run=true;update()}
function goS(i){touring=false;lesson=100+i;const s=SW[i];S={...BASE,vin:s[1]=='L4'?32:9};on={...ALL};view=s[4];capt=s[0];capf=s[5];sweep={k:s[1],a:s[2],b:s[3],t:0,log:s[1]!='vin'};run=true;update()}
function stopAuto(){sweep=null;touring=false;if(lesson>=0){lesson=-1;capt='Your own settings';capf=()=>`Red noise at the meter: ${eng(D().VL,'V')}. Blue noise: ${eng(K().VL,'V')}. The limit at 1 MHz is 50 µV.`}}
$('l1').onclick=e=>{const b=e.target.closest('button');if(b){touring=false;go(+b.dataset.i)}};$('l2').onclick=e=>{const b=e.target.closest('button');if(b)goS(+b.dataset.w)};
$('view').onclick=e=>{const b=e.target.closest('button');if(b){view=b.dataset.v;update()}};
$('play').onclick=()=>{run=!run;if(!run)touring=false;update()};
$('tour').onclick=()=>{touring=!touring;if(touring){tourT=0;go(0)}update()};

// ---------- schematic ----------
let port=false,dots=[],lab={},parts={},cur=null,wpath={};
const P=(s,t)=>port?[t*1.12+10,(1000-s)*.86+8]:[s,t];
const pts=a=>'M'+a.map(p=>P(...p).map(v=>v.toFixed(1)).join(' ')).join('L');
const coil=(s0,t,dir)=>{const a=[];for(let i=0;i<4;i++)for(let k=0;k<=8;k++){const q=PI*k/8;a.push([s0+i*16+8-8*Math.cos(q),t-dir*9*Math.sin(q)])}return a};
const capS=(s,t)=>[[[s-13,t-4],[s+13,t-4]],[[s-13,t+4],[s+13,t+4]]];
const RT=110,RB=250,WT=30,WB=330;
function el(n,a,p,tx){const e=document.createElementNS(NS,n);for(const k in a)e.setAttribute(k,a[k]);if(tx!=null)e.textContent=tx;p.append(e);return e}
function txt(p,s,t,str,dl,dp,cls='',col){const[x,y]=P(s,t),d=port?dp:dl;return el('text',{x:x+d[0],y:y+d[1],'text-anchor':d[2]||'start',class:cls,style:col?`fill:var(--${col})`:''},p,str)}
function build(){
  const v=$('sch');port=v.parentNode.clientWidth<760;v.innerHTML='';v.setAttribute('viewBox',port?'0 0 424 876':'0 0 1000 362');v.classList.toggle('p',port);lab={};parts={};
  const st={fill:'none',stroke:'var(--ink)','stroke-width':2,'stroke-linejoin':'round'};
  const wall=el('path',{d:pts([[70,WT],[978,WT],[978,WB],[70,WB]]),fill:'none',stroke:'var(--line)','stroke-width':9,'stroke-linejoin':'round'},v);
  const W=el('g',st,v),L=(...a)=>a.forEach(q=>el('path',{d:pts(q)},W));
  L([[34,RT],[290,RT]],[[354,RT],[590,RT]],[[654,RT],[810,RT]],[[34,RB],[290,RB]],[[354,RB],[810,RB]],[[34,RT],[34,170]],[[34,190],[34,RB]],[[22,170],[46,170]],[[27,190],[41,190]]);
  // LISN
  for(const[r,w]of[[RT,WT],[RB,WB]]){const d=Math.sign(w-r);L([[110,r],[110,r+d*18]],[[110,r+d*62],[110,w]]);const a=P(98,r+d*18),b=P(122,r+d*62);el('rect',{x:Math.min(a[0],b[0]),y:Math.min(a[1],b[1]),width:Math.abs(a[0]-b[0]),height:Math.abs(a[1]-b[1]),fill:'var(--card)'},W)}
  txt(v,110,70,port?'Meter':'Meter 50 Ω',[18,5],[0,-20,'middle']);txt(v,110,290,port?'Meter':'Meter 50 Ω',[18,5],[0,-20,'middle']);
  txt(v,34,180,'Supply',[16,5],[0,-16,'middle']);txt(v,540,WT,'Metal case',[0,24,'middle'],port?[-2,0]:[0,0]).setAttribute('visibility',port?'hidden':'visible');
  if(port)txt(v,978,WT,'Case',[0,0],[14,24]);
  const part=(k,name,draw)=>{const g=el('g',{role:'button',tabindex:0,'aria-label':name},v);const h=el('g',st,g);draw((...a)=>a.forEach(q=>el('path',{d:pts(q)},h)),g);parts[k]=g;const f=()=>{stopAuto();on[k]=on[k]?0:1;if(lesson<0&&!capf)capt='';update()};g.onclick=f;g.onkeydown=e=>{if(e.key==' '||e.key=='Enter'){e.preventDefault();f()}}};
  const hit=(g,s0,t0,s1,t1)=>{const a=P(s0,t0),b=P(s1,t1);el('rect',{x:Math.min(a[0],b[0]),y:Math.min(a[1],b[1]),width:Math.abs(a[0]-b[0]),height:Math.abs(a[1]-b[1]),fill:'transparent',stroke:'none'},g)};
  const shunt=(k,s,n,c)=>part(k,n+' capacitor',(q,g)=>{hit(g,s-24,RT+8,s+56,RB-8);q([[s,RT],[s,176]],[[s,184],[s,RB]],...capS(s,180));txt(g,s,180,n,[18,-6],[-13,-12,'end']);lab[k]=txt(g,s,180,'',[18,18],[13,-12],'v',c)});
  shunt('C2',190,'C2','dm');shunt('C13',520,'C13','dm');shunt('Cb',712,'C10, C11','dm');
  part('Cy','C1 and C31, Y capacitors',(q,g)=>{hit(g,400,WT+8,470,RT-6);hit(g,400,RB+6,470,WB-8);q([[424,RT],[424,74]],[[424,66],[424,WT]],...capS(424,70),[[424,RB],[424,286]],[[424,294],[424,WB]],...capS(424,290));txt(g,424,70,'C1',[18,5],[0,-18,'middle']);txt(g,424,290,'C31',[18,5],[0,-18,'middle']);lab.Cy=txt(g,424,180,'',[0,5,'middle'],[0,5,'middle'],'v','cm')});
  part('L4','L4 common-mode choke',(q,g)=>{hit(g,284,RT-16,360,RB+16);q(coil(290,RT,1),coil(290,RB,-1),[[294,126],[350,126]],[[294,234],[350,234]]);txt(g,322,180,'L4',[0,-4,'middle'],[0,-4,'middle']);lab.L4=txt(g,322,180,'',[0,16,'middle'],[0,17,'middle'],'v')});
  part('L1','L1 inductor',(q,g)=>{hit(g,584,RT-34,660,RT+34);q(coil(590,RT,1));txt(g,622,RT,'L1',[0,24,'middle'],[18,-3]);lab.L1=txt(g,622,RT,'',[0,42,'middle'],[18,17],'v','dm')});
  const a=P(810,86),b=P(912,274);el('rect',{x:Math.min(a[0],b[0]),y:Math.min(a[1],b[1]),width:Math.abs(a[0]-b[0]),height:Math.abs(a[1]-b[1]),rx:6,fill:'var(--ink)'},v);
  const bt=(t,s,d)=>{const e=txt(v,872,180,t,[0,d,'middle'],[0,d,'middle'],'v');e.style.fill='var(--bg)';return e};bt('U1 buck',0,-12);lab.sw=bt('',0,12);
  L([[912,180],[938,180]],[[946,180],[978,180]],[[938,167],[938,193]],[[946,167],[946,193]]);lab.Cp=txt(v,942,180,'',[0,-26,'middle'],[-20,5,'end'],'v','cm');txt(v,942,180,'stray',[0,-42,'middle'],[20,5]);if(!port){lab.Cp.setAttribute('x',938)}
  // flow paths
  const F=(id,kind,a)=>{const e=el('path',{d:pts(a)+(id=='DC'?'':'Z'),fill:'none',stroke:'none'},v);wpath[id]={e,kind,len:e.getTotalLength()}};wpath={};
  F('DC','dc',[[34,180],[34,RT],[822,RT],[822,RB],[34,RB],[34,190]]);
  F('ib','dm',[[822,RT],[712,RT],[712,RB],[822,RB]]);F('i1','dm',[[822,RT],[520,RT],[520,RB],[822,RB]]);F('ix','dm',[[822,RT],[190,RT],[190,RB],[822,RB]]);F('iL','dm',[[822,RT],[110,RT],[110,WT],[70,WT],[70,WB],[110,WB],[110,RB],[822,RB]]);
  for(const[r,w,n]of[[RT,WT,'a'],[RB,WB,'b']]){F('iy'+n,'cm',[[905,180],[978,180],[978,w],[424,w],[424,r],[905,r]]);F('ic'+n,'cm',[[905,180],[978,180],[978,w],[110,w],[110,r],[905,r]])}
  dots=[];const G=el('g',{'pointer-events':'none'},v);for(const id in wpath){const p=wpath[id],n=id=='DC'?14:Math.max(6,Math.round(p.len/(port?70:80)));for(let i=0;i<n;i++)dots.push({p,id,u:i/n,c:el('circle',{r:4,fill:`var(--${p.kind})`},G)})}
}
const lvl=i=>Math.max(0,Math.min(1,(20*Math.log10(Math.max(i,1e-9)*1e6)+6)/120));
function tick(){
  const s=Math.sin(2*PI*ph);
  for(const d of dots){const L=d.p.len;let l,x;if(d.id=='DC'){l=.35;x=(d.u+ph*.12)%1}else{l=cur?lvl(cur[d.id.replace(/[ab]$/,m=>d.p.kind=='cm'?'':m)]):0;x=(d.u+(s*(12+62*l))/L+2)%1}
    const show=d.id=='DC'||view=='both'||view==d.p.kind;if(!show||l<.03){d.c.style.display='none';continue}d.c.style.display='';const p=d.p.e.getPointAtLength(x*L);d.c.setAttribute('cx',p.x);d.c.setAttribute('cy',p.y);d.c.setAttribute('r',(d.id=='DC'?2.6:1.6+6*l)*(port?1.1:1));d.c.setAttribute('opacity',d.id=='DC'?.7:.35+.65*l)}
  const isOn=((ph%1)+duty()/2)%1<duty();if(lab.sw)lab.sw.textContent=isOn?'switch ON':'switch OFF';
  const c=$('cur');if(c){const x=+c.dataset.a+(ph%2)/2*(+c.dataset.b);c.setAttribute('x1',x);c.setAttribute('x2',x)}
}
// ---------- charts ----------
const X=(f0,f1,a,b)=>f=>a+(Math.log(f/f0)/Math.log(f1/f0))*(b-a);
function frame(id,o){const v=$(id),w=v.clientWidth||320,h=v.clientHeight||270,a=o.l||46,b=w-12,t=14,g=h-36;const x=o.log?X(o.x0,o.x1,a,b):q=>a+(q-o.x0)/(o.x1-o.x0)*(b-a),y=o.ylog?q=>g-(Math.log(q/o.y0)/Math.log(o.y1/o.y0))*(g-t):q=>g-(q-o.y0)/(o.y1-o.y0)*(g-t);
  let s=`<clipPath id="c${v.id}"><rect x="${a}" y="${t-4}" width="${b-a}" height="${g-t+4}"/></clipPath>`;
  for(const[q,l]of o.yt)s+=`<line x1="${a}" x2="${b}" y1="${y(q)}" y2="${y(q)}" stroke="var(--line)" stroke-width="${q===0?1.6:.7}"/><text x="${a-6}" y="${y(q)+4}" text-anchor="end">${l}</text>`;
  for(const[q,l]of o.xt)s+=`<line x1="${x(q)}" x2="${x(q)}" y1="${t}" y2="${g}" stroke="var(--line)" stroke-width=".7"/><text x="${Math.min(x(q),b-14)}" y="${g+17}" text-anchor="middle">${l}</text>`;
  s+=`<text x="${b}" y="${h-3}" text-anchor="end">${o.xl}</text><text x="${a+4}" y="${t+9}">${o.yl}</text>`;return{v,w,h,a,b,t,g,x,y,s}}
const line=(F,xs,fn,c,dash)=>`<path clip-path="url(#c${F.v.id})" d="M${xs.map(q=>F.x(q).toFixed(1)+' '+Math.max(-999,Math.min(1999,F.y(fn(q)))).toFixed(1)).join('L')}" fill="none" stroke="var(--${c})" stroke-width="2.5"${dash?' stroke-dasharray="7 5"':''}/>`;
const dot=(F,q,v,c)=>`<circle cx="${F.x(q)}" cy="${F.y(v)}" r="6" fill="var(--${c})" stroke="var(--card)" stroke-width="2"/>`;
const lg=(a,b,n)=>Array.from({length:n+1},(_,i)=>a*(b/a)**(i/n)),FX=[[1e4,'10k'],[1e5,'100k'],[1e6,'1M'],[1e7,'10M']];
const noF={...ALL,L1:0,C13:0,C2:0,L4:0};let probe={g3:null,g4:null};
const attD=f=>{const w=2*PI*f;return 20*Math.log10(ab(DM(w,{...noF,Cb:on.Cb}).VL)/ab(DM(w).VL))},attC=f=>{const w=2*PI*f;return 20*Math.log10(ab(CM(w,{...on,L4:0,Cy:0}).VL)/ab(CM(w).VL))};
const pkpk=a=>Math.max(...a)-Math.min(...a);
function charts(){
  // 1 waveforms
  {const v=$('g1'),w=v.clientWidth||320,h=v.clientHeight||270,a=8,b=w-8,N=220,H=30,k=[];const u1=[],m=[],lx=[],hv=vb();
   for(let n=1;n<=H;n++){const W=2*PI*S.f*n,i=har(S.io,n)*Math.SQRT2,vv=har(S.vin,n)*Math.SQRT2,d=DM(W),c=CM(W),damp=sinc(n/(H+1));k.push([mul(d.V1,C(i*damp)),add(mul(d.VL,C(view=='cm'?0:i*damp)),mul(c.VL,C(view=='dm'?0:vv*damp)))])}
   for(let q=0;q<=N;q++){const T=2*q/N;let x=0,y=0;for(let n=1;n<=H;n++){const c=Math.cos(2*PI*n*T),s=Math.sin(2*PI*n*T),z=k[n-1];x+=z[0][0]*c-z[0][1]*s;y+=z[1][0]*c-z[1][1]*s}u1.push(-x);m.push(y);lx.push(((T%1)+duty()/2)%1<duty()?1:0)}
   const sh=(h-8)/3,strip=(d,i,c,t)=>{const hi=Math.max(...d),lo=Math.min(...d),r=hi-lo||1,y0=i*sh+24,yh=sh-32;return`<text class="k" x="${a}" y="${i*sh+15}">${t}</text><path d="M${d.map((q,j)=>(a+j/N*(b-a)).toFixed(1)+' '+(y0+yh-(q-lo)/r*yh).toFixed(1)).join('L')}" fill="none" stroke="var(--${c})" stroke-width="2"/>`};
   const mc=view=='cm'?'cm':view=='dm'?'dm':'ink';
   v.innerHTML=strip(lx,0,'ink',`Switch node: 0 to ${S.vin.toFixed(0)} V`)+strip(u1,1,'dm',`Ripple at U1: ${eng(pkpk(u1),'V')} peak to peak`)+strip(m,2,mc,`At the meter: ${eng(pkpk(m),'V')} peak to peak`)+`<line id="ep-cur" data-a="${a}" data-b="${b-a}" y1="20" y2="${h}" stroke="var(--mut)" stroke-dasharray="3 3"/>`;
   $('t1').textContent=`The ripple at U1 is about ${Math.round(pkpk(u1)/pkpk(m)).toLocaleString('en')} times larger than what reaches the meter.`;v.setAttribute('aria-label','Waveforms: '+$('t1').textContent)}
  const w=2*PI*S.f,d=D(),c=K();
  // 2 spectrum
  {const F=frame('g2',{log:1,x0:2e5,x1:3e7,y0:-60,y1:120,yt:[[-40,'−40'],[0,'0'],[40,'40'],[80,'80'],[120,'120']],xt:FX.slice(2),xl:'Frequency (Hz)',yl:'dBµV'});let s=F.s;const cmA=vb()+.3*9/S.vin;
   for(const l of LIM)s+=`<rect x="${F.x(l[0])}" width="${Math.max(3,F.x(l[1])-F.x(l[0]))}" y="${F.y(l[2])}" height="${F.g-F.y(l[2])}" fill="var(--ink)" opacity=".07"/><line x1="${F.x(l[0])-2}" x2="${F.x(l[1])+2}" y1="${F.y(l[2])}" y2="${F.y(l[2])}" stroke="var(--ink)" stroke-width="2" stroke-dasharray="5 3"/>`;
   for(let n=1;n*S.f<=3e7&&n<=150;n++){const W=w*n,q=F.x(n*S.f),st=(v,o,col)=>{const y=Math.max(-60,Math.min(120,dB(v)));if(y>-60)s+=`<line x1="${q+o}" x2="${q+o}" y1="${F.g}" y2="${F.y(y)}" stroke="var(--${col})" stroke-width="${n<12?3:1.6}"/>`};if(view!='cm')st(ab(DM(W).VL)*Math.abs(har(S.io,n)),n<12?-2:0,'dm');if(view!='dm')st(ab(CM(W).VL)*Math.abs(har(cmA,n)),n<12?2:0,'cm')}
   F.v.innerHTML=s;const L=LIMF(S.f),inb=LIM.some(l=>S.f>=l[0]&&S.f<=l[1]);$('t2').textContent=`First stick at ${eng(S.f,'Hz')}: red ${dB(d.VL).toFixed(0)} dBµV, blue ${dB(c.VL).toFixed(0)} dBµV.`+(inb?` The limit is ${L}.`:' No limit band at this frequency.');F.v.setAttribute('aria-label','Spectrum. '+$('t2').textContent)}
  // 3 attenuation
  {const xs=lg(1e4,3e7,240),F=frame('g3',{log:1,x0:1e4,x1:3e7,y0:-40,y1:140,yt:[[-40,'−40'],[0,'0'],[40,'40'],[80,'80'],[120,'120']],xt:FX,xl:'Frequency (Hz)',yl:'dB'}),f=probe.g3||S.f;let s=F.s;if(view!='cm')s+=line(F,xs,attD,'dm');if(view!='dm')s+=line(F,xs,attC,'cm');s+=`<line x1="${F.x(f)}" x2="${F.x(f)}" y1="${F.t}" y2="${F.g}" stroke="var(--mut)" stroke-dasharray="3 3"/>`;if(view!='cm')s+=dot(F,f,attD(f),'dm');if(view!='dm')s+=dot(F,f,attC(f),'cm');F.v.innerHTML=s;F.v._F=F;
   $('t3').textContent=`At ${eng(f,'Hz')}: `+[view!='cm'?`red ${attD(f).toFixed(0)} dB (${times(attD(f))})`:'',view!='dm'?`blue ${attC(f).toFixed(0)} dB (${times(attC(f))})`:''].filter(Boolean).join(', ')+'.';F.v.setAttribute('aria-label','Attenuation. '+$('t3').textContent)}
  // 4 impedance
  {const xs=lg(1e4,3e7,240),F=frame('g4',{log:1,ylog:1,x0:1e4,x1:3e7,y0:1e-3,y1:1e4,yt:[[1e-3,'1m'],[1e-2,'10m'],[.1,'0.1'],[1,'1'],[10,'10'],[100,'100'],[1e3,'1k'],[1e4,'10k']],xt:FX,xl:'Frequency (Hz)',yl:'Ω'}),f=probe.g4||S.f,Z=[['L1','L1','dm',0,q=>ab(ind(S.L1,2*PI*q))],['C13','C13','dm',1,q=>ab(cap(S.C13*.56,2*PI*q))],['L4','L4','cm',0,q=>ab(zL4(2*PI*q))],['Cy','C1 + C31','cm',1,q=>ab(cap(S.Cy*1.78,2*PI*q,7.5e-10,.02))]].filter(z=>on[z[0]]&&(view=='both'||view==z[2]));
   F.v.innerHTML=F.s+Z.map(z=>line(F,xs,z[4],z[2],z[3])).join('')+`<line x1="${F.x(f)}" x2="${F.x(f)}" y1="${F.t}" y2="${F.g}" stroke="var(--mut)" stroke-dasharray="3 3"/>`+Z.map(z=>dot(F,f,z[4](f),z[2])).join('');F.v._F=F;$('t4').textContent=Z.length?`At ${eng(f,'Hz')}: `+Z.map(z=>`${z[1]} ${eng(z[4](f),'Ω')}`).join(', ')+'.':'All these parts are removed.';F.v.setAttribute('aria-label','Impedance. '+$('t4').textContent)}
  // 5 margin vs L4
  {const xs=lg(1e-6,1e-4,120),lim=LIMF(S.f),amp=Math.abs(har(vb()+.3*9/S.vin,1)),fn=l=>lim-dB(ab(CM(w,{...on,L4:1},{...S,L4:l}).VL)*amp),F=frame('g5',{log:1,x0:1e-6,x1:1e-4,y0:-40,y1:50,yt:[[-40,'−40'],[-20,'−20'],[0,'0'],[20,'20'],[40,'40']],xt:[[1e-6,'1µ'],[3e-6,'3µ'],[1e-5,'10µ'],[3e-5,'30µ'],[1e-4,'100µ']],xl:'L4 (H)',yl:'Margin, dB'});
   const m=fn(S.L4);F.v.innerHTML=F.s+`<rect x="${F.a}" width="${F.b-F.a}" y="${F.y(0)}" height="${F.g-F.y(0)}" fill="var(--dm)" opacity=".1"/><line x1="${F.a}" x2="${F.b}" y1="${F.y(6)}" y2="${F.y(6)}" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="6 4"/><text class="k" x="${F.b-4}" y="${F.y(6)-6}" text-anchor="end">6 dB target</text>`+line(F,xs,fn,'cm')+dot(F,S.L4,m,'cm');$('t5').textContent=`L4 = ${eng(S.L4,'H')} at ${S.vin.toFixed(0)} V in gives ${m.toFixed(1).replace('-','−')} dB for common-mode noise`+(on.L4?'.':' if you put L4 back.');F.v.setAttribute('aria-label','Margin against L4. '+$('t5').textContent)}
}
for(const id of['g3','g4']){const v=$(id),mv=e=>{const F=v._F,r=v.getBoundingClientRect(),q=Math.max(0,Math.min(1,(e.clientX-r.left-F.a)/(F.b-F.a)));probe[id]=1e4*(3e3)**q;charts()};v.addEventListener('pointermove',mv);v.addEventListener('pointerdown',mv);for(const k of['pointerleave','pointerup','pointercancel'])v.addEventListener(k,()=>{probe[id]=null;charts()})}
// ---------- ladder and dB ----------
function lad(id,col,rows,lim){let prev=null;$(id).innerHTML=rows.map(([n,v])=>{const d=dB(v),st=prev==null?'':(()=>{const q=prev-d;return Math.abs(q)<.3?'no change':`${times(q)} (${q>0?'−':'+'}${Math.abs(q).toFixed(0)} dB)`})();prev=d;return`<div><div><span>${n}</span><b>${st}</b></div><div class="bar"><i style="width:${Math.max(0,Math.min(100,d/1.3))}%;background:var(--${col})"></i><span class="lim" style="left:${lim/1.3}%"></span></div><small>${eng(v,'V')} = ${d.toFixed(0).replace('-','−')} dBµV</small></div>`}).join('')}
$('dbb').innerHTML=[6,20,40,47,60].map(d=>`<button data-d="${d}">${d} dB</button>`).join('');
const dbu=()=>{const d=+$('dbs').value,r=10**(d/20);$('dbn').textContent=`${d} dB = ${times(d)}`;$('dbo').textContent=`Noise coming out: ${eng(.013/r,'V')}`+(d>=40?' (too thin to see at true scale)':'');$('dbi').style.width=Math.max(.15,100/r)+'%'};
$('dbs').oninput=dbu;$('dbb').onclick=e=>{const b=e.target.closest('button');if(b){$('dbs').value=b.dataset.d;dbu()}};
// ---------- update ----------
function update(){
  const d=D(),c=K(),lim=LIMF(S.f),w=2*PI*S.f;cur={ib:d.ib,i1:d.i1,ix:d.ix,iL:d.iL,iy:c.iy,ic:c.ic};
  if(!on.Cb)cur.ib=0;if(!on.C2)cur.ix=0;if(!on.Cy)cur.iy=0;if(!on.C13)cur.i1=0;
  for(const k in parts){parts[k].classList.toggle('off',!on[k]);parts[k].setAttribute('aria-pressed',!!on[k])}
  const sd=view!='cm',sc=view!='dm',T=(k,v)=>{if(lab[k])lab[k].textContent=v};
  T('C2',sd&&on.C2?eng(d.ix,'A'):'');T('C13',sd&&on.C13?eng(ab(div(DM(w).V2,cap(S.C13*.56,w)))*Math.abs(har(S.io,1)),'A'):'');T('Cb',sd&&on.Cb?eng(d.ib,'A'):'');T('L1',sd&&on.L1?eng(d.i1,'A'):'');T('Cy',sc&&on.Cy?eng(c.iy,'A'):'');T('L4',sc?eng(c.ic,'A'):eng(d.i2,'A'));T('Cp',sc?eng(c.I,'A'):'');if(lab.L4)lab.L4.style.fill=`var(--${sc?'cm':'dm'})`;
  $('rD').textContent=eng(d.VL,'V');$('rC').textContent=eng(c.VL,'V');const m=lim-dB(view=='dm'?d.VL:view=='cm'?c.VL:Math.max(d.VL,c.VL));$('mh').textContent=view=='both'?'Worst margin, 1st harmonic':(view=='dm'?'Red':'Blue')+' margin, 1st harmonic';$('rM').textContent=(m>0?'+':'−')+Math.abs(m).toFixed(1)+' dB '+(m>0?'pass':'fail');$('rM').style.color=`var(--${m>0?'ok':'dm'})`;
  for(const q of ctl){$('s-'+q[0]).value=toX(q,S[q[0]]);$('o-'+q[0]).textContent=q[0]=='vin'?S.vin.toFixed(0)+' V':eng(S[q[0]],q[2])}
  for(const b of $('view').children)b.setAttribute('aria-pressed',b.dataset.v==view);for(const b of $('l1').children)b.setAttribute('aria-pressed',+b.dataset.i==lesson);for(const b of $('l2').children)b.setAttribute('aria-pressed',+b.dataset.w+100==lesson);
  $('play').textContent=run?'Pause motion':'Play motion';$('play').setAttribute('aria-pressed',run);$('tour').textContent=touring?'Stop lessons':'▶ Play all lessons';
  $('ct').textContent=capt;$('cx').textContent=capf?capf():'';$('lf').textContent=eng(S.f,'Hz');
  lad('ladD','dm',[['Red: ripple at U1',d.V1],['After L1 and C13',d.V2],['After L4 leakage and C2',d.V3],['On each wire at the meter',d.VL]],lim);
  const h=Math.abs(har(vb()+.3*9/S.vin,1)),q=o=>ab(CM(w,o).VL)*h;
  lad('ladC','cm',[['Blue: with no Y caps or choke',q({...on,Cy:0,L4:0})],['After C1 and C31',q({...on,L4:0})],['After L4, at the meter',q(on)]],lim);
  charts();tick()}
let last=0,vis=true;
function loop(t){const dt=Math.min(.1,(t-last)/1000);last=t;
  if(run&&!document.hidden){ph+=dt*.4;
    if(sweep){sweep.t+=dt/9;const u=sweep.t%2,x=u<1?u:2-u,e=x*x*(3-2*x);S[sweep.k]=sweep.log?sweep.a*(sweep.b/sweep.a)**e:sweep.a+(sweep.b-sweep.a)*e;if(!loop.s||t-loop.s>60){loop.s=t;update()}}
    if(touring){tourT+=dt;if(tourT>11){tourT=0;if(lesson<LS.length-1)go(lesson+1);else{touring=false;update()}}}
    if(vis)tick()}
  requestAnimationFrame(loop)}
const io=new IntersectionObserver(e=>{vis=e.some(x=>x.isIntersecting)});io.observe($('sch'));io.observe($('g1'));
let lw=0;const ro=new ResizeObserver(()=>{const n=$('sch').clientWidth;if(n!==lw){lw=n;build();update()}});
const boot=s=>{if(s&&s.S){S={...BASE,...s.S};on={...ALL,...s.on};view=s.view;const l=s.lesson;if(l>=0&&l<100){capt=LS[l][0];capf=LS[l][4];lesson=l}else{lesson=0;stopAuto()}build();update()}else{build();go(8)}lw=$('sch').clientWidth;ro.observe($('sch'));dbu();requestAnimationFrame(loop)};
boot();
})();
