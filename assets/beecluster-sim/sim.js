// BeeCluster browser simulation. No libraries. Layout is 800x480, same as the planned display.
{
const $=i=>document.getElementById(i), clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), G=9.81;
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const ic=(d,s=28,w=2)=>`<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" stroke-width="${w}" aria-hidden="true">${d}</svg>`;
const I={
 ride:'<path d="M4 18a9 9 0 1 1 16 0"/><path d="m12 14 4-5"/><circle cx="12" cy="14" r="1.4"/>',
 map:'<path d="M20 4 4 11l7 2 2 7z"/>',
 radar:'<circle cx="12" cy="18" r="1.5"/><path d="M8 14.5a5.5 5.5 0 0 1 8 0M5 11a10 10 0 0 1 14 0M2.500 7.500a14 14 0 0 1 19 0"/>',
 lean:'<path d="M3 20h18M9 20 15.500 5"/><path d="M12 5.500l3.500-.5 1.500 3.200M15 20a6 6 0 0 0-3.200-5.300"/>',
 bike:'<circle cx="5.500" cy="16" r="3.500"/><circle cx="18.500" cy="16" r="3.500"/><path d="M5.500 16 9 10h6l3.500 6M15 10l-1.500-3H11M9 10l3.500 6H15"/>',
 music:'<circle cx="6.500" cy="18" r="2.500"/><circle cx="17.500" cy="16" r="2.500"/><path d="M9 18V6l11-2v12M9 10l11-2"/>',
 prev:'<path d="M20 4v16L8 12zM4 4h3v16H4z"/>',next:'<path d="M4 4v16l12-8zM17 4h3v16h-3z"/>',play:'<path d="M6 3v18l15-9z"/>',pause:'<path d="M5 4h5v16H5zM14 4h5v16h-5z"/>',
 tyre:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.500"/><path d="M12 3v4.500M12 16.500V21M3 12h4.500M16.500 12H21"/>',disc:'<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="3"/><path d="M12 6.500v.1M17 10v.1M15 16.500v.1M9 16.500v.1M7 10v.1"/>',
 cam:'<rect x="3" y="7" width="13" height="11" rx="2.500"/><path d="m16 11 5-3v9l-5-3"/>',
 phone:'<path d="M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a1.500 1.500 0 0 1-1.600 1.500A16 16 0 0 1 3.500 5.600 1.500 1.500 0 0 1 5 4z"/>',
 beam:'<path d="M11 5c-9 0-9 14 0 14 3-3 3-11 0-14zM16 7h6M16 10.500h6M16 14h6M16 17.500h6"/>',
 abs:'<circle cx="12" cy="12" r="7"/><path d="M3.500 6a11 11 0 0 0 0 12M20.500 6a11 11 0 0 1 0 12"/><text x="12" y="14.300" font-size="6.500" font-weight="700" text-anchor="middle" fill="currentColor" stroke="none">ABS</text>',
 mil:'<path d="M7 9h2l1.500-2h5L17 9h1v3h2v-2h2v8h-2v-2h-2l-2 3H9l-2-3H5v-3H2m3-3v6M12 7V4M9 4h6"/>',
 stand:'<path d="M8 3l4 11M12 14l-5 6h-3M12 14l3 0"/><circle cx="17" cy="17" r="3.500"/>',
 fuel:'<path d="M4 20V5a1.500 1.500 0 0 1 1.500-1.500h6A1.500 1.500 0 0 1 13 5v15M3 20h11M6.500 7h4v4h-4zM13 12h2a1.500 1.500 0 0 1 1.500 1.500V16a1.700 1.700 0 0 0 3.400 0V9l-3-3"/>',
 warn:'<path d="M12 4 2.500 20h19zM12 10v4.500M12 17.300v.2"/>', bt:'<path d="m7 8 10 8-5 4V4l5 4L7 16"/>',
 bat:'<rect x="3" y="8" width="16" height="9" rx="2"/><path d="M21.500 11v3M6 11v3M9 11v3"/>'};
const solid=d=>`<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${d}</svg>`;
const arrow=l=>`<svg width="30" height="28" viewBox="0 0 30 28"><path fill="currentColor" d="${l?'M14 2v7h14v10H14v7L1 14z':'M16 2v7H2v10h14v7l13-12z'}"/></svg>`;
const arrow3=s=>`<svg class="ar3" style="${s}" viewBox="0 0 44 48"><path d="M22 6 43 48 22 39 1 48z" fill="#0007"/><path d="M22 1 42 43 22 34z" fill="var(--g2)"/><path d="M22 1 2 43 22 34z" fill="var(--g)"/><path d="M22 1 42 43 22 34 2 43z" fill="none" stroke="#fff" stroke-width="2.500" stroke-linejoin="round"/></svg>`;
const txt=(s,c)=>`<svg width="${s.length>1?34:18}" height="24"><text x="50%" y="${s.length>1?17:20}" text-anchor="middle" font-size="${s.length>1?14:22}" font-weight="700" fill="currentColor">${s}</text></svg>`;

// ---------- drawings ----------
const wheel=(x,y,r,id)=>`<g transform="translate(${x} ${y})"><circle r="${r-3}" fill="none" stroke="#111" stroke-width="7"/><circle r="${r-3}" fill="none" stroke="#2b2b2b" stroke-width="9" stroke-dasharray="4 3" opacity=".9"/><g class="${id}">${[0,30,60,90,120,150].map(a=>`<path d="M${-(r-8)} 0H${r-8}" transform="rotate(${a})" stroke="#b9bfc2" stroke-width=".9"/>`).join('')}</g><circle r="${r-8}" fill="none" stroke="#c9ced0" stroke-width="2"/><circle r="8.500" fill="none" stroke="#9aa1a4" stroke-width="1.600"/><circle r="4" fill="#33383a"/></g>`;
// plain drawing of the bike, only used when the browser cannot show 3D
const bike=(rider,id)=>`
 <path d="M50 110 106 95" stroke="#4a5053" stroke-width="7" stroke-linecap="round"/>
 ${wheel(50,110,28,id)}${wheel(194,108,31,id)}
 <path d="M153 34 150 42 190 110" fill="none" stroke="#2a2d2f" stroke-width="8" stroke-linecap="round"/><path d="M166 68 192 110" stroke="#c2a35a" stroke-width="5.500" stroke-linecap="round"/>
 <path d="M150 42 142 92 104 100 90 62" fill="none" stroke="#202325" stroke-width="5" stroke-linejoin="round"/>
 <path d="M100 74h28l10-14 12 7-8 22 1 16-12 6h-24l-10-9z" fill="#3a3f42"/><path d="m128 66 14 8M125 71l15 8M123 76l15 8" stroke="#7b8386" stroke-width="2"/><circle cx="113" cy="94" r="9.500" fill="#565d61"/><circle cx="113" cy="94" r="5" fill="#33383a"/>
 <path d="M140 80q14 22-6 28l-34 1q-12-4-14-22" fill="none" stroke="#8b8378" stroke-width="4"/><path d="M90 88 34 68q-4-9 4-11l54 18z" fill="#23272a"/><path d="m44 63 36 13" stroke="#8d9598" stroke-width="2.500"/>
 <path d="M18 60 30 44l42 4 4 12-40 0-14 8z" fill="#202325"/><path d="M19 51h9l-3 8h-8z" fill="#ff3b3b" class="tl"/>
 <path d="M66 58h42l-8 21-18-2z" fill="#f4f4f2"/><path d="m78 63 26-1-4 9z" fill="#23409f"/>
 <path d="M34 44q34-5 68 4l6 12H62z" fill="#2b2f31"/>
 <path d="M98 52q10-20 40-20l18 9q0 20-26 24l-24-2z" fill="#f4f4f2"/><path d="M106 53q12-12 34-13l10 5q-4 10-24 13z" fill="#23409f"/><path d="M134 58l24-14 4 20-16 12z" fill="#e4e4e0"/>
 <path d="M154 62q30-16 60 8l-6 2q-26-12-50-1z" fill="#f4f4f2"/>
 <path d="M150 27h18q12 12 4 27l-16-2z" fill="#25292b"/><circle cx="171" cy="41" r="7.500" fill="#fff7d8"/><path d="M155 28 158 7q7 0 9 21z" fill="#9fc3d8" opacity=".75"/>
 <path d="M152 32 142 17l-8 2" fill="none" stroke="#171a1b" stroke-width="4" stroke-linecap="round"/>
 ${rider?`<path d="M80 45 120 57 110 98l12 3" fill="none" stroke="#39424d" stroke-width="13" stroke-linejoin="round" stroke-linecap="round"/><path d="M109 95l14 5" stroke="#15181a" stroke-width="12" stroke-linecap="round"/>
 <path d="M80 42 102 4" stroke="#5a6776" stroke-width="24" stroke-linecap="round"/><path d="M72 30 88 0" stroke="#28303a" stroke-width="13" stroke-linecap="round"/><path d="M103 6 124 25 143 19" fill="none" stroke="#6b7a8b" stroke-width="10" stroke-linejoin="round" stroke-linecap="round"/>
 <path d="M98-13q0-17 16-17 15 0 16 14l-2 11q-4 5-14 5-16-1-16-13z" fill="#f4f4f2"/><path d="M116-19h14l1 9-12 1z" fill="#20303c"/><path d="M110-29q14-5 28 3l-6 3-20-1z" fill="#23409f"/>`:''}
 <path d="M133 13h16l5 9-16 6z" fill="#25292b"/>`;
const rear=`<ellipse cx="0" cy="0" rx="34" ry="5" fill="#0003"/><rect x="-10" y="-74" width="20" height="74" rx="9" fill="#151515"/><path d="M-10-14h20M-10-28h20M-10-42h20M-10-56h20" stroke="#3a3a3a" stroke-width="3"/>
 <path d="M10-34 32-62l6 6-26 32z" fill="#4b5154"/><path d="M-15-104h30l-4 40h-22z" fill="#26292b"/><rect x="-14" y="-82" width="28" height="15" rx="2" fill="#efefe8"/><rect x="-17" y="-108" width="34" height="11" rx="5" fill="#ff3b3b" class="tl"/>
 <path d="M-22-138h44l-5 32h-34z" fill="#303538"/>
 <path d="M-24-134-34-82M24-134 34-82" stroke="#39424d" stroke-width="16" stroke-linecap="round"/><path d="M-36-78h-6M36-78h6" stroke="#15181a" stroke-width="13" stroke-linecap="round"/>
 <path d="M-62-162-40-156H40l22-6" fill="none" stroke="#1f2224" stroke-width="7" stroke-linecap="round"/><path d="M-50-164v-20M50-164v-20" stroke="#1f2224" stroke-width="3"/><rect x="-64" y="-200" width="26" height="17" rx="7" fill="#8fa9b8"/><rect x="38" y="-200" width="26" height="17" rx="7" fill="#8fa9b8"/>
 <path d="M-26-132q-6-52 4-72 22-10 44 0 10 20 4 72z" fill="#5a6776"/><path d="M-14-140v-52q14-6 28 0v52z" fill="#28303a"/><path d="M-26-196-50-176-52-162M26-196 50-176 52-162" fill="none" stroke="#6b7a8b" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>
 <path d="M-19-222q0-26 19-26t19 26q0 18-19 18t-19-18z" fill="#f4f4f2"/><path d="M-4-248h8v42h-8z" fill="#d8262c"/>`;

// ---------- screen markup ----------
const parts=[['front','Front tyre','tyre'],['rear','Rear tyre','tyre'],['battery','Battery','bat'],['fuel','Fuel','fuel'],['engine','Engine','mil'],['brakes','Brakes','disc']];
const views=[['ride','Ride'],['map','Map'],['radar','Radar'],['lean','Lean'],['bike','Bike'],['music','Music'],['cam','Camera']];
const pol=(r,a,cx=208,cy=196)=>[cx+r*Math.cos(a*Math.PI/180),cy+r*Math.sin(a*Math.PI/180)].map(v=>v.toFixed(1)).join(' ');
const A0=140,A1=400,RM=11,ra=r=>A0+(A1-A0)*clamp(r/RM,0,1), arc=(r,a,b)=>`M${pol(r,a)}A${r} ${r} 0 ${b-a>180?1:0} 1 ${pol(r,b)}`;
const S=$('scr');
S.innerHTML=`
<div class="top"><div id="clock"></div>
 <div id="lamps"><span id="lL" class="g">${arrow(1)}</span><span id="lN" class="g">${txt('N')}</span><span id="lB" class="b">${ic(I.beam,24)}</span><span id="lA" class="a">${ic(I.abs,26)}</span><span id="lM" class="a">${ic(I.mil,24)}</span><span id="lS" class="r">${ic(I.stand,24)}</span><span id="lF" class="a">${ic(I.fuel,23)}</span><span id="lE" class="g">${txt('ECO')}</span><span id="lR" class="g">${arrow(0)}</span></div>
 <div class="inf"><span id="tp"></span><span>${ic(I.bat,20)}<b id="volt" style="font-weight:500"></b></span><span class="p">${ic(I.bt,18)}<b id="ph" style="font-weight:600">Phone</b></span></div></div>
<div id="side">
 <div class="abs big" id="s2" style="left:18px;top:24px;font-size:112px;width:206px"></div><div class="abs u" style="left:24px;top:128px">km/h</div>
 <div class="abs" style="left:24px;top:172px"><div class="lb">Gear</div><div id="g2" style="font-size:54px;font-weight:600;line-height:1.1"></div></div>
 <div class="abs" style="left:112px;top:172px"><div class="lb">RPM</div><div id="r2" style="font-size:28px;margin-top:14px;font-weight:500"></div></div>
 <div class="abs bar" style="left:24px;top:256px;width:190px"><i id="rb"></i></div>
 <div class="abs lb" style="left:24px;top:290px;width:190px;display:flex;justify-content:space-between"><span>Fuel</span><b id="f2" style="color:var(--ink);font-weight:600"></b></div>
 <div class="abs bar" style="left:24px;top:316px;width:190px"><i id="fb2"></i></div></div>

<section class="v" id="v0">
 <svg class="abs" width="420" height="368" style="left:192px;top:0">
  <path d="${arc(166,A0,A1)}" fill="none" stroke="var(--track)" stroke-width="20" stroke-linecap="round"/>
  <path d="${arc(166,ra(9.2),A1)}" fill="none" stroke="var(--rd)" stroke-width="20" stroke-linecap="round" opacity=".45"/>
  <path id="ra" d="${arc(166,A0,A1)}" fill="none" stroke="var(--g)" stroke-width="20" stroke-linecap="round" pathLength="1000"/>
  ${[...Array(12)].map((_,i)=>{const [x,y]=pol(136,ra(i)).split(' ');return `<text x="${x}" y="${+y+6}" text-anchor="middle" font-size="17" font-weight="600" fill="${i>9?'var(--rd)':'var(--dim)'}">${i}</text>`}).join('')}
 </svg>
 <div class="abs big" id="s1" style="left:250px;top:128px;width:300px;text-align:center;font-size:138px"></div>
 <div class="abs u" style="left:250px;top:254px;width:300px;text-align:center">km/h</div>
 <div class="abs" id="g1" style="left:350px;top:288px;width:100px;text-align:center;font-size:66px;font-weight:600;line-height:1"></div>
 <div class="abs lb" id="shift" style="left:454px;top:316px;width:120px"></div>
 ${[['Front tyre','q1',28,130],['Rear tyre','q2',28,242],['Fuel','q3',632,130],['To empty','q4',632,242]].map(([l,i,x,y])=>`<div class="abs" style="left:${x}px;top:${y}px;width:150px"><div class="lb" style="font-size:17px">${l}</div><div style="margin-top:8px;white-space:nowrap"><span id="${i}" style="font-size:46px;font-weight:300;letter-spacing:-.03em"></span> <span class="u">${l.includes('tyre')?'psi':l==='Fuel'?'L':'km'}</span></div></div>`).join('')}
 <div class="abs" id="bt" style="left:28px;top:16px;font-size:44px;font-weight:600;letter-spacing:-.03em;white-space:nowrap"></div>
 <div class="abs" style="right:28px;top:20px;text-align:right"><div id="bd" style="font-size:27px;font-weight:600;letter-spacing:-.02em"></div><div class="lb" id="bw" style="font-size:17px;margin-top:4px"></div></div>
 <div class="abs bar" style="left:632px;top:216px;width:140px"><i id="fb1"></i></div>
</section>

<section class="v" id="v1"><div class="card pane" id="mapc" style="background:var(--land)"><canvas id="mc" width="900" height="760" class="abs" style="left:-176px;top:-330px;transform:perspective(620px) rotateX(48deg);transform-origin:450px 590px"></canvas>
 <div class="abs" style="inset:0 0 auto;height:110px;background:linear-gradient(var(--land) 25%,transparent)"></div>${arrow3('width:56px;height:60px;left:246px;top:226px')}
 <div class="abs" style="left:14px;top:14px;background:var(--g);color:var(--bg);border-radius:16px;padding:12px 18px 12px 12px;display:flex;gap:12px;align-items:center"><svg class="ic" id="tna" width="44" height="44" viewBox="0 0 24 24" style="stroke-width:2.800"><path d="M7 21v-8a3 3 0 0 1 3-3h9M15 5.500 19.500 10 15 14.500"/></svg><div><div id="nd" style="font-size:27px;font-weight:700"></div><div id="ns" style="font-size:16px;font-weight:600"></div></div></div>
 <div class="abs" style="right:14px;bottom:14px;background:var(--card);border-radius:16px;padding:10px 16px;font-size:16px;font-weight:600"><span id="eta"></span></div>
 <div class="abs" style="left:14px;bottom:14px;background:var(--card);border-radius:14px;padding:8px 12px;font-size:14px;color:var(--dim)">From phone, sample route</div></div></section>

<section class="v" id="v2"><div class="card pane"><svg width="348" height="348" id="rs" class="abs" viewBox="0 0 348 348">
  <path d="M174 96 20 348H328z" fill="var(--g)" opacity=".13"/>${[80,160,240].map(r=>`<circle cx="174" cy="96" r="${r}" fill="none" stroke="var(--track)" stroke-width="2"/>`).join('')}
  <path d="M130 0V348M218 0V348" stroke="var(--dim)" stroke-width="3" stroke-dasharray="16 14" opacity=".7" id="ln"/><path d="M42 0V348M306 0V348" stroke="var(--dim)" stroke-width="3" opacity=".7"/>
  <g id="cars"></g><g transform="translate(174 82)"><rect x="-5" y="-26" width="10" height="56" rx="5" fill="var(--ink)"/><path d="M-15-10h30" stroke="var(--ink)" stroke-width="5" stroke-linecap="round"/><ellipse rx="9" ry="12" cy="4" fill="var(--g)"/></g>
  ${[80,160,240].map((r,i)=>`<text x="311" y="${96+r-6}" font-size="14" font-weight="600" fill="var(--dim)" class="rl"></text>`).join('')}</svg>
 <div class="abs" style="left:364px;top:24px;width:166px"><div class="lb">Nearest behind</div><div id="rd" style="font-size:52px;font-weight:300;margin:6px 0 2px;white-space:nowrap"></div><div id="rc" class="lb" style="height:38px"></div>
  <div class="kv" style="margin-top:20px"><span>Left</span><b id="bl"></b></div><div class="kv" style="margin-top:8px"><span>Right</span><b id="br"></b></div><div class="lb" style="margin-top:16px;font-size:14px">Rear radar looks back only</div></div></div></section>

<section class="v" id="v3"><div class="card pane"><svg width="548" height="348">
  ${[...Array(9)].map((_,i)=>{const a=(i-4)*10,q=Math.abs(a)>=40?'var(--rd)':Math.abs(a)>=30?'var(--am)':'var(--dim)',s=Math.sin(a*Math.PI/180),c=Math.cos(a*Math.PI/180);return `<path d="M${200+262*s} ${304-262*c}L${200+(i%4?274:280)*s} ${304-(i%4?274:280)*c}" stroke="${q}" stroke-width="5" stroke-linecap="round"/>`}).join('')}
  <path id="mx" fill="none" stroke="var(--g)" stroke-width="10" opacity=".5" stroke-linecap="round"/><path d="M20 306h360" stroke="var(--track)" stroke-width="4" stroke-linecap="round"/>
  <g id="lb"><g transform="translate(200 304)">${rear}</g><path d="M200 36l-9-14h18z" fill="var(--ink)"/></g></svg>
 <div class="abs" style="left:404px;top:24px;width:136px"><div class="lb">Lean angle</div><div id="la" style="font-size:68px;font-weight:300;letter-spacing:-.04em;line-height:1.1"></div><div id="ls" class="lb" style="height:20px"></div>
 <div class="lb" style="margin-top:22px">Most this ride</div><div style="font-size:21px;font-weight:600;margin-top:6px" id="lm"></div><div class="lb" style="margin-top:22px">Braking force</div><div id="gf" style="font-size:24px;font-weight:600;margin-top:4px"></div></div></div></section>

<section class="v" id="v4"><div class="card pane" id="p3"><div class="abs glassy" style="left:12px;top:12px" id="info"></div>
 <div id="chips">${parts.map(p=>`<button data-part="${p[0]}">${ic(I[p[2]],24)}<span>${p[1]}</span></button>`).join('')}</div></div></section>

<section class="v" id="v5"><div class="card pane"><svg class="abs" style="left:24px;top:24px" width="132" height="132" viewBox="0 0 212 212"><defs><clipPath id="cp"><rect width="212" height="212" rx="18"/></clipPath></defs><g clip-path="url(#cp)"><path d="M0 0h212v212H0z" fill="#e8622c"/><circle cx="140" cy="84" r="46" fill="#ffd9a0"/><path d="M0 130 60 78l44 42 36-26 72 60v60H0z" fill="#8c2f39"/><path d="M0 168q60-34 110-8t102-14v70H0z" fill="#3b1c32"/><path d="M92 212q34-24 16-40t10-22" fill="none" stroke="#ffd9a0" stroke-width="5"/></g></svg>
 <div class="abs" style="left:176px;top:24px;width:348px"><div class="lb">Now playing, sample track</div><div id="mt" style="font-size:29px;font-weight:600;margin-top:5px;line-height:1.15"></div><div class="lb" id="ma" style="font-size:18px;margin-top:3px"></div></div>
 <svg class="abs" style="left:176px;top:120px" width="348" height="36" viewBox="0 0 264 60" preserveAspectRatio="none" id="eq"></svg>
 <div class="abs bar" style="left:24px;top:170px;width:500px"><i id="mp"></i></div><div class="abs lb" style="left:24px;top:185px;width:500px;display:flex;justify-content:space-between"><span id="m1"></span><span id="mn"></span><span id="m2"></span></div>
 <div id="mctl"><button data-m="prev">${solid(I.prev)}<span>Previous<small>Hold ◀\uFE0E</small></span></button><button data-m="play" class="y"><i id="mpi"></i><span><b id="mpt"></b><small>OK</small></span></button><button data-m="next">${solid(I.next)}<span>Next<small>Hold ▶\uFE0E</small></span></button></div>
 <div id="mv"><button data-m="down" aria-label="Volume down">−</button><div><p><b id="mvt"></b><small id="mvh"></small></p><div class="bar"><i id="mvb"></i></div></div><button data-m="up" aria-label="Volume up">+</button></div></div></section>

<section class="v" id="v6"><div class="card pane" id="p6"><svg id="det" class="abs" width="548" height="348" style="left:0;top:0;z-index:1"></svg><div id="sg"></div><div id="vi"><b id="v1a"></b><span id="v1b"></span><span id="v1c"></span><span id="v1d"></span></div>
 <div id="vs"><b id="v2a"></b><i>km/h</i><span id="v2b"></span></div>
 <div id="mini"><div id="mdisc"><canvas id="mm" width="300" height="300"></canvas>${arrow3('width:46px;height:50px;left:45px;top:62px')}</div><span id="mn1">N</span></div>
</div></section>

<div class="edge" id="eL"></div><div class="edge" id="eR"></div><div id="al"></div>
<div class="bot"><div class="hint" id="hL"><i class="ring"></i><div><b id="h1"></b><small id="h2"></small></div></div><nav>${views.map((v,i)=>`<button data-v="${i}" aria-label="${v[1]}">${ic(I[v[0]],30)}</button>`).join('')}</nav><div class="hint" id="hR"><div><b id="h3"></b><small id="h4"></small></div></div></div>
<div id="ov"></div><div id="boot"><div>BeeCluster<small>Checking lamps and sensors</small></div></div>`;
S.querySelector('nav').style.left='206px';
$('tail').innerHTML='<i></i>'.repeat(24);

// ---------- route: straights and bends, sampled every 4 m ----------
const segs=[[420,0],[50,90,'Lake Road'],[260,0],[95,48],[60,0],[110,-60],[70,0],[90,40],[180,0],[52,-90,'Hill Road'],[340,0],[120,-55],[50,0],[120,62],[260,0],[50,-90,'Station Road'],[300,0],[90,-35],[240,0],[50,90,'Fort Road'],[280,0],[130,50],[80,0],[130,-50],[330,0]];
const P=[],turns=[],DS=4;{let x=0,y=0,h=0,s=0;for(const[l,a,n]of segs){if(n)turns.push({s,n,r:a>0});const k=a*Math.PI/180/l,m=Math.round(l/DS);for(let i=0;i<m;i++){P.push({x,y,h,k});x+=Math.sin(h)*DS;y-=Math.cos(h)*DS;h+=k*DS;s+=DS}}}
const L=P.length*DS, at=s=>{const i=clamp(s/DS,0,P.length-1.001),a=P[i|0],b=P[(i|0)+1],t=i%1;return{x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,h:a.h+(b.h-a.h)*t,k:a.k}};
const elev=s=>905+34*Math.sin(s/L*Math.PI*2-1)+13*Math.sin(s/L*Math.PI*6)+4*Math.sin(s/L*Math.PI*22);
let sd=7;const rnd=()=>(sd=sd*16807%2147483647)/2147483647;
const cross=[],blobs=[];for(let s=90;s<L;s+=110+rnd()*90){const p=at(s);if(!p.k)cross.push({s,a:rnd()<.6?-1:0,b:rnd()<.6?1:.2,w:rnd()<.3?9:6,l:160+rnd()*160})}
for(let s=0;s<L;s+=75){const p=at(s),d=(rnd()<.5?-1:1)*(85+rnd()*150);blobs.push({x:p.x+Math.cos(p.h)*d,y:p.y+Math.sin(p.h)*d,r:32+rnd()*42,w:rnd()<.22,e:.6+rnd()*.5,o:rnd()*3})}

// ---------- camera assist: fake detections. Set SMART to false to take the whole feature out ----------
const SMART=true;
const things=!SMART?[]:[...[[90,60],[860,80],[1650,60],[2450,80],[3300,60]].map(([s,v])=>({type:'sign',kind:'limit',v,s,d:-3.3})),...turns.map(t=>({type:'sign',kind:'bend',r:t.r,s:t.s-95,d:-3.3,end:t.s+40})),{type:'person',s:300,d:3.3,turn:1.4},{type:'cow',s:1080,d:-3.4,turn:.9},{type:'person',s:1900,d:-3.2,turn:-1.2},{type:'cow',s:2760,d:3.5,turn:2.4}].map((q,i)=>({...q,id:q.type+i,p:at(q.s)}));
const names={car:'Car',cow:'Cow',person:'Person'};
const gap=()=>st.lead?st.lead.s-2-st.s-1.1:1e9;
const seenNow=m=>{const o=things.filter(q=>q.s-m.s>1.5&&q.s-m.s<140);if(m.lead)o.push({type:'car',id:'lead',s:m.lead.s,d:-.5,p:at(m.lead.s),brake:m.lead.a<-.8});return o};
const cornerV=(s,top)=>{let t=top;for(let d=0;d<150;d+=8){const q=P[Math.min(P.length-1,((s+d)/DS)|0)];if(q.k){const c=Math.sqrt(G*.5/Math.abs(q.k));t=Math.min(t,Math.sqrt(c*c+2*2.3*Math.max(0,d-6)))}}return t};
const traffic=dt=>{if(!SMART)return;
 const l=st.lead;if(!l){if((st.nextLead-=dt)<0&&st.s<L-500&&st.v>8)st.lead={s:st.s+75,v:st.v*.9,a:0,top:15+rnd()*3,t:24+rnd()*10,stop:0}}
 else{l.t-=dt;let a;if(l.stop>0){l.stop-=dt;a=l.v>.2?-5.5:0}else a=clamp((cornerV(l.s,l.t<0?26:l.top)-l.v)*1.4,-3.4,2.6);if(gap()<3)a=Math.max(a,(st.v+1-l.v)*3);l.v=Math.max(0,l.v+a*dt);l.a=a;l.s+=l.v*dt;if(gap()>115||l.s>L-30){st.lead=null;st.nextLead=9+rnd()*8}}
 // what the camera would tell the rider
 const g=gap(),dv=st.lead?st.v-st.lead.v:0;st.ttc=dv>.5?g/dv:99;if(!st.smart)return;
 if(g<60&&st.ttc<2.6&&st.v>4&&!st.fcw){st.fcw=1;alertMsg('r','Vehicle ahead, brake',Math.round(g)+' m in front',2.5)}if(st.ttc>4)st.fcw=0;
 for(const q of things){const d=q.s-st.s;if(q.kind==='limit'&&d<30&&d>-6)st.limit=q.v;if((q.type==='cow'||q.type==='person')&&d>0&&d<42&&!q.told&&!st.al&&st.v>5){q.told=1;alertMsg('a',names[q.type]+' near the road','On your '+(q.d>0?'right':'left')+', '+Math.round(d)+' m ahead',2.5)}if(d<-20||d>200)q.told=0}
};

// ---------- state ----------
const st={v:0,s:0,rpm:0,gear:1,lean:0,maxL:0,maxR:0,a:0,auto:true,thr:0,brk:0,fuel:8.4,odo:12486.3,trip:[148.6,612.9],tn:0,ml:44,volt:14.2,view:0,sig:0,man:0,beam:0,mil:0,ess:0,haz:0,cars:[],tyR:28,tyF:25,punct:0,abs:0,zoom:1,range:0,music:1,mt:64,track:0,vol:6,volT:0,said:null,guide:1,al:null,alT:0,call:0,callT:0,crash:null,boot:0,hard:0,stop:0,part:'all',rec:0,recT:0,gb:42,end:0,send:null,smart:SMART,clip:[],play:null,jr:null,limit:0,lead:null,nextLead:6,ttc:99,fcw:0,nextCar:9,limp:0};
const tracks=[['Ghat Road Morning','The Long Way',228],['Dust and Pines','Second Gear',197],['First Rain','The Long Way',251]];
const absM=['Road','Off-road','Rally'], KR=[0,3.9,6.2,8.6,11,13.3]; // km/h per 1000 rpm, sample values
const alertMsg=(c,t,s,d=4)=>{st.al={c,t,s};st.alT=d};
const setView=i=>{st.view=(i+views.length)%views.length;st.volT=0;if(st.view!==6)stopPlay();S.querySelectorAll('.v').forEach((e,j)=>e.classList.toggle('on',j===st.view));S.querySelectorAll('nav button').forEach((e,j)=>e.classList.toggle('on',j===st.view));$('side').classList.toggle('on',st.view>0);if(st.view!==4)st.part='all';if(B&&(st.view===4||st.view===6))$(st.view===4?'p3':'p6').prepend(cv)};
// the 3D scene is made once, behind the start-up picture
const cv=document.createElement('canvas');cv.id='cv';let B=null,scaleNow=1;
const start3D=()=>{if(B||start3D.done)return;start3D.done=1;try{B=Bike3D(cv,{P,DS});$('p3').prepend(cv);for(const mode of['bike','front'])B.frame(shot(.016,0,mode))}catch(e){B=null;console.warn('3D is not available',e);$('p3').insertAdjacentHTML('afterbegin',`<svg width="548" height="290" viewBox="0 0 548 290" style="position:absolute;top:10px"><g transform="translate(110 60) scale(1.42)">${bike(0,'w2')}</g></svg>`)}};
const shot=(dt,T,mode,m=mode==='front'?moment():snap())=>({dt,T,mode,p:at(m.s),s:m.s,v:m.v,seen:seenNow(m),dist:m.odo*1000,lean:m.lean,pitch:st.a,part:st.part,fuel:st.fuel,mil:st.mil,tyreLow:st.tyR<20,beam:st.beam,brake:st.lit,indL:st.inL,indR:st.inR,day:document.documentElement.classList.contains('day'),scale:scaleNow,calm});
const nextPart=()=>{const k=['all',...parts.map(p=>p[0])];st.part=k[(k.indexOf(st.part)+1)%k.length]};
const record=b=>{if(b&&!st.rec){st.recT=0;st.clip=[];stopPlay()}st.rec=b?1:0};
const spawn=(lane,y,dv)=>st.cars.push({lane,y,dv,c:rnd()<.5?'#c9ced2':'#4e86b8'});

// music on the phone. "said" shows the new track in the bottom bar for a moment on the other screens
const music={
 play(){st.music^=1},
 skip(d){if(d<0&&st.mt>3)st.mt=0;else{st.track=(st.track+d+tracks.length)%tracks.length;st.mt=0}st.music=1;st.said={t:tracks[st.track][0],s:d>0?'Next track':'Previous track',u:3}},
 next(){music.skip(1)},prev(){music.skip(-1)},
 vol(d){st.vol=clamp(st.vol+d,0,10)},up(){music.vol(1)},down(){music.vol(-1)}};
const free=()=>!st.crash&&!st.send&&st.call!==1;
const press={
 ok(){if(st.crash)return endCrash();if(st.play)return stopPlay();if(st.send){st.send=null;setAuto(true);return ov()}if(st.call===1){st.call=2;st.callT=0;return ov()}
  [()=>st.tn^=1,()=>st.zoom=(st.zoom+1)%3,()=>st.range^=1,()=>{st.maxL=st.maxR=0},nextPart,()=>{if(st.volT>0)st.volT=0;else music.play()},()=>record(!st.rec)][st.view]()},
 // holding OK on the brakes changes the ABS mode, only when standing still
 hold(){if(st.view===5&&free()){st.volT=st.volT>0?0:5;return}if(SMART&&st.view===6&&!st.crash&&!st.send&&st.call!==1){st.smart=!st.smart;return}if(st.view!==4||st.part!=='brakes'||st.crash||st.call===1||st.send)return press.ok();if(st.v<1)st.abs=(st.abs+1)%3;else alertMsg('a','Stop to change ABS mode','Then hold OK again',3)},
 back(){if(st.crash)return endCrash();if(st.play)return stopPlay();if(st.send){const w=st.send.p>=1&&st.send.mb&&st.clip.length>5;st.send=null;if(w){setView(6);st.play={t:0}}else setAuto(true);return ov()}if(st.call){st.call=0;return ov()}if(st.volT>0){st.volT=0;return}if(st.view===4&&st.part!=='all'){st.part='all';return}setView(0)},
 // while the volume is selected, left and right change it. Otherwise they change the screen
 side(d){if(!free())return;if(st.volT>0){music.vol(d);st.volT=5}else setView(st.view+d)},left(){press.side(-1)},right(){press.side(1)},
 // holding left or right changes the track, on every screen
 holdSide(d){if(!free())return;if(st.volT>0)press.side(d);else music.skip(d)}};
// every ride is logged from key on to key off, with or without video: one point a second
const newRide=()=>{st.jr={t:0,km:0,max:0,pts:[]}};
const rideInfo=()=>{const j=st.jr,e=j.pts.map(p=>p.e),lo=Math.min(...e),hi=Math.max(...e),n=Math.max(1,j.pts.length-1),k=hi-lo||1,xy=j.pts.map((p,i)=>`${(i/n*496).toFixed(1)} ${(58-(p.e-lo)/k*44).toFixed(1)}`).join('L');
 return`<div class="s">${j.km.toFixed(1)} km in ${mmss(j.t)}, top speed ${Math.round(j.max)} km/h</div><svg width="496" height="64" style="margin-top:12px" role="img" aria-label="Elevation along the ride"><path d="M0 64L${xy}L496 64Z" fill="var(--g)" opacity=".25"/><path d="M${xy}" fill="none" stroke="var(--g)" stroke-width="3" stroke-linejoin="round"/></svg><div class="s" style="font-size:15px;margin-top:4px">Elevation ${Math.round(lo)} to ${Math.round(hi)} m</div>`};
const endCrash=()=>{st.crash=null;st.stop=2;st.haz=0;setAuto(true);ov()};
const ov=()=>{const o=$('ov');o.className=st.crash?'on crash':st.call===1||st.send?'on':'';
 if(st.crash)o.innerHTML=`<div><div class="t">${st.crash.sent?'SOS sent':'Crash detected'}</div><div class="s" id="ct"></div><div class="k"><button class="y" data-p="ok">${st.crash.sent?'OK: close':'OK: I am fine'}</button></div></div>`;
 else if(st.send)o.innerHTML=`<div><div class="t" id="sd"></div>${rideInfo()}<div class="bar" style="height:12px;margin-top:14px"><i id="sb1"></i></div><div class="s" id="sp" style="font-size:16px;margin-top:8px"></div><div class="k" style="margin-top:16px"><button class="y" data-p="ok">OK: close</button><button data-p="back">Back: send later</button></div></div>`;
 else if(st.call===1)o.innerHTML='<div><div class="s" style="margin:0 0 4px">Incoming call</div><div class="t">Sample Contact</div><div class="s">555 0142</div><div class="k"><button class="y" data-p="ok">OK: answer</button><button data-p="back">Back: decline</button></div></div>'};
const setAuto=b=>{if(b&&st.jr&&st.jr.done)newRide();st.auto=b;if(b)st.play=null;$('auto').setAttribute('aria-pressed',b)};
const boot=()=>{newRide();st.boot=3.4;st.play=null;st.send=null;st.end=0;record(false);st.v=0;st.crash=null;st.call=0;st.ess=st.haz=st.hard=0;st.al=null;st.cars=[];setView(0);setAuto(true);ov();$('boot').style.opacity=1};
const ev={
 brake(){if(st.crash)return;setAuto(true);st.v=Math.max(st.v,66/3.6);st.hard=1},
 car(){st.cars=st.cars.filter(c=>c.lane!==1);spawn(1,-38,st.v<3?3:5)},
 call(){if(!st.crash){st.call=st.call?0:1;ov()}},
 tyre(){st.punct^=1;if(!st.punct)st.tyR=28;else{setView(4);st.part='rear'}},
 record(){if(st.crash||st.send)return;setView(6);stopPlay();record(true)},
 ahead(){if(st.crash||st.send)return;st.play=null;st.smart=true;setAuto(true);setView(6);st.v=Math.max(st.v,13);st.s=Math.min(st.s,L-400);st.lead={s:st.s+31,v:st.v,a:0,top:15,t:20,stop:3.2};st.fcw=0},
 end(){if(st.crash||st.send)return;st.play=null;setAuto(false);st.end=1},
 fuel(){st.fuel=st.fuel>2?1.5:8.4;if(st.fuel<2)alertMsg('a','Low fuel','About '+Math.round(1.5*st.ml)+' km left')},
 mil(){st.mil^=1;if(st.mil)alertMsg('a','Engine warning','Have the bike checked soon')},
 crash(){if(st.crash)return;st.play=null;st.call=0;st.hard=0;st.ess=0;st.crash={t:15,sent:0};st.v=0;st.haz=1;ov()},boot};

// ---------- physics on fake data ----------
function step(dt,T){
 if(st.boot>0){st.boot-=dt;if(st.boot<=.5)$('boot').style.opacity=0;return}
 const v0=st.v,p=at(st.s);let a=0;
 if(st.crash){st.crash.t-=dt;if(st.crash.t<=0&&!st.crash.sent){st.crash.sent=1;ov()}st.v=0}
 else if(st.hard){a=-8.2;if(st.v+a*dt<=0){st.hard=0;st.stop=2.5}}
 else if(st.stop>0){st.stop-=dt;a=-6}
 else if(st.end){a=-3.6;if(st.v<.1){st.end=0;const t=st.recT;st.send={p:0,t,mb:t?Math.max(1,Math.round(t*1.5)):0};record(false);st.recT=t;st.jr.done=1;ov()}}
 else if(st.send||st.play)a=-6
 else if(st.auto){const t=cornerV(st.s,(st.limit&&st.smart?st.limit+2:84)/3.6);a=clamp((t-st.v)*1.6,-3.6,2.9*(1-st.v/42));
  if(st.lead){const g=Math.max(.5,gap()),w=5+Math.max(0,st.v*1.5+st.v*(st.v-st.lead.v)/5.9);a=clamp(Math.min(a,2.5*(1-(w/g)**2)),-5.8,3)}}
 else{st.brkP=st.brk?Math.min(1,(st.brkP||0)+dt*1.8):0;a=(st.thr?3.6*(1-st.v/33):-.7)-8.5*st.brkP}
 st.v=clamp(st.v+a*dt,0,33);const da=dt>0?(st.v-v0)/dt:0;st.a+=(da-st.a)*Math.min(1,dt*9);
 const m=st.v*dt;st.s+=m;if(st.s>L-60){st.s=0;st.lead=null;st.limit=0}traffic(dt);const km=m/1000;st.odo+=km;if(st.jr&&!st.send&&!st.play){const j=st.jr;j.t+=dt;j.km+=km;j.max=Math.max(j.max,st.v*3.6);if(j.t>=j.pts.length&&j.pts.length<20000)j.pts.push({t:Date.now(),s:st.s,e:elev(st.s),v:st.v})}st.trip[0]+=km;st.trip[1]+=km;if(st.fuel>.4)st.fuel-=km/st.ml;
 // gearbox
 const kh=st.v*3.6,gr=st.gear;if(kh<2)st.gear=1;else{const r=kh/KR[gr];if(r>(st.thr?8.3:6.6)&&gr<5&&st.a>-.5)st.gear++;else if(r<3.6&&gr>1)st.gear--}
 const tr=Math.max(1.45+.04*Math.sin(T*5),kh/KR[st.gear]+(kh>2?.05*Math.sin(T*9):0));st.rpm+=(tr-st.rpm)*Math.min(1,dt*9);
 // lean angle follows the bend
 const tl=st.crash?64:clamp(Math.atan(st.v*st.v*p.k/G)*57.3,-46,46);st.lean+=(tl-st.lean)*Math.min(1,dt*3.2);if(!st.crash){st.maxR=Math.max(st.maxR,st.lean);st.maxL=Math.max(st.maxL,-st.lean)}
 const im=st.a>.5?33:st.a<-.5?66:kh>70?41:49;if(kh>5)st.ml+=(im-st.ml)*dt*.12;
 // emergency braking: above 50 km/h and harder than 6 m/s2
 if(!st.ess&&st.a<-6&&kh>42){st.ess=1;alertMsg('r','Emergency braking','Brake light is flashing',9)}
 if(st.ess&&(st.a>-3||kh<1)){st.ess=0;st.haz=4;alertMsg('a','Hazard lights on','Warning traffic behind',4)}
 if(!st.crash&&st.haz>0){st.haz-=dt;if(st.haz<0)st.haz=0}
 // traffic seen by the radar
 st.nextCar-=dt;if(st.nextCar<0&&st.cars.length<2){spawn(rnd()<.55?0:1,-75,1+rnd()*3);st.nextCar=12+rnd()*8}
 for(const c of st.cars){if(c.lane===0&&c.y>-22)c.dv=Math.max(-2.500,c.dv-3*dt);c.y+=(c.dv+(st.hard&&c.lane===1?3:0))*dt;}
 st.cars=st.cars.filter(c=>c.y<9&&c.y>-95);
 if(st.punct&&st.tyR>14){const b=st.tyR;st.tyR-=dt*3.5;if(b>=20&&st.tyR<20)alertMsg('a','Rear tyre losing air','Slow down and stop safely',6)}
 st.volt=st.rpm>1.2?14.2+.05*Math.sin(T):12.6;st.volT=Math.max(0,st.volT-dt);if(st.said&&(st.said.u-=dt)<=0)st.said=null;if(st.music){st.mt+=dt;if(st.mt>tracks[st.track][2]){st.mt=0;st.track=(st.track+1)%3}}
 if(st.rec){if(st.clip.length<9000&&st.recT*10>=st.clip.length)st.clip.push(snap());st.recT+=dt;st.gb-=dt*.0015}if(st.play&&(st.play.t+=dt)>=st.clip.length/10)stopPlay();if(st.send)st.send.p=Math.min(1,st.send.p+dt/5);
 if(st.call===2)st.callT+=dt;if(st.alT>0&&(st.alT-=dt)<=0)st.al=null;
 // turn signals follow the route in auto mode
 const n=turns.find(t=>t.s+50>st.s);st.nt=n;st.sig=st.man||(st.auto&&n&&n.s-st.s<75?(n.r?1:-1):0);
}
const near=()=>st.cars.filter(c=>c.y<0).sort((a,b)=>b.y-a.y)[0], blind=l=>st.cars.some(c=>c.lane===l&&c.y>-16&&c.y<4);

// ---------- drawing ----------
const last={};const T_=(i,v)=>{if(last[i]!==v){last[i]=v;$(i).textContent=v}};
const on=(i,b)=>{const k='c'+i;if(last[k]!==b){last[k]=b;$(i).classList.toggle('on',b)}};
const mmss=s=>(s/60|0)+':'+String(s%60|0).padStart(2,'0');
let css={},cssT='';const col=()=>{const k=document.documentElement.className;if(k!==cssT||!css.land){cssT=k;const c=getComputedStyle(S);for(const n of['land','wood','water','st','g','card','road','gnd','sky1','sky2','far','mid','dim'])css[n]=c.getPropertyValue('--'+n).trim()}return css};
function draw(T){
 const bt=st.boot>0,sw=bt?Math.sin(clamp((3.4-st.boot)/2.8,0,1)*Math.PI):0,kh=bt?sw*140:st.v*3.6,rpm=bt?sw*11:st.rpm,blink=calm||(T*1.45%1)<.55,neu=!st.crash&&kh<1&&!bt;
 const g=neu?'N':String(st.gear),sp=String(Math.round(kh)),fl=st.fuel<2;
 const d=new Date();T_('clock',d.toLocaleTimeString([], {hour:'numeric',minute:'2-digit'}));$('clock').style.display=st.view?'':'none';T_('volt',st.volt.toFixed(1)+' V');T_('ph',st.call===2?'Call '+mmss(st.callT):'Phone');
 T_('tp',st.rec?'● '+mmss(st.recT):'27°C');$('tp').style.color=st.rec?'var(--rd)':'';
 const hz=st.haz>0;st.inL=blink&&(hz||st.sig<0);st.inR=blink&&(hz||st.sig>0);on('lL',bt||(blink&&(hz||st.sig<0)));on('lR',bt||(blink&&(hz||st.sig>0)));on('lN',bt||neu);on('lB',bt||!!st.beam);on('lA',bt||kh<5&&!st.crash&&st.v>0||st.abs===2);on('lM',bt||!!st.mil);on('lS',bt);on('lF',bt||fl);on('lE',bt||kh>25&&rpm<6.2&&st.a<1.6&&st.a>-1);
 const rc=rpm>9.2?'var(--rd)':rpm>7.8?'var(--am)':'var(--g)';
 if(st.view===0){T_('s1',sp);T_('g1',g);$('g1').style.color=neu?'var(--g)':'';const f=clamp(rpm/RM,0,1)*1000;$('ra').style.strokeDasharray=`${f} 1200`;$('ra').style.stroke=rc;
  T_('shift',rpm>7.6&&st.gear<5&&!bt?'▲ Shift up':'');T_('bt',$('clock').textContent);T_('bd',d.toLocaleDateString([],{day:'numeric',month:'short',year:'numeric'}));T_('bw',d.toLocaleDateString([],{weekday:'long'}));T_('q1',String(st.tyF));T_('q2',st.tyR.toFixed(0));$('q2').style.color=st.tyR<20?'var(--rd)':'';T_('q3',st.fuel.toFixed(1));$('q3').style.color=$('q4').style.color=fl?'var(--am)':'';T_('q4',String(Math.round(st.fuel*st.ml)));$('fb1').style.cssText=`transform:scaleX(${st.fuel/13});background:${fl?'var(--am)':'var(--g)'}`;
 }else{T_('s2',sp);T_('g2',g);$('g2').style.color=neu?'var(--g)':'';T_('r2',(Math.round(rpm*20)*50).toLocaleString('en-IN'));$('rb').style.cssText=`transform:scaleX(${clamp(rpm/RM,0,1)});background:${rc}`;T_('f2',st.fuel.toFixed(1)+' L');$('fb2').style.cssText=`transform:scaleX(${st.fuel/13});background:${fl?'var(--am)':'var(--g)'}`}
 if(st.view===1)map();if(st.view===2)radar();if(B&&st.boot<1&&(st.view===4||st.view===6))st.found=B.frame(shot(DT,T,st.view===6?'front':'bike'));
 if(st.view===3){$('lb').setAttribute('transform',`rotate(${st.lean.toFixed(2)} 200 304)`);T_('la',Math.abs(Math.round(st.lean))+'°');T_('ls',st.lean>2?'Right':st.lean<-2?'Left':'Upright');T_('lm',`L ${Math.round(st.maxL)}°  R ${Math.round(st.maxR)}°`);T_('gf',Math.max(0,-st.a/G).toFixed(2)+' g');
  const q=a=>`${(200+250*Math.sin(a/57.3)).toFixed(1)} ${(304-250*Math.cos(a/57.3)).toFixed(1)}`;$('mx').setAttribute('d',`M${q(-st.maxL)}A250 250 0 0 1 ${q(st.maxR)}`)}
 if(st.view===4){const lo=st.tyR<20,q=st.part,n=v=>v.toLocaleString('en-IN'),D={front:['Front tyre',st.tyF+' psi','Pressure is good'],rear:['Rear tyre',st.tyR.toFixed(0)+' psi',lo?'Losing air. Stop safely':'Pressure is good'],battery:['Battery',st.volt.toFixed(1)+' V',st.volt>13?'Charging':'Not charging'],fuel:['Fuel',st.fuel.toFixed(1)+' L',Math.round(st.fuel*st.ml)+' km to empty'],engine:['Engine',n(Math.round(rpm*20)*50)+' rpm',st.mil?'Warning. Have it checked':'Service in 1,514 km'],brakes:['ABS mode',absM[st.abs],'Hold OK to change']}[q];
  const h=D?`<div class="lb">${D[0]}</div><b>${D[1]}</b><small>${D[2]}</small>`:`<div class="lb">Odometer</div><b>${n(Math.floor(st.odo))} km</b><small>Trip A ${st.trip[0].toFixed(1)}</small><small>Trip B ${st.trip[1].toFixed(1)}</small><small>${st.ml.toFixed(0)} km/L</small>`;if(last.info!==h){last.info=h;$('info').innerHTML=h}
  const c=q+lo;if(last.chip!==c){last.chip=c;$('chips').querySelectorAll('button').forEach(b=>{b.className=(b.dataset.part===q?'on':'')+(lo&&b.dataset.part==='rear'?' bad':'')})}}
 if(st.view===6)video(moment());
 if(st.send&&$('sd')){const d=st.send.p>=1,w=st.send.mb?`Ride log and video, ${st.send.mb} MB`:'Ride log, no video this time';T_x('sd',d?'Ride is on your phone':'Sending the ride to your phone');T_x('sp',w+(d?'. Saved (simulated)':`. ${Math.round(st.send.p*100)}% over Wi-Fi`));{const b=S.querySelector('#ov [data-p=back]');if(b&&d){if(st.send.mb)b.textContent='Back: watch video';else b.remove()}}$('sb1').style.transform=`scaleX(${st.send.p})`}
 if(st.view===5){const t=tracks[st.track];T_('mt',t[0]);T_('ma',t[1]);T_('m1',mmss(st.mt));T_('m2',mmss(t[2]));T_('mn','Next: '+tracks[(st.track+1)%3][0]);$('mp').style.transform=`scaleX(${st.mt/t[2]})`;
  const pl=st.music?'pause':'play',vo=st.volT>0;if(last.pl!==pl){last.pl=pl;$('mpi').innerHTML=solid(I[pl]);T_('mpt',pl==='pause'?'Pause':'Play')}$('mv').classList.toggle('on',vo);T_('mvt',st.vol?`Volume ${st.vol*10}%`:'Muted');T_('mvh',vo?'◀\uFE0E ▶\uFE0E change it':'Hold OK to change');$('mvb').style.transform=`scaleX(${st.vol/10})`;
  let h='';for(let i=0;i<22;i++){const b=st.music&&!calm?6+46*Math.abs(Math.sin(T*2.3+i*.7)*Math.sin(T*1.1+i*1.9)):6;h+=`<rect x="${i*12}" y="${(58-b).toFixed(1)}" width="7" height="${b.toFixed(1)}" rx="3" fill="var(--g)"/>`}$('eq').innerHTML=h}
 // alerts
 const bL=blind(-1),bR=blind(1);$('eL').style.opacity=bL?1:0;$('eR').style.opacity=bR?1:0;
 let al=st.al;if(!al&&(bL||bR)&&st.view!==2)al={c:'a',t:`Vehicle on your ${bR?'right':'left'}`,s:'In your blind spot'};
 const ak=al?al.c+al.t+al.s:'';if(last.al!==ak){last.al=ak;const e=$('al');e.className=al?al.c:'';e.innerHTML=al?ic(I.warn,34)+`<div>${al.t}${al.s?`<small>${al.s}</small>`:''}</div>`:''}
 if(st.crash)T_x('ct',st.crash.sent?'Location sent to your emergency contact (simulated)':`Calling your emergency contact in ${Math.ceil(st.crash.t)} s`);
 const H=[[`Trip ${'AB'[st.tn]} ${st.trip[st.tn].toFixed(1)} km`,'OK: switch trip'],['Zoom '+(st.zoom+1),'OK: change zoom'],[(st.range?80:40)+' m range','OK: change range'],['Lean record','OK: reset'],['Look closer','OK: next part'],st.volT>0?['Volume','OK: done']:[st.music?'Playing':'Paused',st.music?'OK: pause':'OK: play'],[st.play?'Saved video':st.gb.toFixed(1)+' GB free',st.play?'OK: stop':st.rec?'OK: stop':'OK: record']][st.view];
 const sd=st.said&&st.view!==5?st.said:null;T_('h1',sd?sd.t:H[0]);T_('h2',sd?sd.s:H[1]);T_('h3',views[st.view][1]);T_('h4',st.call===2?'Back: end call':SMART&&st.view===6?'Hold OK: assist '+(st.smart?'off':'on'):st.volT>0?'Back: done':st.view===4&&st.part!=='all'?'Back: whole bike':st.view?'Back: ride':'◀\uFE0E ▶\uFE0E change');
 tail(T,blink,hz);
}
const range_={car:90,sign:48,cow:55,person:55};
// one moment of the ride, live or from the saved video. Everything drawn into the video comes from this.
const snap=()=>({s:st.s,v:st.v,lean:st.lean,gear:st.gear,limit:st.limit,ttc:st.ttc,smart:st.smart,lead:st.lead?{s:st.lead.s,v:st.lead.v,a:st.lead.a}:null,t:st.recT,at:Date.now(),odo:st.odo});
const moment=()=>{if(!st.play)return snap();const c=st.clip,f=clamp(st.play.t*10,0,c.length-1),a=c[f|0],b=c[Math.min(c.length-1,(f|0)+1)],k=b.s<a.s?0:f%1,m=(x,y)=>x+(y-x)*k;return{...a,s:m(a.s,b.s),v:m(a.v,b.v),lean:m(a.lean,b.lean),odo:m(a.odo,b.odo),t:m(a.t,b.t),lead:a.lead&&b.lead?{...a.lead,s:m(a.lead.s,b.lead.s)}:a.lead}};
const stopPlay=()=>{if(st.play){st.play=null;setAuto(true)}};
function video(o){const p=at(o.s),d=new Date(o.at),deg=(v,a,b)=>Math.abs(v).toFixed(4)+'° '+(v<0?b:a);
 T_('v1a',st.play?`▶\uFE0E Saved video ${mmss(o.t)}`:st.rec?`● Recording ${mmss(o.t)}`:'Ready to record');$('v1a').style.color=st.rec&&!st.play?'#ff6b61':'';
 T_('v1b',d.toLocaleDateString([],{day:'numeric',month:'short',year:'numeric'})+', '+d.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}));T_('v1c',deg(13-p.y/111320,'N','S')+', '+deg(77+p.x/108470,'E','W'));
 T_('v1d','Elevation '+Math.round(elev(o.s))+' m');const l=Math.round(o.lean);T_('v2a',String(Math.round(o.v*3.6)));T_('v2b',`Gear ${o.gear}, ${Math.abs(l)<2?'upright':'lean '+Math.abs(l)+'° '+(l>0?'right':'left')}`);
 drawMap(mm,300,300,150,196,1.15,o.s,1.7);const a=-p.h-Math.PI/2;$('mn1').style.transform=`translate(${(Math.cos(a)*65).toFixed(1)}px,${(Math.sin(a)*65).toFixed(1)}px)`;assist(o)}
function assist(o){let h='',s='';if(o.smart){
  const used=[];for(const f of(st.found||[]).sort((a,b)=>a.q.s-b.q.s)){const q=f.q,d=Math.round(q.type==='car'?(o.lead.s-3.1-o.s):q.s-o.s-.6);if(d<1||d>range_[q.type])continue;
   const c=q.type==='car'?(o.ttc<2.6?'#ff3b30':d<o.v*1?'#ffc107':'#7bf06a'):q.type==='sign'?'#6fc3ff':'#ffc107',p=4,x=f.x-p,y=f.y-p,w=Math.max(16,f.w+2*p),e=Math.max(16,f.h+2*p),k=Math.min(14,w/3,e/3);
   const n=q.type==='sign'?(q.kind==='limit'?q.v+' sign,':'Bend sign,'):names[q.type],t=`${n} ${d} m`,lw=t.length*7.6+14,lx=clamp(x+w/2-lw/2,4,544-lw),y1=y>30?y-27:Math.min(y+e+5,318);let ly=y1;while(used.some(u=>Math.abs(u[1]-ly)<23&&u[0]<lx+lw&&lx<u[0]+u[2])&&ly>24)ly-=24;used.push([lx,ly,lw]);
   h+=`<path d="M${x} ${y+k}V${y}H${x+k}M${x+w-k} ${y}H${x+w}V${y+k}M${x+w} ${y+e-k}V${y+e}H${x+w-k}M${x+k} ${y+e}H${x}V${y+e-k}" fill="none" stroke="${c}" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"/><rect x="${lx}" y="${ly}" width="${lw}" height="22" rx="7" fill="#000c"/><text x="${lx+lw/2}" y="${ly+16}" text-anchor="middle" font-size="14" font-weight="600" fill="${c}">${t}</text>`}
  const over=o.limit&&o.v*3.6>o.limit+4,b=things.find(q=>q.kind==='bend'&&q.s-o.s<45&&q.end>o.s);
  if(b)s+=`<svg width="66" height="62" viewBox="0 0 66 62"><path d="M33 5 61 56H5z" fill="#fff" stroke="#d01820" stroke-width="7" stroke-linejoin="round"/><g ${b.r?'':'transform="translate(66 0) scale(-1 1)"'}><path d="M28 50V35h8" fill="none" stroke="#111" stroke-width="5"/><path d="M35 27l9 8-9 8z" fill="#111"/></g></svg>`;
  if(o.limit)s+=`<div class="lim${over?' over':''}">${o.limit}</div>${over?'<b>Slow down</b>':''}`}
 if(last.det!==h){last.det=h;$('det').innerHTML=h}if(last.sg!==s){last.sg=s;$('sg').innerHTML=s}}
const T_x=(i,v)=>{const e=$(i);if(e&&e.textContent!==v)e.textContent=v};
function tail(T,blink,hz){
 const br=st.a<-.9||st.hard||st.stop>0||st.brk,fl=st.ess&&(calm||(T*4%1)<.5),m=st.ess?(fl?2:0):br?2:1;st.lit=m===2;
 const l=hz||st.sig<0,r=hz||st.sig>0,k=[m,l&&blink,r&&blink,l,r].join();
 if(last.tail!==k){last.tail=k;[...$('tail').children].forEach((e,i)=>{let c=m===2?'#ff2b22':m?'#7a1512':'#2a0b0b';if(i<6&&l)c=blink?'#ffa100':'#2f1f05';if(i>17&&r)c=blink?'#ffa100':'#2f1f05';e.style.background=c;e.style.boxShadow=c==='#ff2b22'||c==='#ffa100'?`0 0 10px ${c}`:''});S.querySelectorAll('.tl').forEach(e=>e.setAttribute('fill',m===2?'#ff2b22':'#a32420'))}
 T_('tailt',st.ess?'Emergency pattern: fast flashing':hz?'Hazard lights':br?'Brake light':st.sig?'Turn signal':'Running light');
}
const mc=$('mc').getContext('2d'),mm=$('mm').getContext('2d');
// heading-up map around the bike, drawn into any canvas
function drawMap(x,W,H,cx,cy,z,s,wide=1){
 const c=col(),p=at(s);x.setTransform(1,0,0,1,0,0);x.fillStyle=c.land;x.fillRect(0,0,W,H);
 x.translate(cx,cy);x.scale(z,z);x.rotate(-p.h);x.translate(-p.x,-p.y);x.lineCap=x.lineJoin='round';
 const far=Math.hypot(W,H)*.75/z,see=(a,b,r)=>Math.hypot(a-p.x,b-p.y)<far+r;
 for(const b of blobs)if(see(b.x,b.y,b.r)){x.fillStyle=b.w?c.water:c.wood;x.beginPath();x.ellipse(b.x,b.y,b.r,b.r*b.e,b.o,0,7);x.fill()}
 x.strokeStyle=c.st;for(const r of cross){const q=at(r.s);if(!see(q.x,q.y,250))continue;const u=Math.cos(q.h),w=Math.sin(q.h);x.lineWidth=r.w*wide;x.beginPath();x.moveTo(q.x+u*r.l*r.a,q.y+w*r.l*r.a);x.quadraticCurveTo(q.x,q.y,q.x+u*r.l*r.b+w*50*r.b,q.y+w*r.l*r.b-u*50*r.b);x.stroke()}
 // junctions continue straight past the turn
 for(const t of turns){const q=at(t.s);x.lineWidth=11*wide;x.beginPath();x.moveTo(q.x,q.y);x.lineTo(q.x+Math.sin(q.h)*330,q.y-Math.cos(q.h)*330);x.stroke()}
 const i=s/DS|0,i0=Math.max(0,i-70),i1=Math.min(P.length-1,i+230);
 x.strokeStyle=c.st;x.lineWidth=14*wide;x.beginPath();for(let j=i0;j<=i1;j++)x.lineTo(P[j].x,P[j].y);x.stroke();
 x.strokeStyle=c.g;x.lineWidth=8*wide;x.beginPath();x.moveTo(p.x,p.y);for(let j=i+1;j<=i1;j++)x.lineTo(P[j].x,P[j].y);x.stroke();
}
function map(){
 drawMap(mc,900,760,450,590,[1.5,1.05,2.2][st.zoom],st.s);
 const n=st.nt,left=L-60-st.s;if(n){const q=Math.max(0,n.s-st.s);T_('nd',q<15?'Now':q>=995?(q/1000).toFixed(1)+' km':Math.round(q/10)*10+' m');T_('ns',n.n);$('tna').style.transform=n.r?'':'scaleX(-1)'}else{T_('nd',(left/1000).toFixed(1)+' km');T_('ns','Destination ahead')}
 T_('eta',`${(left/1000).toFixed(1)} km · ${Math.max(1,Math.round(left/13/60))} min left`);
}
function radar(){
 const R=st.range?80:40,k=240/R;let h='';for(const c of st.cars){const y=96-c.y*k,cl=Math.max(24,Math.min(62,4.2*k)),w=st.range?26:40,b=c.lane&&c.y>-16;if(y>400)continue;h+=`<g transform="translate(${174+c.lane*88} ${y.toFixed(1)})"><rect x="${-w/2}" width="${w}" height="${cl}" rx="9" fill="${b?'#ffb300':c.y>-14?'var(--rd)':'var(--dim)'}"/><rect x="${-w/2+5}" y="${cl*.24}" width="${w-10}" height="${cl*.2}" rx="3" fill="var(--card)" opacity=".75"/></g>`}$('cars').innerHTML=h;
 if(!calm)$('ln').style.strokeDashoffset=-(st.odo*6000%30);S.querySelectorAll('.rl').forEach((e,i)=>{const t=Math.round(R*(i+1)/3)+' m';if(e.textContent!==t)e.textContent=t});
 const n=near();T_('rd',n?Math.round(-n.y)+' m':'Clear');T_('rc',n?(n.dv>.5?`Closing at ${Math.round(n.dv*3.6)} km/h`:'Keeping distance'):'');
 for(const[i,l]of[['bl',-1],['br',1]]){const b=blind(l);T_(i,b?'Vehicle':'Clear');$(i).style.color=b?'var(--am)':'var(--g)'}
}
// ---------- controls ----------
S.addEventListener('click',e=>{const mb=e.target.closest('[data-m]');if(mb){if(free())music[mb.dataset.m]();return}const p=e.target.closest('[data-p]'),n=e.target.closest('[data-v]');const c=e.target.closest('[data-part]');if(p)press[p.dataset.p]();else if(c){const q=c.dataset.part;if(q==='brakes'&&st.part===q)press.hold();else st.part=st.part===q?'all':q}else if(n)setView(+n.dataset.v);else if($('full').classList.contains('on')&&!st.crash&&!st.send&&st.call!==1){const f=S.getBoundingClientRect(),r=f.height>f.width;const q=r?(e.clientY-f.top)/f.height:(e.clientX-f.left)/f.width;if(q<.3)press.left();else if(q>.7)press.right();else press.ok()}});
// handlebar buttons: a short press and a 0.6 second hold, with the mouse, a finger or the keyboard
const keys={};
for(const[id,key,tap,long]of[['bL','ArrowLeft',press.left,()=>press.holdSide(-1)],['bR','ArrowRight',press.right,()=>press.holdSide(1)],['bOK','Enter',press.ok,press.hold]]){
 let h=0,t=0;const b=$(id),down=()=>{h=0;clearTimeout(t);t=setTimeout(()=>{h=1;long()},600)},up=()=>clearTimeout(t),end=()=>{up();if(h){h=0;return}tap()};keys[key]={down,end,up};
 b.addEventListener('pointerdown',down);for(const n of['pointerup','pointercancel','pointerleave'])b.addEventListener(n,up);b.addEventListener('contextmenu',e=>e.preventDefault());b.onclick=end}
$('bBK').onclick=press.back;
const hold=(b,k)=>{const d=e=>{if(st.crash||st.send)return;st.play=null;setAuto(false);st[k]=1},u=()=>{st[k]=0};b.addEventListener('pointerdown',e=>{try{b.setPointerCapture(e.pointerId)}catch{}d()});for(const n of['pointerup','pointercancel','lostpointercapture','blur'])b.addEventListener(n,u);b.addEventListener('contextmenu',e=>e.preventDefault());b.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter')d()});b.addEventListener('keyup',u)};
hold($('thr'),'thr');hold($('brk'),'brk');
$('auto').onclick=()=>setAuto(!st.auto);
const sig=v=>{st.man=st.man===v?0:v;$('iL').setAttribute('aria-pressed',st.man<0);$('iR').setAttribute('aria-pressed',st.man>0)};$('iL').onclick=()=>sig(-1);$('iR').onclick=()=>sig(1);
$('hb').onclick=()=>{st.beam^=1;$('hb').setAttribute('aria-pressed',!!st.beam)};
$('ev').onclick=e=>{const b=e.target.closest('[data-e]');if(b)ev[b.dataset.e]()};
$('theme').onclick=()=>{$('theme').textContent=document.documentElement.classList.toggle('day')?'Night theme':'Day theme'};
addEventListener('keydown',e=>{if(e.target.closest?.('button')&&(e.key===' '||e.key==='Enter'))return;const k=keys[e.key];if(k){e.preventDefault();if(!e.repeat){k.on=1;k.down()}}if(e.key==='Backspace'){e.preventDefault();press.back()}if(e.key==='Escape')full(false)});
addEventListener('keyup',e=>{const k=keys[e.key];if(k?.on){k.on=0;k.end()}});addEventListener('blur',()=>{for(const k of Object.values(keys)){k.on=0;k.up()}});
const fit=()=>{const F=$('full');scaleNow=F.classList.contains('on')?Math.max(innerWidth,innerHeight)/800:$('glass').clientWidth/800;if(F.classList.contains('on')){const w=innerWidth,h=innerHeight,r=h>w,k=r?Math.min(h/800,w/480):Math.min(w/800,h/480);S.style.transform=r?`translate(${(w+480*k)/2}px,${(h-800*k)/2}px) rotate(90deg) scale(${k})`:`translate(${(w-800*k)/2}px,${(h-480*k)/2}px) scale(${k})`}else S.style.transform=`scale(${$('glass').clientWidth/800})`};
const full=b=>{$('full').classList.toggle('on',b);(b?$('full'):$('glass')).append(S);document.body.style.overflow=b?'hidden':'';fit()};
$('fs').onclick=()=>full(true);$('exit').onclick=()=>full(false);
const sizeRO=new ResizeObserver(fit);sizeRO.observe($('glass'));addEventListener('resize',fit);

setView(0);boot();fit();st.s=120;
setTimeout(start3D,400);
let DT=0,t0=performance.now();const loop=t=>{const dt=DT=Math.min(.05,Math.max(0,(t-t0)/1000));t0=t;step(dt,t/1000);draw(t/1000);requestAnimationFrame(loop)};requestAnimationFrame(loop);
window.beecluster={get B(){return B},st,ev,press,setView,step,draw};
}
