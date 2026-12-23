#!/usr/bin/env node
/*
 * Checks the EMI filter engine (assets/js/emi-filter-engine.js) against ngspice.
 *   node tools/emi-filter/check.js
 * Needs ngspice on the PATH (apt install ngspice). For a few filter setups:
 *   1. AC: |V| at the AN receiver ports for a 1 A DM current at the load
 *   2. Transient: hot-plug of the input, V(op,on) at the load
 * The TVS is exported as a B source with the engine's own I-V equation, so
 * ngspice solves the same nonlinear circuit.
 */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const E = require('../../assets/js/emi-filter-engine.js');

function ngspice(net, outName) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'emi-'));
  const f = path.join(dir, 'c.cir'), o = path.join(dir, 'out.txt');
  fs.writeFileSync(f, net.replace(/OUTFILE/g, o));
  cp.execFileSync('ngspice', ['-b', f], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 });
  return fs.readFileSync(o, 'utf8').split('\n').map(l => l.trim().split(/\s+/).map(Number)).filter(r => r.length >= 2 && r.every(isFinite));
}

const variants = [
  ['defaults', {}],
  ['CMC off', { 'cmc.en': false }],
  ['local return, X after, L2 on', { 'lisn.ret': 'local', 'cx.pos': 'out', 'l2.en': true }],
  ['no cable, no Cd, pi off', { 'cab.en': false, 'cd.en': false, 'pi.en': false }],
  ['TVS on, 13.5 V (off state)', { 'tvs.en': true }],
  ['TVS on, 30 V (clamping)', { 'tvs.en': true, 'src.vin': 30 }],
  ['bidirectional TVS, 30 V', { 'tvs.en': true, 'tvs.dir': 'bi', 'src.vin': 30, 'cmc.en': false }]
];
let worstAc = 0, worstTr = 0;
for (const [name, over] of variants) {
  const P = Object.assign(E.defaults(), over);
  E.resolveLoad(P);
  const pr = E.prepare(P), ckt = pr.real, two = P['lisn.ret'] !== 'local';
  const on = ckt.names[ckt.node('on')] || '0';

  // ---- AC: 1 A DM current at the load, and 1 V CM behind the switch node capacitance
  const op = ckt.names[ckt.node('op')] || '0';
  const acNet = (src, probe) => {
    let net = E.spice(P, { ac: true }).replace(/^\.end$/m, '').replace(/^Idm .*$/m, src);
    net = net.replace(/^Vbat bat 0 (\S+) Rser=(\S+)/m, 'Vbat batv 0 $1\nRbat batv bat $2');
    return net + `.ac dec 20 10k 108Meg\n.control\nrun\nlet res = ${probe}\nwrdata OUTFILE res\n.endc\n.end\n`;
  };
  const dmProbe = two ? 'mag((v(mp)-v(mn))/2)' : 'mag(v(mp))', cmProbe = two ? 'mag((v(mp)+v(mn))/2)' : 'mag(v(mp))';
  const rd = ngspice(acNet(`Idm ${op} ${on} AC 1`, dmProbe));
  // CM: a 1 V source behind a second copy of Cpar; the engine's Norton source is the same thing
  const rc = ngspice(acNet(`Vsw sw ${on} AC 1\nCsw sw 0 ${P['ld.cpar']}`, cmProbe));
  const fr = new Float64Array(rd.map(r => r[0]));
  // the engine stamps its Norton source in parallel with the existing Cpar, so add one more Cpar for CM
  const P2 = Object.assign({}, P, { 'ld.cpar': 2 * P['ld.cpar'] });
  const sw = E.sweepRun(P, { real: ckt }, fr).real;
  const ckt2 = E.buildCircuit(P2, { dc: pr.dc });
  const sw2 = E.sweepRun(P, { real: ckt2 }, fr).real; // Norton jωCpar with the old Cpar value, total cap 2·Cpar
  let maxd = 0, at = '', maxc = 0, atc = '';
  rd.forEach((r, i) => { const d = Math.abs(20 * Math.log10(sw.dm[i] / r[1])); if (d > maxd) { maxd = d; at = (r[0] / 1e6).toFixed(3); } });
  rc.forEach((r, i) => { const d = Math.abs(20 * Math.log10(sw2.cm[i] / r[1])); if (d > maxc) { maxc = d; atc = (r[0] / 1e6).toFixed(3); } });
  worstAc = Math.max(worstAc, maxd, maxc);
  console.log(`AC   ${name.padEnd(30)} ${rd.length} pts  DM max diff ${maxd.toFixed(4)} dB @ ${at} MHz,  CM max diff ${maxc.toFixed(4)} dB @ ${atc} MHz`);

  // ---- Transient: hot-plug
  const sc = E.scenarioA(Object.assign({}, P, { 'ts.amode': 'hotplug' }));
  const tr = E.transient(P, ckt, pr.dc, sc, [{ id: 'v', kind: 'v', a: 'op', b: 'on' }], 500);
  let t = E.spice(P, {}).split('\n').filter(l => !/^(Idm|Vsw|Cpar|Rload|\.tran|\.options|\.end|\*)/.test(l)).join('\n');
  t = t.replace(/^Vbat bat 0 (\S+) Rser=(\S+)/m, `Vbat batv 0 PWL(0 0 ${sc.t0} 0 ${sc.t0 + P['ts.atr']} ${P['src.vin']})\nRbat batv bat $2`);
  if (P['ld.cpar'] > 0) t += `\nCpar ${on} 0 ${P['ld.cpar']}`;
  t += `\nRload ${op} ${on} ${P['src.vin'] / P['ld.i']}\n.options method=gear reltol=1e-6\n.tran 2n ${sc.tEnd} 0 5n uic\n.control\nrun\nlinearize\nwrdata OUTFILE v(${op})-v(${on})\n.endc\n.end\n`;
  const tr2 = ngspice(t);
  let pkS = -Infinity, md = 0;
  console.log('   ends: engine', tr.series.v.max[tr.t.length-1].toFixed(3), 'ngspice', tr2[tr2.length-1][1].toFixed(3), 'n', tr2.length);
  tr2.forEach(r => { pkS = Math.max(pkS, r[1]); });
  let j = 0;
  for (let q = 0; q < tr.t.length; q++) {
    while (j < tr2.length - 1 && tr2[j][0] < tr.t[q]) j++;
    const e = (tr.series.v.min[q] + tr.series.v.max[q]) / 2;
    md = Math.max(md, Math.abs(e - tr2[j][1]));
  }
  worstTr = Math.max(worstTr, Math.abs(tr.series.v.peak - pkS));
  console.log(`TRAN ${name.padEnd(30)} peak engine ${tr.series.v.peak.toFixed(3)} V, ngspice ${pkS.toFixed(3)} V, worst point diff ${md.toFixed(3)} V`);
}
console.log(`worst AC difference ${worstAc.toFixed(4)} dB, worst transient peak difference ${worstTr.toFixed(3)} V`);
