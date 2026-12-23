/*
 * EMI filter simulator: circuit engine.
 *
 * Used by assets/js/emi-filter-sim.js (the page) and, when the browser allows
 * it, run inside a Web Worker so the page never stalls while it computes.
 * It also loads in Node (module.exports) for tools/emi-filter/check.js, which
 * compares it with ngspice.
 *
 * What it does:
 *   - builds the netlist  battery - CISPR 25 AN (LISN) - cable - CMC block
 *     (X cap, choke, Y caps) - pi filter - switching load, from the parameters
 *   - DC operating point (for capacitor DC-bias and inductor saturation derating)
 *   - AC modified nodal analysis at every switching harmonic (the spectrum the
 *     LISN sees) and on a log sweep (insertion loss, output impedance)
 *   - transient analysis (Gear-2 / BDF2, like SPICE's "method=gear") for the
 *     input transient and the load disconnect
 *   - a CISPR 25 receiver estimate and limit check
 *   - a SPICE netlist of the same circuit
 *
 * Every element is one of: series R-L-C branch ('Z'), coupled pair of
 * windings with resistance ('M'), current source ('J'), load resistor ('RL').
 */
(function (root) {
  'use strict';

  var TWO_PI = 2 * Math.PI;

  /* ------------------------------------------------------------------ */
  /* Parameters                                                          */
  /* ------------------------------------------------------------------ */

  // type: num (default) | bool | select. unit is shown after the value.
  // log: slider is logarithmic. min/max bound the slider and the input.
  var PARAMS = [
    // Input supply
    { id: 'src.vin', blk: 'src', label: 'Input voltage', unit: 'V', def: 13.5, min: 1, max: 100, help: 'DC battery / bench supply voltage.' },
    { id: 'src.rs', blk: 'src', label: 'Source resistance', unit: 'Ω', def: 0.01, min: 0.001, max: 2, log: 1, help: 'Battery internal resistance.' },
    { id: 'src.ls', blk: 'src', label: 'Supply lead inductance', unit: 'H', def: 0.5e-6, min: 0, max: 20e-6, help: 'Battery to AN wiring. Damped by the AN 1 µF capacitor.' },

    // CISPR 25 artificial network (LISN)
    { id: 'lisn.l', blk: 'lisn', label: 'AN inductance', unit: 'H', def: 5e-6, min: 1e-6, max: 100e-6, log: 1, help: 'CISPR 25 uses 5 µH.' },
    { id: 'lisn.rl', blk: 'lisn', label: 'AN inductor resistance', unit: 'Ω', def: 0.005, min: 0, max: 1 },
    { id: 'lisn.cs', blk: 'lisn', label: 'Supply-side capacitor', unit: 'F', def: 1e-6, min: 0.01e-6, max: 100e-6, log: 1, help: 'CISPR 25: 1 µF.' },
    { id: 'lisn.cm', blk: 'lisn', label: 'Coupling capacitor', unit: 'F', def: 0.1e-6, min: 1e-9, max: 10e-6, log: 1, help: 'CISPR 25: 0.1 µF to the receiver port.' },
    { id: 'lisn.rm', blk: 'lisn', label: 'Receiver input', unit: 'Ω', def: 50, min: 1, max: 1000, log: 1 },
    { id: 'lisn.rb', blk: 'lisn', label: 'Port bleed resistor', unit: 'Ω', def: 1000, min: 50, max: 1e6, log: 1 },
    { id: 'lisn.ret', blk: 'lisn', type: 'select', label: 'Return line', def: 'an', options: [['an', 'Through its own AN (remote ground)'], ['local', 'Grounded at the EUT (one AN)']], help: 'CISPR 25 uses two ANs when the EUT return is a wire to the battery.' },

    // Cable between AN and EUT
    { id: 'cab.en', blk: 'cab', type: 'bool', label: 'Cable', def: true },
    { id: 'cab.r', blk: 'cab', label: 'Resistance per wire', unit: 'Ω', def: 0.01, min: 0, max: 1 },
    { id: 'cab.l', blk: 'cab', label: 'Inductance per wire', unit: 'H', def: 0.25e-6, min: 0, max: 5e-6, help: 'About 1 µH/m for a wire 50 mm over the ground plane.' },
    { id: 'cab.k', blk: 'cab', label: 'Coupling +/− wires', unit: '', def: 0.4, min: 0, max: 0.99, help: 'Twisted pair is about 0.6–0.9, separate wires 0.2–0.5.' },
    { id: 'cab.cg', blk: 'cab', label: 'Capacitance to chassis per wire', unit: 'F', def: 20e-12, min: 0, max: 500e-12 },
    { id: 'cab.cll', blk: 'cab', label: 'Capacitance between wires', unit: 'F', def: 15e-12, min: 0, max: 500e-12 },

    // TVS diode across the input (EUT side of the cable, before the CMC filter)
    { id: 'tvs.en', blk: 'tvs', type: 'bool', label: 'TVS diode', def: false },
    { id: 'tvs.dir', blk: 'tvs', type: 'select', label: 'Type', def: 'uni', options: [['uni', 'Unidirectional (conducts forward on reverse polarity)'], ['bi', 'Bidirectional']] },
    { id: 'tvs.vrwm', blk: 'tvs', label: 'Stand-off voltage VRWM', unit: 'V', def: 24, min: 3, max: 600, log: 1, help: 'Highest voltage it stays off at. Must be above the highest normal input voltage.' },
    { id: 'tvs.vbr', blk: 'tvs', label: 'Breakdown voltage VBR', unit: 'V', def: 26.7, min: 3, max: 700, log: 1, help: 'Where it starts to conduct (datasheet VBR at 1 mA).' },
    { id: 'tvs.vc', blk: 'tvs', label: 'Clamping voltage VC at IPP', unit: 'V', def: 38.9, min: 4, max: 1000, log: 1 },
    { id: 'tvs.ipp', blk: 'tvs', label: 'Peak pulse current IPP', unit: 'A', def: 15.4, min: 0.1, max: 1000, log: 1, help: 'With VC this sets the dynamic resistance (VC − VBR) / IPP.' },
    { id: 'tvs.ppk', blk: 'tvs', label: 'Peak pulse power rating', unit: 'W', def: 600, min: 10, max: 100000, log: 1, help: 'Datasheet rating for a 10/1000 µs pulse. Longer pulses need derating.' },
    { id: 'tvs.cj', blk: 'tvs', label: 'Junction capacitance', unit: 'F', def: 500e-12, min: 0, max: 50e-9, help: 'At the stand-off voltage.' },
    { id: 'tvs.esl', blk: 'tvs', label: 'Lead / trace inductance', unit: 'H', def: 2e-9, min: 0, max: 100e-9, help: 'Package and trace inductance in series. It adds V = L·di/dt to the clamp.' },

    // Common mode choke block
    { id: 'cmc.en', blk: 'cmc', type: 'bool', label: 'CMC filter', def: true },
    { id: 'cmc.l', blk: 'cmc', label: 'Inductance per winding', unit: 'H', def: 470e-6, min: 1e-6, max: 50e-3, log: 1 },
    { id: 'cmc.k', blk: 'cmc', label: 'Coupling coefficient K', unit: '', def: 0.995, min: 0.9, max: 0.99995, help: 'Leakage (DM) inductance per winding is (1 − K)·L.' },
    { id: 'cmc.rdc', blk: 'cmc', label: 'DC resistance per winding', unit: 'Ω', def: 0.02, min: 0, max: 2 },
    { id: 'cmc.sfr', blk: 'cmc', label: 'Self resonant frequency (CM)', unit: 'Hz', def: 6e6, min: 0.1e6, max: 500e6, log: 1, help: 'Sets the winding capacitance.' },
    { id: 'cmc.zpk', blk: 'cmc', label: 'CM impedance peak (core loss)', unit: 'Ω', def: 5000, min: 10, max: 1e6, log: 1, help: 'Datasheet |Z| at the SFR. Sets the core loss resistance.' },
    { id: 'cmc.ciw', blk: 'cmc', label: 'Inter-winding capacitance', unit: 'F', def: 5e-12, min: 0, max: 200e-12 },
    { id: 'cmc.irated', blk: 'cmc', label: 'Rated current', unit: 'A', def: 5, min: 0.1, max: 100, log: 1 },
    { id: 'cmc.vrated', blk: 'cmc', label: 'Rated voltage', unit: 'V', def: 80, min: 1, max: 1000, log: 1 },

    { id: 'cx.en', blk: 'cx', type: 'bool', label: 'X capacitor', def: true },
    { id: 'cx.pos', blk: 'cx', type: 'select', label: 'Position', def: 'in', options: [['in', 'Before the choke (line side)'], ['out', 'After the choke (filter side)']] },
    { id: 'cx.c', blk: 'cx', label: 'Capacitance', unit: 'F', def: 1e-6, min: 1e-9, max: 100e-6, log: 1 },
    { id: 'cx.esr', blk: 'cx', label: 'ESR', unit: 'Ω', def: 0.005, min: 0, max: 5 },
    { id: 'cx.esl', blk: 'cx', label: 'ESL', unit: 'H', def: 1e-9, min: 0, max: 50e-9 },
    { id: 'cx.vr', blk: 'cx', label: 'Rated voltage', unit: 'V', def: 100, min: 1, max: 2000, log: 1 },
    { id: 'cx.der', blk: 'cx', label: 'Voltage derating (max use)', unit: '%', def: 50, min: 10, max: 100, help: 'Highest share of the rated voltage you allow.' },
    { id: 'cx.bias', blk: 'cx', label: 'DC-bias loss at rated V', unit: '%', def: 60, min: 0, max: 95, help: 'Capacitance lost at the rated voltage (X7R MLCC ≈ 50–80 %, C0G/film/electrolytic ≈ 0).' },
    { id: 'cx.irip', blk: 'cx', label: 'Ripple current rating', unit: 'A', def: 2, min: 0.01, max: 50, log: 1 },

    { id: 'cy.en', blk: 'cy', type: 'bool', label: 'Y capacitors', def: true },
    { id: 'cy.c', blk: 'cy', label: 'Capacitance (each)', unit: 'F', def: 4.7e-9, min: 10e-12, max: 1e-6, log: 1 },
    { id: 'cy.esr', blk: 'cy', label: 'ESR', unit: 'Ω', def: 0.05, min: 0, max: 5 },
    { id: 'cy.esl', blk: 'cy', label: 'ESL (incl. via to chassis)', unit: 'H', def: 1.5e-9, min: 0, max: 50e-9 },
    { id: 'cy.vr', blk: 'cy', label: 'Rated voltage', unit: 'V', def: 100, min: 1, max: 5000, log: 1 },
    { id: 'cy.der', blk: 'cy', label: 'Voltage derating (max use)', unit: '%', def: 50, min: 10, max: 100 },
    { id: 'cy.bias', blk: 'cy', label: 'DC-bias loss at rated V', unit: '%', def: 10, min: 0, max: 95 },
    { id: 'cy.irip', blk: 'cy', label: 'Ripple current rating', unit: 'A', def: 0.5, min: 0.01, max: 50, log: 1 },

    // Pi filter
    { id: 'pi.en', blk: 'pi', type: 'bool', label: 'Pi filter', def: true },
    { id: 'pi.cst', blk: 'pi', label: 'Stray capacitance across the filter', unit: 'F', def: 0.1e-12, min: 0, max: 10e-12, help: 'Layout coupling from the filter input (CMC input) to the load side, per line. This is what limits real high-frequency attenuation; 0 = perfect layout.' },
    { id: 'c1.en', blk: 'c1', type: 'bool', label: 'C1 (input)', def: true },
    { id: 'c1.c', blk: 'c1', label: 'Capacitance', unit: 'F', def: 10e-6, min: 1e-9, max: 1e-3, log: 1 },
    { id: 'c1.esr', blk: 'c1', label: 'ESR', unit: 'Ω', def: 0.003, min: 0, max: 5 },
    { id: 'c1.esl', blk: 'c1', label: 'ESL', unit: 'H', def: 0.8e-9, min: 0, max: 50e-9 },
    { id: 'c1.vr', blk: 'c1', label: 'Rated voltage', unit: 'V', def: 50, min: 1, max: 2000, log: 1 },
    { id: 'c1.der', blk: 'c1', label: 'Voltage derating (max use)', unit: '%', def: 50, min: 10, max: 100 },
    { id: 'c1.bias', blk: 'c1', label: 'DC-bias loss at rated V', unit: '%', def: 60, min: 0, max: 95 },
    { id: 'c1.irip', blk: 'c1', label: 'Ripple current rating', unit: 'A', def: 3, min: 0.01, max: 50, log: 1 },

    { id: 'l1.en', blk: 'l1', type: 'bool', label: 'L (+ line)', def: true },
    { id: 'l1.l', blk: 'l1', label: 'Inductance', unit: 'H', def: 4.7e-6, min: 0.01e-6, max: 10e-3, log: 1 },
    { id: 'l1.rdc', blk: 'l1', label: 'DC resistance', unit: 'Ω', def: 0.015, min: 0, max: 2 },
    { id: 'l1.isat', blk: 'l1', label: 'Saturation current (−30 %)', unit: 'A', def: 6, min: 0.05, max: 100, log: 1 },
    { id: 'l1.irated', blk: 'l1', label: 'Rated (thermal) current', unit: 'A', def: 5, min: 0.05, max: 100, log: 1 },
    { id: 'l1.sfr', blk: 'l1', label: 'Self resonant frequency', unit: 'Hz', def: 60e6, min: 0.1e6, max: 2e9, log: 1 },
    { id: 'l1.zpk', blk: 'l1', label: 'Impedance peak at SFR', unit: 'Ω', def: 2000, min: 10, max: 1e6, log: 1 },

    { id: 'l2.en', blk: 'l2', type: 'bool', label: 'L (− line)', def: false },
    { id: 'l2.l', blk: 'l2', label: 'Inductance', unit: 'H', def: 4.7e-6, min: 0.01e-6, max: 10e-3, log: 1 },
    { id: 'l2.rdc', blk: 'l2', label: 'DC resistance', unit: 'Ω', def: 0.015, min: 0, max: 2 },
    { id: 'l2.isat', blk: 'l2', label: 'Saturation current (−30 %)', unit: 'A', def: 6, min: 0.05, max: 100, log: 1 },
    { id: 'l2.irated', blk: 'l2', label: 'Rated (thermal) current', unit: 'A', def: 5, min: 0.05, max: 100, log: 1 },
    { id: 'l2.sfr', blk: 'l2', label: 'Self resonant frequency', unit: 'Hz', def: 60e6, min: 0.1e6, max: 2e9, log: 1 },
    { id: 'l2.zpk', blk: 'l2', label: 'Impedance peak at SFR', unit: 'Ω', def: 2000, min: 10, max: 1e6, log: 1 },

    { id: 'c2.en', blk: 'c2', type: 'bool', label: 'C2 (output)', def: true },
    { id: 'c2.c', blk: 'c2', label: 'Capacitance', unit: 'F', def: 10e-6, min: 1e-9, max: 1e-3, log: 1 },
    { id: 'c2.esr', blk: 'c2', label: 'ESR', unit: 'Ω', def: 0.003, min: 0, max: 5 },
    { id: 'c2.esl', blk: 'c2', label: 'ESL', unit: 'H', def: 0.8e-9, min: 0, max: 50e-9 },
    { id: 'c2.vr', blk: 'c2', label: 'Rated voltage', unit: 'V', def: 50, min: 1, max: 2000, log: 1 },
    { id: 'c2.der', blk: 'c2', label: 'Voltage derating (max use)', unit: '%', def: 50, min: 10, max: 100 },
    { id: 'c2.bias', blk: 'c2', label: 'DC-bias loss at rated V', unit: '%', def: 60, min: 0, max: 95 },
    { id: 'c2.irip', blk: 'c2', label: 'Ripple current rating', unit: 'A', def: 3, min: 0.01, max: 50, log: 1 },

    { id: 'cd.en', blk: 'cd', type: 'bool', label: 'Cd (damping bulk cap)', def: true },
    { id: 'cd.c', blk: 'cd', label: 'Capacitance', unit: 'F', def: 47e-6, min: 0.1e-6, max: 10e-3, log: 1 },
    { id: 'cd.esr', blk: 'cd', label: 'ESR (damping)', unit: 'Ω', def: 0.3, min: 0, max: 10, help: 'Best damping near √(L / C2).' },
    { id: 'cd.esl', blk: 'cd', label: 'ESL', unit: 'H', def: 5e-9, min: 0, max: 100e-9 },
    { id: 'cd.vr', blk: 'cd', label: 'Rated voltage', unit: 'V', def: 50, min: 1, max: 2000, log: 1 },
    { id: 'cd.der', blk: 'cd', label: 'Voltage derating (max use)', unit: '%', def: 80, min: 10, max: 100 },
    { id: 'cd.bias', blk: 'cd', label: 'DC-bias loss at rated V', unit: '%', def: 0, min: 0, max: 95 },
    { id: 'cd.irip', blk: 'cd', label: 'Ripple current rating', unit: 'A', def: 0.6, min: 0.01, max: 50, log: 1 },

    // Switching load
    { id: 'ld.mode', blk: 'ld', type: 'select', label: 'Load given as', def: 'out', options: [['out', 'Vout and Iout (buck)'], ['in', 'Input current and duty']], help: 'Output: the input current and duty cycle are worked out from Vout, Iout and the efficiency, the same way as the playground above. Input: type them yourself.' },
    { id: 'ld.vo', blk: 'ld', label: 'Output voltage', unit: 'V', def: 3.3, min: 0.3, max: 100, log: 1 },
    { id: 'ld.io', blk: 'ld', label: 'Output current', unit: 'A', def: 1, min: 0.01, max: 50, log: 1 },
    { id: 'ld.eff', blk: 'ld', label: 'Efficiency', unit: '%', def: 85, min: 30, max: 99 },
    { id: 'ld.i', blk: 'ld', label: 'Input current (DC)', unit: 'A', def: 2, min: 0.01, max: 50, log: 1, help: 'Average current the converter draws.' },
    { id: 'ld.fsw', blk: 'ld', label: 'Switching frequency', unit: 'Hz', def: 400e3, min: 10e3, max: 5e6, log: 1 },
    { id: 'ld.d', blk: 'ld', label: 'Duty cycle', unit: '', def: 0.37, min: 0.02, max: 0.98, help: 'Input current flows as a pulse of I / D for D of each period (buck input).' },
    { id: 'ld.tr', blk: 'ld', label: 'Rise / fall time', unit: 's', def: 10e-9, min: 1e-9, max: 1e-6, log: 1 },
    { id: 'ld.cpar', blk: 'ld', label: 'Switch node to chassis', unit: 'F', def: 10e-12, min: 0, max: 1e-9, help: 'Parasitic capacitance (heatsink, tab, traces). Drives the common mode noise.' },
    { id: 'ld.vmax', blk: 'ld', label: 'Converter abs. max input', unit: 'V', def: 40, min: 1, max: 1000, log: 1 },

    // Test setup
    { id: 'ts.cls', blk: 'ts', type: 'select', label: 'CISPR 25 class', def: '5', options: [['5', 'Class 5 (strictest)'], ['4', 'Class 4'], ['3', 'Class 3'], ['2', 'Class 2'], ['1', 'Class 1']] },
    { id: 'ts.margin', blk: 'ts', label: 'Design margin to the limit', unit: 'dB', def: 6, min: 0, max: 20 },
    { id: 'ts.amode', blk: 'ts', type: 'select', label: 'Input transient', def: 'hotplug', options: [['hotplug', 'Hot-plug: 0 V → Vin'], ['surge', 'Spike: Vin + ΔV for a set width']] },
    { id: 'ts.atr', blk: 'ts', label: 'Input edge time', unit: 's', def: 1e-6, min: 1e-8, max: 1e-3, log: 1 },
    { id: 'ts.vs', blk: 'ts', label: 'Spike height ΔV', unit: 'V', def: 20, min: -50, max: 200 },
    { id: 'ts.tw', blk: 'ts', label: 'Spike width', unit: 's', def: 1e-3, min: 1e-6, max: 10e-3, log: 1 },
    { id: 'ts.wina', blk: 'ts', label: 'Input transient window', unit: 's', def: 1e-3, min: 50e-6, max: 20e-3, log: 1 },
    { id: 'ts.winb', blk: 'ts', label: 'Load disconnect window', unit: 's', def: 1e-3, min: 50e-6, max: 20e-3, log: 1 }
  ];

  var PARAM_BY_ID = {};
  PARAMS.forEach(function (p) { PARAM_BY_ID[p.id] = p; });

  // With the load given as output voltage and current, works out the buck's
  // input current Vo·Io / (η·Vin) and duty Vo / Vin (with 0.8 % for the switch drop).
  function resolveLoad(P) {
    if (P['ld.mode'] !== 'out') return P;
    var vin = Math.max(P['src.vin'], 0.1), vo = P['ld.vo'];
    P['ld.d'] = +Math.min(0.95, Math.max(0.02, vo * 1.008 / vin)).toPrecision(4);
    P['ld.i'] = +Math.min(50, Math.max(0.01, vo * P['ld.io'] / (P['ld.eff'] / 100 * vin))).toPrecision(4);
    return P;
  }

  function defaults() {
    var o = {};
    PARAMS.forEach(function (p) { o[p.id] = p.def; });
    return o;
  }

  /* ------------------------------------------------------------------ */
  /* CISPR 25 conducted emissions, voltage method (Ed.4 2016 = Ed.5 2021) */
  /* ------------------------------------------------------------------ */
  // [name, fLo MHz, fHi MHz, RBW Hz, {class: [peak, qp, avg]}] in dBµV
  function cispr(c5, step) {
    var o = {};
    for (var c = 5; c >= 1; c--) {
      var d = (5 - c) * step;
      o[c] = [c5[0] + d, c5[1] == null ? null : c5[1] + d, c5[2] + d];
    }
    return o;
  }
  var CISPR25 = [
    { band: 'LW', lo: 0.15e6, hi: 0.30e6, rbw: 9e3, lim: cispr([70, 57, 50], 10) },
    { band: 'MW', lo: 0.53e6, hi: 1.8e6, rbw: 9e3, lim: cispr([54, 41, 34], 8) },
    { band: 'SW', lo: 5.9e6, hi: 6.2e6, rbw: 9e3, lim: cispr([53, 40, 33], 6) },
    { band: 'CB', lo: 26e6, hi: 28e6, rbw: 9e3, lim: cispr([44, 31, 24], 6) },
    { band: 'VHF', lo: 30e6, hi: 54e6, rbw: 120e3, lim: cispr([44, 31, 24], 6) },
    { band: 'TV I', lo: 41e6, hi: 88e6, rbw: 120e3, lim: cispr([34, null, 24], 6) },
    { band: 'VHF', lo: 68e6, hi: 87e6, rbw: 120e3, lim: cispr([38, 25, 18], 6) },
    { band: 'FM', lo: 76e6, hi: 108e6, rbw: 120e3, lim: cispr([38, 25, 18], 6) }
  ];

  /* ------------------------------------------------------------------ */
  /* Component models                                                    */
  /* ------------------------------------------------------------------ */

  // Ceramic DC bias: C = C0·(1 − loss·(V/Vr)^0.7). The 0.7 power follows
  // the shape of typical X7R curves (they drop fast at first, then flatten).
  function capEff(c0, lossPct, v, vr) {
    var x = Math.min(Math.abs(v) / vr, 1.5);
    return c0 * Math.max(0.05, 1 - (lossPct / 100) * Math.pow(x, 0.7));
  }
  // Soft saturation: L = L0 / (1 + (3/7)(I/Isat)^4): 70 % of L0 at Isat.
  function indEff(l0, i, isat) {
    var x = Math.abs(i) / isat;
    return l0 / (1 + (3 / 7) * x * x * x * x);
  }
  // Parallel capacitance that resonates with L at sfr.
  function cFromSfr(l, sfr) { return 1 / (Math.pow(TWO_PI * sfr, 2) * l); }

  // TVS: smooth piecewise-linear I-V. Off below VBR, then a dynamic
  // resistance Rd = (VC - VBR) / IPP. Unidirectional parts conduct forward
  // (0.6 V knee, 20 mΩ) on reverse polarity. softplus keeps it smooth and
  // monotonic, so the Newton solve always converges. The SPICE export uses
  // the same equation in a B source.
  function tvsModel(P) {
    var vbr = P['tvs.vbr'], rd = Math.max((P['tvs.vc'] - vbr) / P['tvs.ipp'], 1e-4);
    return { vbr: vbr, rd: rd, s: Math.max(0.01 * vbr, 0.02), bi: P['tvs.dir'] === 'bi', vf: 0.6, rf: 0.02, sf: 0.03 };
  }
  function softplus(x) { return Math.max(x, 0) + Math.log(1 + Math.exp(-Math.abs(x))); }
  function sigm(x) { return x >= 0 ? 1 / (1 + Math.exp(-x)) : Math.exp(x) / (1 + Math.exp(x)); }
  // current a -> b and its derivative
  function tvsI(m, v) {
    var i = m.s / m.rd * softplus((v - m.vbr) / m.s), g = sigm((v - m.vbr) / m.s) / m.rd;
    if (m.bi) { i -= m.s / m.rd * softplus((-v - m.vbr) / m.s); g += sigm((-v - m.vbr) / m.s) / m.rd; }
    else { i -= m.sf / m.rf * softplus((-v - m.vf) / m.sf); g += sigm((-v - m.vf) / m.sf) / m.rf; }
    return [i, g + 1e-12];
  }
  // Solve v = vth - rth * i(v) for the voltage across the TVS (scalar Newton
  // with a bisection fallback; the left side is monotonic so the root is unique).
  function tvsSolve(m, vth, rth, guess) {
    var lo = Math.min(vth, -m.vbr - 1, -1e3), hi = Math.max(vth, m.vbr + 1, 1e3), v = guess === undefined ? vth : guess;
    if (rth <= 0) rth = 1e-9;
    for (var k = 0; k < 100; k++) {
      var r = tvsI(m, v), F = v + rth * r[0] - vth;
      if (Math.abs(F) < 1e-9 * Math.max(1, Math.abs(vth))) break;
      if (F > 0) hi = v; else lo = v;
      var nv = v - F / (1 + rth * r[1]);
      if (!(nv > lo && nv < hi)) nv = (lo + hi) / 2;
      v = nv;
    }
    return v;
  }

  /* ------------------------------------------------------------------ */
  /* Netlist                                                             */
  /* ------------------------------------------------------------------ */

  // opts.ideal: no parasitics, nominal values.  opts.bypass: CMC and pi off.
  // opts.dc: DC operating point (from a first pass) for derating.
  function buildCircuit(P, opts) {
    opts = opts || {};
    var ideal = !!opts.ideal, bypass = !!opts.bypass, dc = opts.dc || null;
    var el = [], parent = {}, comps = {}, derated = {};

    function find(n) { while (parent[n] !== undefined) n = parent[n]; return n; }
    function join(a, b) { a = find(a); b = find(b); if (a === b) return; if (a === 'gnd') { parent[b] = a; } else { parent[a] = b; } }
    function Z(name, a, b, R, L, C, comp) { el.push({ k: 'Z', name: name, a: a, b: b, R: R || 0, L: L || 0, C: C || 0, comp: comp }); }

    // Capacitor with ESR and ESL, derated with its DC voltage.
    function cap(pre, name, a, b) {
      var c0 = P[pre + '.c'], c = c0;
      if (!ideal && dc && dc.cap[name] !== undefined) c = capEff(c0, P[pre + '.bias'], dc.cap[name], P[pre + '.vr']);
      derated[name] = { c0: c0, c: c };
      Z(name, a, b, ideal ? 0 : P[pre + '.esr'], ideal ? 0 : P[pre + '.esl'], c, name);
      comps[name] = { kind: 'cap', pre: pre, a: a, b: b };
    }
    // Inductor with DCR, saturation, winding capacitance and core loss.
    function ind(pre, name, a, b) {
      var l0 = P[pre + '.l'], l = l0;
      if (!ideal && dc && dc.ind[name] !== undefined) l = indEff(l0, dc.ind[name], P[pre + '.isat']);
      derated[name] = { l0: l0, l: l };
      Z(name, a, b, ideal ? 0 : P[pre + '.rdc'], l, 0, name);
      if (!ideal) {
        Z(name + '_Cp', a, b, 0, 0, cFromSfr(l0, P[pre + '.sfr']), name);
        Z(name + '_Rp', a, b, P[pre + '.zpk'], 0, 0, name);
      }
      comps[name] = { kind: 'ind', pre: pre, a: a, b: b };
    }

    // Battery: Norton equivalent (Vin/Rs in parallel with Rs), minus = chassis.
    el.push({ k: 'J', name: 'Jbat', a: 'gnd', b: 'bat', src: 'bat' });
    Z('Rs', 'bat', 'gnd', Math.max(P['src.rs'], 1e-4), 0, 0);
    if (P['src.ls'] > 0) Z('Lsup', 'bat', 'sp', 0, P['src.ls'], 0); else join('bat', 'sp');

    // CISPR 25 AN on the + line
    Z('AN_Cs+', 'sp', 'gnd', 0.005, 0, P['lisn.cs']);
    Z('AN_L+', 'sp', 'np', P['lisn.rl'], P['lisn.l'], 0);
    Z('AN_Cm+', 'np', 'mp', 0, 0, P['lisn.cm']);
    Z('AN_Rm+', 'mp', 'gnd', P['lisn.rm'], 0, 0);
    Z('AN_Rb+', 'mp', 'gnd', P['lisn.rb'], 0, 0);
    // and on the return line (its supply side is the grounded battery minus)
    var twoAN = P['lisn.ret'] !== 'local';
    if (twoAN) {
      Z('AN_L-', 'gnd', 'nn', P['lisn.rl'], P['lisn.l'], 0);
      Z('AN_Cm-', 'nn', 'mn', 0, 0, P['lisn.cm']);
      Z('AN_Rm-', 'mn', 'gnd', P['lisn.rm'], 0, 0);
      Z('AN_Rb-', 'mn', 'gnd', P['lisn.rb'], 0, 0);
    } else {
      join('nn', 'gnd');
    }

    // Cable AN -> EUT
    if (P['cab.en']) {
      el.push({ k: 'M', name: 'Lcab', a1: 'np', b1: 'cp', a2: 'nn', b2: 'cn', R1: P['cab.r'], R2: P['cab.r'], L1: P['cab.l'], L2: P['cab.l'], K: P['cab.k'] });
      var cg = P['cab.cg'] / 2, cll = P['cab.cll'] / 2;
      if (cg > 0) { Z('Ccab_g1+', 'np', 'gnd', 0, 0, cg); Z('Ccab_g2+', 'cp', 'gnd', 0, 0, cg); Z('Ccab_g1-', 'nn', 'gnd', 0, 0, cg); Z('Ccab_g2-', 'cn', 'gnd', 0, 0, cg); }
      if (cll > 0) { Z('Ccab_l1', 'np', 'nn', 0, 0, cll); Z('Ccab_l2', 'cp', 'cn', 0, 0, cll); }
    } else { join('cp', 'np'); join('cn', 'nn'); }

    // TVS across the input, EUT side of the cable (before the CMC block).
    // Protection, not filtering, so it stays in the "without filter" case too.
    if (P['tvs.en']) {
      var tm = tvsModel(P), g0 = tvsI(tm, dc && dc.tvs !== undefined ? dc.tvs : 0)[1];
      if (P['tvs.esl'] > 0) Z('TVS_L', 'cp', 'tvs', 0, P['tvs.esl'], 0); else join('tvs', 'cp');
      if (P['tvs.cj'] > 0) Z('TVS_Cj', 'tvs', 'cn', 0, 0, P['tvs.cj']);
      el.push({ k: 'D', name: 'TVS', a: 'tvs', b: 'cn', m: tm, g0: g0 });
      comps.TVS = { kind: 'tvs', a: 'tvs', b: 'cn' };
    }

    // CMC block
    if (P['cmc.en'] && !bypass) {
      var Lc = P['cmc.l'], Kc = P['cmc.k'];
      el.push({ k: 'M', name: 'CMC', a1: 'cp', b1: 'fp', a2: 'cn', b2: 'fn', R1: ideal ? 0 : P['cmc.rdc'], R2: ideal ? 0 : P['cmc.rdc'], L1: Lc, L2: Lc, K: Kc, comp: 'CMC' });
      comps.CMC = { kind: 'cmc', a: 'cp', b: 'fp' };
      if (!ideal) {
        // CM resonance: both windings in parallel, L(1+K)/2 with 2·Cw.
        var cw = 1 / (Math.pow(TWO_PI * P['cmc.sfr'], 2) * Lc * (1 + Kc));
        var rp = 2 * P['cmc.zpk'];
        Z('CMC_Cw1', 'cp', 'fp', 0, 0, cw, 'CMC'); Z('CMC_Cw2', 'cn', 'fn', 0, 0, cw, 'CMC');
        Z('CMC_Rp1', 'cp', 'fp', rp, 0, 0, 'CMC'); Z('CMC_Rp2', 'cn', 'fn', rp, 0, 0, 'CMC');
        if (P['cmc.ciw'] > 0) { Z('CMC_Ciw1', 'cp', 'cn', 0, 0, P['cmc.ciw'] / 2, 'CMC'); Z('CMC_Ciw2', 'fp', 'fn', 0, 0, P['cmc.ciw'] / 2, 'CMC'); }
      }
      if (P['cx.en']) { if (P['cx.pos'] === 'out') cap('cx', 'CX', 'fp', 'fn'); else cap('cx', 'CX', 'cp', 'cn'); }
      if (P['cy.en']) { cap('cy', 'CY1', 'fp', 'gnd'); cap('cy', 'CY2', 'fn', 'gnd'); }
    } else { join('fp', 'cp'); join('fn', 'cn'); }

    // Pi filter
    if (P['pi.en'] && !bypass) {
      if (P['c1.en']) cap('c1', 'C1', 'fp', 'fn');
      if (P['l1.en']) ind('l1', 'L1', 'fp', 'op'); else join('op', 'fp');
      if (P['l2.en']) ind('l2', 'L2', 'on', 'fn'); else join('on', 'fn');
      if (P['c2.en']) cap('c2', 'C2', 'op', 'on');
      if (P['cd.en']) cap('cd', 'CD', 'op', 'on');
    } else { join('op', 'fp'); join('on', 'fn'); }

    // Layout coupling across the whole filter (input of the CMC block to the load)
    if (!bypass && !ideal && P['pi.cst'] > 0 && (P['pi.en'] || P['cmc.en'])) {
      Z('Cstray+', 'cp', 'op', 0, 0, P['pi.cst']);
      Z('Cstray-', 'cn', 'on', 0, 0, P['pi.cst']);
    }

    // Switching load: DM pulse current op -> on, CM through the switch node capacitance.
    el.push({ k: 'J', name: 'Jdm', a: 'op', b: 'on', src: 'dm' });
    el.push({ k: 'RL', name: 'Rload', a: 'op', b: 'on', R: P['src.vin'] / P['ld.i'] });
    if (P['ld.cpar'] > 0) {
      Z('Cpar', 'on', 'gnd', 0, 0, P['ld.cpar']);
      el.push({ k: 'J', name: 'Jcm', a: 'on', b: 'gnd', src: 'cm' });
    }

    // Resolve aliases and number the nodes.
    var nodes = {}, names = [];
    function idx(n) {
      n = find(n);
      if (n === 'gnd') return -1;
      if (nodes[n] === undefined) { nodes[n] = names.length; names.push(n); }
      return nodes[n];
    }
    el.forEach(function (e) {
      if (e.k === 'M') { e.n1 = idx(e.a1); e.n2 = idx(e.b1); e.n3 = idx(e.a2); e.n4 = idx(e.b2); }
      else { e.na = idx(e.a); e.nb = idx(e.b); }
    });
    // Drop branches shorted by aliasing (both ends on the same node).
    el = el.filter(function (e) { return e.k === 'M' || e.na !== e.nb; });
    Object.keys(comps).forEach(function (k) { comps[k].na = idx(comps[k].a); comps[k].nb = idx(comps[k].b); });

    return {
      el: el, n: names.length, names: names, comps: comps, derated: derated,
      node: function (name) { return idx(name); }, twoAN: twoAN
    };
  }

  /* ------------------------------------------------------------------ */
  /* Linear algebra                                                      */
  /* ------------------------------------------------------------------ */

  // Complex Gaussian elimination with partial pivoting, several right-hand sides.
  // A: re/im n*n row-major (destroyed). B: array of {re, im} (overwritten with x).
  function csolve(n, Ar, Ai, B) {
    var m = B.length, i, j, k, r;
    for (k = 0; k < n; k++) {
      var p = k, best = -1;
      for (i = k; i < n; i++) {
        var q = Ar[i * n + k] * Ar[i * n + k] + Ai[i * n + k] * Ai[i * n + k];
        if (q > best) { best = q; p = i; }
      }
      if (!(best > 0)) best = 1e-300;
      if (p !== k) {
        for (j = 0; j < n; j++) {
          var t = Ar[k * n + j]; Ar[k * n + j] = Ar[p * n + j]; Ar[p * n + j] = t;
          t = Ai[k * n + j]; Ai[k * n + j] = Ai[p * n + j]; Ai[p * n + j] = t;
        }
        for (r = 0; r < m; r++) {
          var t2 = B[r].re[k]; B[r].re[k] = B[r].re[p]; B[r].re[p] = t2;
          t2 = B[r].im[k]; B[r].im[k] = B[r].im[p]; B[r].im[p] = t2;
        }
      }
      var pr = Ar[k * n + k], pi = Ai[k * n + k], d = pr * pr + pi * pi;
      var ir = pr / d, ii = -pi / d;
      for (i = k + 1; i < n; i++) {
        var ar = Ar[i * n + k], ai = Ai[i * n + k];
        if (ar === 0 && ai === 0) continue;
        var fr = ar * ir - ai * ii, fi = ar * ii + ai * ir;
        for (j = k + 1; j < n; j++) {
          var xr = Ar[k * n + j], xi = Ai[k * n + j];
          if (xr === 0 && xi === 0) continue;
          Ar[i * n + j] -= fr * xr - fi * xi;
          Ai[i * n + j] -= fr * xi + fi * xr;
        }
        for (r = 0; r < m; r++) {
          var br = B[r].re[k], bi = B[r].im[k];
          B[r].re[i] -= fr * br - fi * bi;
          B[r].im[i] -= fr * bi + fi * br;
        }
      }
    }
    for (r = 0; r < m; r++) {
      var Xr = B[r].re, Xi = B[r].im;
      for (i = n - 1; i >= 0; i--) {
        var sr = Xr[i], si = Xi[i];
        for (j = i + 1; j < n; j++) {
          var cr = Ar[i * n + j], ci = Ai[i * n + j];
          if (cr === 0 && ci === 0) continue;
          sr -= cr * Xr[j] - ci * Xi[j];
          si -= cr * Xi[j] + ci * Xr[j];
        }
        var dr = Ar[i * n + i], di = Ai[i * n + i], dd = dr * dr + di * di;
        if (dd === 0) dd = 1e-300;
        Xr[i] = (sr * dr + si * di) / dd;
        Xi[i] = (si * dr - sr * di) / dd;
      }
    }
  }

  // Real LU with partial pivoting, kept for many solves (transient).
  function luFactor(n, A) {
    var piv = new Int32Array(n), i, j, k;
    for (i = 0; i < n; i++) piv[i] = i;
    for (k = 0; k < n; k++) {
      var p = k, best = -1;
      for (i = k; i < n; i++) { var v = Math.abs(A[i * n + k]); if (v > best) { best = v; p = i; } }
      if (p !== k) {
        for (j = 0; j < n; j++) { var t = A[k * n + j]; A[k * n + j] = A[p * n + j]; A[p * n + j] = t; }
        var tp = piv[k]; piv[k] = piv[p]; piv[p] = tp;
      }
      var d = A[k * n + k];
      if (d === 0) { d = A[k * n + k] = 1e-300; }
      for (i = k + 1; i < n; i++) {
        var f = A[i * n + k] / d;
        if (f === 0) continue;
        A[i * n + k] = f;
        for (j = k + 1; j < n; j++) A[i * n + j] -= f * A[k * n + j];
      }
    }
    return { n: n, A: A, piv: piv, y: new Float64Array(n) };
  }
  function luSolve(lu, b, x) {
    var n = lu.n, A = lu.A, piv = lu.piv, y = lu.y, i, j;
    for (i = 0; i < n; i++) {
      var s = b[piv[i]];
      for (j = 0; j < i; j++) s -= A[i * n + j] * y[j];
      y[i] = s;
    }
    for (i = n - 1; i >= 0; i--) {
      var s2 = y[i];
      for (j = i + 1; j < n; j++) s2 -= A[i * n + j] * x[j];
      x[i] = s2 / A[i * n + i];
    }
    return x;
  }

  /* ------------------------------------------------------------------ */
  /* AC analysis                                                         */
  /* ------------------------------------------------------------------ */

  var GMIN = 1e-12;

  function stampY(n, Ar, Ai, a, b, yr, yi) {
    if (a >= 0) { Ar[a * n + a] += yr; Ai[a * n + a] += yi; }
    if (b >= 0) { Ar[b * n + b] += yr; Ai[b * n + b] += yi; }
    if (a >= 0 && b >= 0) {
      Ar[a * n + b] -= yr; Ai[a * n + b] -= yi;
      Ar[b * n + a] -= yr; Ai[b * n + a] -= yi;
    }
  }
  // Mutual admittance: current into a1->b1 branch from voltage across a2-b2.
  function stampYm(n, Ar, Ai, a1, b1, a2, b2, yr, yi) {
    function add(r, c, s) { if (r >= 0 && c >= 0) { Ar[r * n + c] += s * yr; Ai[r * n + c] += s * yi; } }
    add(a1, a2, 1); add(a1, b2, -1); add(b1, a2, -1); add(b1, b2, 1);
  }

  // Admittance of a series R + jωL + 1/(jωC) branch.
  function zBranch(e, w) {
    var zr = e.R, zi = w * e.L;
    if (e.C > 0) zi -= 1 / (w * e.C);
    if (zr === 0 && zi === 0) zr = 1e-9;
    var d = zr * zr + zi * zi;
    return [zr / d, -zi / d];
  }
  // 2x2 admittance of two coupled windings with resistance.
  function mBranch(e, w) {
    var M = e.K * Math.sqrt(e.L1 * e.L2);
    var z11r = Math.max(e.R1, 1e-9), z11i = w * e.L1, z22r = Math.max(e.R2, 1e-9), z22i = w * e.L2, z12i = w * M;
    // det = z11 z22 - z12^2  (z12 purely imaginary: z12^2 = -(wM)^2)
    var dr = z11r * z22r - z11i * z22i + z12i * z12i, di = z11r * z22i + z11i * z22r;
    var dd = dr * dr + di * di;
    function div(nr, ni) { return [(nr * dr + ni * di) / dd, (ni * dr - nr * di) / dd]; }
    return { y11: div(z22r, z22i), y22: div(z11r, z11i), y12: div(0, -z12i) };
  }

  function assemble(ckt, w, Ar, Ai) {
    var n = ckt.n, i;
    Ar.fill(0); Ai.fill(0);
    for (i = 0; i < n; i++) Ar[i * n + i] = GMIN;
    ckt.el.forEach(function (e) {
      if (e.k === 'Z') { var y = zBranch(e, w); stampY(n, Ar, Ai, e.na, e.nb, y[0], y[1]); }
      else if (e.k === 'D') stampY(n, Ar, Ai, e.na, e.nb, e.g0, 0);
      else if (e.k === 'M') {
        var m = mBranch(e, w);
        stampY(n, Ar, Ai, e.n1, e.n2, m.y11[0], m.y11[1]);
        stampY(n, Ar, Ai, e.n3, e.n4, m.y22[0], m.y22[1]);
        stampYm(n, Ar, Ai, e.n1, e.n2, e.n3, e.n4, m.y12[0], m.y12[1]);
        stampYm(n, Ar, Ai, e.n3, e.n4, e.n1, e.n2, m.y12[0], m.y12[1]);
      }
    });
  }
  function vec(n) { return { re: new Float64Array(n), im: new Float64Array(n) }; }
  function inject(b, a, bb, vr, vi) { // current source a -> b (leaves a, enters bb)
    if (a >= 0) { b.re[a] -= vr; b.im[a] -= vi; }
    if (bb >= 0) { b.re[bb] += vr; b.im[bb] += vi; }
  }
  function vdiff(x, a, b) {
    var r = (a >= 0 ? x.re[a] : 0) - (b >= 0 ? x.re[b] : 0);
    var i = (a >= 0 ? x.im[a] : 0) - (b >= 0 ? x.im[b] : 0);
    return [r, i];
  }
  function srcEl(ckt, name) { for (var i = 0; i < ckt.el.length; i++) if (ckt.el[i].name === name) return ckt.el[i]; return null; }

  /* ------------------------------------------------------------------ */
  /* DC operating point                                                  */
  /* ------------------------------------------------------------------ */

  function dcOp(P, ckt) {
    var n = ckt.n, A = new Float64Array(n * n), b = new Float64Array(n), i;
    for (i = 0; i < n; i++) A[i * n + i] = GMIN;
    function g(a, bb, G) {
      if (a >= 0) A[a * n + a] += G;
      if (bb >= 0) A[bb * n + bb] += G;
      if (a >= 0 && bb >= 0) { A[a * n + bb] -= G; A[bb * n + a] -= G; }
    }
    ckt.el.forEach(function (e) {
      if (e.k === 'Z') { if (!(e.C > 0)) g(e.na, e.nb, 1 / Math.max(e.R, 1e-6)); }
      else if (e.k === 'M') { g(e.n1, e.n2, 1 / Math.max(e.R1, 1e-6)); g(e.n3, e.n4, 1 / Math.max(e.R2, 1e-6)); }
      else if (e.k === 'RL') g(e.na, e.nb, 1 / e.R);
      else if (e.k === 'J' && e.src === 'bat') { if (e.nb >= 0) b[e.nb] += P['src.vin'] / Math.max(P['src.rs'], 1e-4); }
    });
    var lu = luFactor(n, A), x = luSolve(lu, b, new Float64Array(n));
    var dEl = ckt.el.filter(function (e) { return e.k === 'D'; })[0], vtvs;
    if (dEl) {
      // The TVS is the one nonlinear part: reduce the rest to a Thevenin source.
      var u = new Float64Array(n); if (dEl.na >= 0) u[dEl.na] = 1; if (dEl.nb >= 0) u[dEl.nb] = -1;
      var z = luSolve(lu, u, new Float64Array(n));
      function ud(q) { return (dEl.na >= 0 ? q[dEl.na] : 0) - (dEl.nb >= 0 ? q[dEl.nb] : 0); }
      vtvs = tvsSolve(dEl.m, ud(x), ud(z));
      var it = tvsI(dEl.m, vtvs)[0];
      for (i = 0; i < n; i++) x[i] -= it * z[i];
    }
    function v(k) { return k >= 0 ? x[k] : 0; }
    var res = { v: x, cap: {}, ind: {}, branch: {} };
    if (dEl) { res.tvs = vtvs; res.itvs = tvsI(dEl.m, vtvs)[0]; }
    ckt.el.forEach(function (e) {
      if (e.k === 'Z' && e.comp && !(e.C > 0) && e.name === e.comp) res.ind[e.name] = (v(e.na) - v(e.nb)) / Math.max(e.R, 1e-6);
      if (e.k === 'Z' && e.C > 0 && e.name === e.comp) res.cap[e.name] = v(e.na) - v(e.nb);
      if (e.k === 'M') res.branch[e.name] = [(v(e.n1) - v(e.n2)) / Math.max(e.R1, 1e-6), (v(e.n3) - v(e.n4)) / Math.max(e.R2, 1e-6)];
    });
    var nop = ckt.node('op'), non = ckt.node('on');
    res.vload = v(nop) - v(non);
    res.iload = res.vload / (P['src.vin'] / P['ld.i']);
    res.node = function (name) { return v(ckt.node(name)); };
    return res;
  }

  /* ------------------------------------------------------------------ */
  /* Sources: trapezoid Fourier series                                   */
  /* ------------------------------------------------------------------ */

  function sinc(x) { if (Math.abs(x) < 1e-12) return 1; var px = Math.PI * x; return Math.sin(px) / px; }
  // n-th harmonic phasor (peak) of a trapezoid pulse train: amplitude A,
  // duty D (at 50 %), equal rise/fall tr, period T, starting at t = 0.
  function trapHarm(A, D, tr, T, nh) {
    var mag = 2 * A * D * sinc(nh * D) * sinc(nh * tr / T), ph = -Math.PI * nh * (D + tr / T);
    return [mag * Math.cos(ph), mag * Math.sin(ph)];
  }

  /* ------------------------------------------------------------------ */
  /* Full frequency-domain run                                           */
  /* ------------------------------------------------------------------ */

  function logspace(a, b, n) {
    var o = new Float64Array(n), la = Math.log10(a), lb = Math.log10(b);
    for (var i = 0; i < n; i++) o[i] = Math.pow(10, la + (lb - la) * i / (n - 1));
    return o;
  }

  function prepare(P) {
    var first = buildCircuit(P, {});
    var dc = dcOp(P, first);
    var real = buildCircuit(P, { dc: dc });
    var dc2 = dcOp(P, real);
    return { real: real, dc: dc2 };
  }

  var F_MAX = 108e6, F_MIN = 150e3;

  function harmonicRun(P, ckt, withBranches) {
    var fsw = P['ld.fsw'], T = 1 / fsw, D = P['ld.d'], tr = Math.min(P['ld.tr'], 0.49 * Math.min(D, 1 - D) * T);
    var Ipk = P['ld.i'] / D, Vsw = P['src.vin'], Cp = P['ld.cpar'];
    var nmax = Math.floor(F_MAX * 1.02 / fsw);
    var n = ckt.n, Ar = new Float64Array(n * n), Ai = new Float64Array(n * n);
    var jdm = srcEl(ckt, 'Jdm'), jcm = srcEl(ckt, 'Jcm');
    var mp = ckt.node('mp'), mn = ckt.node('mn'), op = ckt.node('op'), on = ckt.node('on');
    var out = { f: new Float64Array(nmax), vp: [new Float64Array(nmax), new Float64Array(nmax)], vn: [new Float64Array(nmax), new Float64Array(nmax)], vl: [new Float64Array(nmax), new Float64Array(nmax)], comp: {} };
    var cnames = withBranches ? Object.keys(ckt.comps).filter(function (c) { return ckt.comps[c].kind !== 'tvs'; }) : [];
    var branchEls = {};
    cnames.forEach(function (c) {
      out.comp[c] = { re: new Float64Array(Math.min(nmax, 400)), im: new Float64Array(Math.min(nmax, 400)) };
      branchEls[c] = ckt.el.filter(function (e) { return e.comp === c && e.name === c; })[0];
    });
    for (var h = 1; h <= nmax; h++) {
      var f = h * fsw, w = TWO_PI * f;
      assemble(ckt, w, Ar, Ai);
      var b = vec(n);
      var idm = trapHarm(Ipk, D, tr, T, h);
      inject(b, jdm.na, jdm.nb, idm[0], idm[1]);
      if (jcm) {
        var vs = trapHarm(Vsw, D, tr, T, h);
        // Norton: I = Vsw · jωCp, from 'on' into chassis.
        inject(b, jcm.na, jcm.nb, -vs[1] * w * Cp, vs[0] * w * Cp);
      }
      csolve(n, Ar, Ai, [b]);
      var k = h - 1;
      out.f[k] = f;
      var a = vdiff(b, mp, -1); out.vp[0][k] = a[0]; out.vp[1][k] = a[1];
      a = vdiff(b, mn, -1); out.vn[0][k] = a[0]; out.vn[1][k] = a[1];
      a = vdiff(b, op, on); out.vl[0][k] = a[0]; out.vl[1][k] = a[1];
      if (k < 400) cnames.forEach(function (c) {
        var e = branchEls[c]; if (!e) return;
        var dv, y;
        if (e.k === 'M') { // CMC: current in winding 1 (= line current of + wire)
          var m = mBranch(e, w), v1 = vdiff(b, e.n1, e.n2), v2 = vdiff(b, e.n3, e.n4);
          y = [m.y11[0] * v1[0] - m.y11[1] * v1[1] + m.y12[0] * v2[0] - m.y12[1] * v2[1], m.y11[0] * v1[1] + m.y11[1] * v1[0] + m.y12[0] * v2[1] + m.y12[1] * v2[0]];
          out.comp[c].re[k] = y[0]; out.comp[c].im[k] = y[1]; return;
        }
        dv = vdiff(b, e.na, e.nb); y = zBranch(e, w);
        out.comp[c].re[k] = y[0] * dv[0] - y[1] * dv[1]; out.comp[c].im[k] = y[0] * dv[1] + y[1] * dv[0];
      });
    }
    out.nmax = nmax;
    return out;
  }

  // Insertion loss, output impedance: unit DM current and unit CM source at the load.
  function sweepRun(P, ckts, freqs) {
    var res = {};
    Object.keys(ckts).forEach(function (key) {
      var ckt = ckts[key], n = ckt.n, Ar = new Float64Array(n * n), Ai = new Float64Array(n * n);
      var jdm = srcEl(ckt, 'Jdm'), mp = ckt.node('mp'), mn = ckt.node('mn'), op = ckt.node('op'), on = ckt.node('on');
      var cm = new Float64Array(freqs.length), dm = new Float64Array(freqs.length), zo = new Float64Array(freqs.length);
      for (var i = 0; i < freqs.length; i++) {
        var w = TWO_PI * freqs[i];
        assemble(ckt, w, Ar, Ai);
        // CM test source: 1 V behind the switch node capacitance (a Norton
        // source of jωC). The same source drives every case, so it cancels in IL.
        var Ccm = P['ld.cpar'] > 0 ? P['ld.cpar'] : 10e-12;
        if (!(P['ld.cpar'] > 0)) stampY(n, Ar, Ai, on, -1, 0, w * Ccm);
        var bdm = vec(n), bcm = vec(n), bz = vec(n);
        inject(bdm, jdm.na, jdm.nb, 1, 0);
        inject(bcm, on, -1, 0, w * Ccm);
        inject(bz, on, op, 1, 0);
        csolve(n, Ar, Ai, [bdm, bcm, bz]);
        var p = vdiff(bdm, mp, -1), q = vdiff(bdm, mn, -1);
        dm[i] = Math.hypot((p[0] - q[0]) / 2, (p[1] - q[1]) / 2);
        if (!ckt.twoAN) dm[i] = Math.hypot(p[0], p[1]);
        p = vdiff(bcm, mp, -1); q = vdiff(bcm, mn, -1);
        cm[i] = Math.hypot((p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
        if (!ckt.twoAN) cm[i] = Math.hypot(p[0], p[1]);
        var z = vdiff(bz, op, on); zo[i] = Math.hypot(z[0], z[1]);
      }
      res[key] = { dm: dm, cm: cm, zout: zo };
    });
    return res;
  }

  // |Z| of each component alone, real (with parasitics and derating) and ideal.
  function componentZ(P, real, freqs) {
    var out = {};
    function capZ(pre, name, cEff) {
      var esr = P[pre + '.esr'], esl = P[pre + '.esl'], c0 = P[pre + '.c'];
      var zr = new Float64Array(freqs.length), zi = new Float64Array(freqs.length);
      for (var i = 0; i < freqs.length; i++) {
        var w = TWO_PI * freqs[i];
        zr[i] = Math.hypot(esr, w * esl - 1 / (w * cEff));
        zi[i] = 1 / (w * c0);
      }
      var srf = 1 / (TWO_PI * Math.sqrt(Math.max(esl, 1e-15) * cEff));
      out[name] = { kind: 'cap', real: zr, ideal: zi, srf: esl > 0 ? srf : null, c0: c0, c: cEff, esr: esr, esl: esl };
    }
    function indZ(pre, name, lEff) {
      var l0 = P[pre + '.l'], rdc = P[pre + '.rdc'], cp = cFromSfr(l0, P[pre + '.sfr']), rp = P[pre + '.zpk'];
      var zr = new Float64Array(freqs.length), zi = new Float64Array(freqs.length);
      for (var i = 0; i < freqs.length; i++) {
        var w = TWO_PI * freqs[i];
        // Y = 1/(rdc + jwL) + jwCp + 1/rp
        var d = rdc * rdc + w * w * lEff * lEff, yr = rdc / d + 1 / rp, yi = -w * lEff / d + w * cp;
        zr[i] = 1 / Math.hypot(yr, yi);
        zi[i] = w * l0;
      }
      out[name] = { kind: 'ind', real: zr, ideal: zi, srf: 1 / (TWO_PI * Math.sqrt(lEff * cp)), l0: l0, l: lEff, cp: cp, rp: rp };
    }
    var d = real.derated;
    if (d.CX) capZ('cx', 'CX', d.CX.c);
    if (d.CY1) capZ('cy', 'CY1', d.CY1.c);
    if (d.C1) capZ('c1', 'C1', d.C1.c);
    if (d.C2) capZ('c2', 'C2', d.C2.c);
    if (d.CD) capZ('cd', 'CD', d.CD.c);
    if (d.L1) indZ('l1', 'L1', d.L1.l);
    if (d.L2) indZ('l2', 'L2', d.L2.l);
    if (real.comps.CMC) {
      var L = P['cmc.l'], K = P['cmc.k'], R = P['cmc.rdc'], M = K * L;
      var cw = 1 / (Math.pow(TWO_PI * P['cmc.sfr'], 2) * L * (1 + K)), rp = 2 * P['cmc.zpk'];
      var cmR = new Float64Array(freqs.length), cmI = new Float64Array(freqs.length), dmR = new Float64Array(freqs.length), dmI = new Float64Array(freqs.length);
      for (var i = 0; i < freqs.length; i++) {
        var w = TWO_PI * freqs[i];
        // CM: windings in parallel: (R + jw(L+M))/2 || 1/(jw 2Cw) || rp/2 (+ Ciw has no CM effect)
        var a = R / 2, b = w * (L + M) / 2, dd = a * a + b * b;
        var yr = a / dd + 2 / rp, yi = -b / dd + w * 2 * cw;
        cmR[i] = 1 / Math.hypot(yr, yi);
        cmI[i] = w * (L + M) / 2;
        // DM: windings in series against each other: 2R + jw 2(L-M), || Cw/2 || 2rp, || Ciw
        a = 2 * R; b = w * 2 * (L - M); dd = a * a + b * b;
        yr = a / dd + 1 / (2 * rp); yi = -b / dd + w * (cw / 2 + P['cmc.ciw']);
        dmR[i] = 1 / Math.hypot(yr, yi);
        dmI[i] = w * 2 * (L - M);
      }
      out.CMC_CM = { kind: 'cmc', real: cmR, ideal: cmI, srf: P['cmc.sfr'], l: (L + M) / 2 };
      out.CMC_DM = { kind: 'cmc', real: dmR, ideal: dmI, srf: 1 / (TWO_PI * Math.sqrt(2 * (L - M) * (cw / 2 + P['cmc.ciw']))), l: 2 * (L - M) };
    }
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* CISPR 25 receiver estimate                                          */
  /* ------------------------------------------------------------------ */

  // dBµV (RMS) of a peak phasor.
  function dbuv(re, im) { var v = Math.hypot(re, im) / Math.SQRT2; return 20 * Math.log10(Math.max(v, 1e-12) / 1e-6); }

  // Reading at each harmonic, with the neighbours that fall in the RBW (Gaussian
  // filter, −3 dB at ±RBW/2). Peak: lines add coherently. Average: RMS sum.
  // With fsw well above the RBW (the usual case) all detectors read the line.
  function receiver(f, re, im) {
    var N = f.length, pk = new Float64Array(N), av = new Float64Array(N), qp = new Float64Array(N), raw = new Float64Array(N);
    var amp = new Float64Array(N);
    for (var i = 0; i < N; i++) { amp[i] = Math.hypot(re[i], im[i]) / Math.SQRT2; raw[i] = 20 * Math.log10(Math.max(amp[i], 1e-12) / 1e-6); }
    var df = N > 1 ? f[1] - f[0] : f[0];
    for (i = 0; i < N; i++) {
      var rbw = f[i] < 30e6 ? 9e3 : 120e3, span = Math.ceil(3 * rbw / df), sp = 0, sa = 0;
      for (var j = Math.max(0, i - span); j <= Math.min(N - 1, i + span); j++) {
        var x = 2 * (f[j] - f[i]) / rbw, g = Math.pow(2, -x * x / 2);
        sp += amp[j] * g; sa += amp[j] * amp[j] * g * g;
      }
      pk[i] = 20 * Math.log10(Math.max(sp, 1e-12) / 1e-6);
      av[i] = 20 * Math.log10(Math.max(Math.sqrt(sa), 1e-12) / 1e-6);
      qp[i] = (pk[i] + av[i]) / 2;
    }
    return { raw: raw, pk: pk, av: av, qp: qp };
  }

  function cisprCheck(P, f, rx) {
    var cls = String(P['ts.cls']), margin = P['ts.margin'];
    return CISPR25.map(function (b) {
      var lim = b.lim[cls], worst = { pk: Infinity, qp: Infinity, av: Infinity }, at = { pk: 0, qp: 0, av: 0 }, any = false;
      for (var i = 0; i < f.length; i++) {
        if (f[i] < b.lo || f[i] > b.hi) continue;
        any = true;
        var m;
        m = lim[0] - rx.pk[i]; if (m < worst.pk) { worst.pk = m; at.pk = f[i]; }
        if (lim[1] != null) { m = lim[1] - rx.qp[i]; if (m < worst.qp) { worst.qp = m; at.qp = f[i]; } }
        m = lim[2] - rx.av[i]; if (m < worst.av) { worst.av = m; at.av = f[i]; }
      }
      var w = Math.min(worst.pk, worst.qp, worst.av);
      return { band: b.band, lo: b.lo, hi: b.hi, rbw: b.rbw, lim: lim, worst: worst, at: at, any: any, min: w, status: !any ? 'none' : w < 0 ? 'fail' : w < margin ? 'marginal' : 'pass' };
    });
  }

  /* ------------------------------------------------------------------ */
  /* Transient (Gear-2 / BDF2 companion models)                          */
  /* ------------------------------------------------------------------ */

  // Expands Z and M branches into R, C, L primitives with internal nodes.
  function expand(ckt) {
    var n = ckt.n, prims = [];
    function node() { return n++; }
    ckt.el.forEach(function (e) {
      if (e.k === 'Z') {
        var parts = [];
        if (e.R > 0) parts.push(['R', e.R]);
        if (e.L > 0) parts.push(['L', e.L]);
        if (e.C > 0) parts.push(['C', e.C]);
        if (!parts.length) parts.push(['R', 1e-6]);
        var a = e.na;
        parts.forEach(function (p, i) {
          var b = i === parts.length - 1 ? e.nb : node();
          prims.push({ t: p[0], v: p[1], a: a, b: b, owner: e });
          a = b;
        });
      } else if (e.k === 'M') {
        var x1 = e.R1 > 0 ? node() : e.n1, x2 = e.R2 > 0 ? node() : e.n3;
        if (e.R1 > 0) prims.push({ t: 'R', v: e.R1, a: e.n1, b: x1, owner: e, tag: 'a' });
        if (e.R2 > 0) prims.push({ t: 'R', v: e.R2, a: e.n3, b: x2, owner: e, tag: 'b' });
        prims.push({ t: 'K', a1: x1, b1: e.n2, a2: x2, b2: e.n4, L1: e.L1, L2: e.L2, M: e.K * Math.sqrt(e.L1 * e.L2), owner: e });
      } else if (e.k === 'RL') {
        prims.push({ t: 'S', v: e.R, a: e.na, b: e.nb, owner: e });
      } else if (e.k === 'D') {
        prims.push({ t: 'D', a: e.na, b: e.nb, m: e.m, owner: e });
      } else if (e.k === 'J') {
        prims.push({ t: 'J', a: e.na, b: e.nb, src: e.src, owner: e });
      }
    });
    return { n: n, prims: prims };
  }

  // scenario: { vin(t), loadOn(t), tEnd, init: 'zero' | 'dc', events: [t...] }
  function transient(P, ckt, dc, sc, probes, nPts) {
    var X = expand(ckt), n = X.n, prims = X.prims;
    var steps = Math.min(240000, Math.max(20000, Math.round(sc.tEnd / 5e-9)));
    var dt = sc.tEnd / steps;
    var rs = Math.max(P['src.rs'], 1e-4);

    // initial state
    prims.forEach(function (p) {
      p.s1 = 0; p.s2 = 0; p.k1 = [0, 0]; p.k2 = [0, 0];
      if (sc.init !== 'dc') return;
      var e = p.owner;
      if (p.t === 'C') { p.s1 = p.s2 = dc.node(e.a) - dc.node(e.b); }
      if (p.t === 'L') { var i = (dc.node(e.a) - dc.node(e.b)) / Math.max(e.R, 1e-6); if (e.C > 0) i = 0; p.s1 = p.s2 = i; }
      if (p.t === 'K') { var br = dc.branch[e.name]; p.k1 = br.slice(); p.k2 = br.slice(); }
    });

    var A = new Float64Array(n * n), b = new Float64Array(n), x = new Float64Array(n), lu = null, order = 1, loadOn = sc.loadOn(0);
    // The TVS (if any) is solved exactly each step against the Thevenin
    // equivalent of the linear rest: x = A⁻¹b − i·A⁻¹u, v = Vth − Rth·i.
    var dp = prims.filter(function (p) { return p.t === 'D'; })[0] || null, dz = null, dRth = 0;
    if (dp) { dp.v = 0; dp.i = 0; if (sc.init === 'dc' && dc.tvs !== undefined) { dp.v = dc.tvs; dp.i = dc.itvs; } }
    function g(a, bb, G) {
      if (a >= 0) A[a * n + a] += G;
      if (bb >= 0) A[bb * n + bb] += G;
      if (a >= 0 && bb >= 0) { A[a * n + bb] -= G; A[bb * n + a] -= G; }
    }
    function gm(a1, b1, a2, b2, G) { // i(a1->b1) += G · v(a2-b2)
      function add(r, c, s) { if (r >= 0 && c >= 0) A[r * n + c] += s * G; }
      add(a1, a2, 1); add(a1, b2, -1); add(b1, a2, -1); add(b1, b2, 1);
    }
    function build() {
      A.fill(0);
      for (var i = 0; i < n; i++) A[i * n + i] = GMIN;
      var c0 = order === 1 ? 1 : 1.5, lb = order === 1 ? dt : 2 * dt / 3;
      prims.forEach(function (p) {
        if (p.t === 'R') g(p.a, p.b, 1 / p.v);
        else if (p.t === 'S') { if (loadOn) g(p.a, p.b, 1 / p.v); }
        else if (p.t === 'C') { p.G = c0 * p.v / dt; g(p.a, p.b, p.G); }
        else if (p.t === 'L') { p.G = lb / p.v; g(p.a, p.b, p.G); }
        else if (p.t === 'K') {
          var det = p.L1 * p.L2 - p.M * p.M;
          p.g11 = lb * p.L2 / det; p.g22 = lb * p.L1 / det; p.g12 = -lb * p.M / det;
          g(p.a1, p.b1, p.g11); g(p.a2, p.b2, p.g22);
          gm(p.a1, p.b1, p.a2, p.b2, p.g12); gm(p.a2, p.b2, p.a1, p.b1, p.g12);
        } else if (p.t === 'J' && p.src === 'bat') { /* Norton conductance is the Rs branch */ }
      });
      lu = luFactor(n, A);
      if (dp) {
        var u = new Float64Array(n); if (dp.a >= 0) u[dp.a] = 1; if (dp.b >= 0) u[dp.b] = -1;
        dz = luSolve(lu, u, new Float64Array(n));
        dRth = (dp.a >= 0 ? dz[dp.a] : 0) - (dp.b >= 0 ? dz[dp.b] : 0);
      }
    }
    function V(k) { return k >= 0 ? x[k] : 0; }
    function inj(a, bb, I) { if (a >= 0) b[a] -= I; if (bb >= 0) b[bb] += I; }

    // outputs: min/max per bucket
    var nb = nPts || 1200, out = { t: new Float64Array(nb), series: {} };
    probes.forEach(function (pr) { out.series[pr.id] = { min: new Float64Array(nb).fill(Infinity), max: new Float64Array(nb).fill(-Infinity), peak: -Infinity, low: Infinity }; });
    for (var q = 0; q < nb; q++) out.t[q] = (q + 0.5) * sc.tEnd / nb;
    var probeFns = probes.map(function (pr) {
      if (pr.kind === 'v') { var a = ckt.node(pr.a), bb = pr.b === 'gnd' ? -1 : ckt.node(pr.b); return function () { return V(a) - V(bb); }; }
      if (pr.kind === 'iL') { var pp = prims.filter(function (p) { return p.t === 'L' && p.owner && p.owner.name === pr.el; })[0]; return pp ? function () { return pp.s1; } : function () { return 0; }; }
      if (pr.kind === 'iD') return function () { return dp ? dp.i : 0; };
      if (pr.kind === 'pD') return function () { return dp ? dp.i * dp.v : 0; };
      if (pr.kind === 'iK') { var pk = prims.filter(function (p) { return p.t === 'K' && p.owner && p.owner.name === pr.el; })[0]; return pk ? function () { return pk.k1[0]; } : function () { return 0; }; }
      return function () { return 0; };
    });
    function record(t) {
      var q = Math.min(nb - 1, Math.floor(t / sc.tEnd * nb));
      for (var i = 0; i < probes.length; i++) {
        var v = probeFns[i](), s = out.series[probes[i].id];
        if (v < s.min[q]) s.min[q] = v;
        if (v > s.max[q]) s.max[q] = v;
        if (v > s.peak) s.peak = v;
        if (v < s.low) s.low = v;
      }
    }

    // t = 0 state: node voltages from DC (or zero)
    if (sc.init === 'dc') for (var z = 0; z < ckt.n; z++) x[z] = dc.v[z];
    record(0);
    build();
    var events = (sc.events || []).slice().sort(function (a, c) { return a - c; }), ev = 0;
    for (var s = 1; s <= steps; s++) {
      var t = s * dt;
      var lo = sc.loadOn(t);
      if (lo !== loadOn) { loadOn = lo; order = 1; build(); }
      while (ev < events.length && t >= events[ev]) { ev++; if (order !== 1) { order = 1; build(); } }
      b.fill(0);
      var c0 = order === 1 ? 1 : 1.5;
      for (var i = 0; i < prims.length; i++) {
        var p = prims[i];
        if (p.t === 'C') {
          var ieq = order === 1 ? -p.v / dt * p.s1 : p.v / dt * (-2 * p.s1 + 0.5 * p.s2);
          inj(p.a, p.b, ieq);
        } else if (p.t === 'L') {
          var hist = order === 1 ? p.s1 : (4 * p.s1 - p.s2) / 3;
          inj(p.a, p.b, hist);
        } else if (p.t === 'K') {
          var h1 = order === 1 ? p.k1[0] : (4 * p.k1[0] - p.k2[0]) / 3;
          var h2 = order === 1 ? p.k1[1] : (4 * p.k1[1] - p.k2[1]) / 3;
          inj(p.a1, p.b1, h1); inj(p.a2, p.b2, h2);
        } else if (p.t === 'J' && p.src === 'bat') {
          inj(p.a, p.b, sc.vin(t) / rs);
        }
      }
      luSolve(lu, b, x);
      if (dp) {
        var vth = V(dp.a) - V(dp.b);
        dp.v = tvsSolve(dp.m, vth, dRth, dp.v);
        dp.i = tvsI(dp.m, dp.v)[0];
        for (var q2 = 0; q2 < n; q2++) x[q2] -= dp.i * dz[q2];
      }
      // update states
      for (i = 0; i < prims.length; i++) {
        p = prims[i];
        if (p.t === 'C') { p.s2 = p.s1; p.s1 = V(p.a) - V(p.b); }
        else if (p.t === 'L') {
          var hl = order === 1 ? p.s1 : (4 * p.s1 - p.s2) / 3;
          var il = p.G * (V(p.a) - V(p.b)) + hl; p.s2 = p.s1; p.s1 = il;
        } else if (p.t === 'K') {
          var v1 = V(p.a1) - V(p.b1), v2 = V(p.a2) - V(p.b2);
          var hk1 = order === 1 ? p.k1[0] : (4 * p.k1[0] - p.k2[0]) / 3;
          var hk2 = order === 1 ? p.k1[1] : (4 * p.k1[1] - p.k2[1]) / 3;
          var i1 = p.g11 * v1 + p.g12 * v2 + hk1, i2 = p.g12 * v1 + p.g22 * v2 + hk2;
          p.k2 = p.k1; p.k1 = [i1, i2];
        }
      }
      if (order === 1) { order = 2; build(); }
      record(t);
    }
    out.dt = dt; out.steps = steps;
    return out;
  }

  function scenarioA(P) {
    var vin = P['src.vin'], tr = P['ts.atr'], win = P['ts.wina'];
    if (P['ts.amode'] === 'surge') {
      var t0 = Math.min(0.1 * win, 100e-6), tw = P['ts.tw'], dv = P['ts.vs'];
      return {
        tEnd: Math.max(win, t0 + tw + 2 * tr + 50e-6), init: 'dc', events: [t0, t0 + tw],
        vin: function (t) {
          var u = 0;
          if (t > t0) u = Math.min(1, (t - t0) / tr);
          if (t > t0 + tw) u = Math.max(0, 1 - (t - t0 - tw) / tr);
          return vin + dv * u;
        },
        loadOn: function () { return true; }, t0: t0, label: 'Spike'
      };
    }
    var ts = Math.min(0.05 * win, 20e-6);
    return {
      tEnd: win, init: 'zero', events: [ts],
      vin: function (t) { return t <= ts ? 0 : vin * Math.min(1, (t - ts) / tr); },
      loadOn: function () { return true; }, t0: ts, label: 'Hot-plug'
    };
  }
  function scenarioB(P) {
    var vin = P['src.vin'], win = P['ts.winb'], t0 = Math.min(0.1 * win, 100e-6);
    return { tEnd: win, init: 'dc', events: [t0], vin: function () { return vin; }, loadOn: function (t) { return t < t0; }, t0: t0, label: 'Load disconnect' };
  }

  function transientProbes(ckt) {
    var pr = [
      { id: 'vload', kind: 'v', a: 'op', b: 'on', label: 'Load input V(op,on)' },
      { id: 'vpi', kind: 'v', a: 'fp', b: 'fn', label: 'Pi input / C1 V(fp,fn)' },
      { id: 'veut', kind: 'v', a: 'cp', b: 'cn', label: 'EUT terminals V(cp,cn)' },
      { id: 'iin', kind: 'iL', el: 'AN_L+', label: 'Input current (AN + line)' }
    ];
    if (ckt.comps.L1) pr.push({ id: 'il1', kind: 'iL', el: 'L1', label: 'Pi inductor current' });
    if (ckt.comps.CMC) pr.push({ id: 'icmc', kind: 'iK', el: 'CMC', label: 'CMC winding current' });
    if (ckt.comps.CY1) pr.push({ id: 'vy1', kind: 'v', a: 'fp', b: 'gnd', label: 'Y cap (+ line to chassis)' });
    if (ckt.comps.TVS) {
      pr.push({ id: 'itvs', kind: 'iD', label: 'TVS current' });
      pr.push({ id: 'ptvs', kind: 'pD', label: 'TVS power', hide: true });
    }
    return pr;
  }

  /* ------------------------------------------------------------------ */
  /* Everything at once                                                  */
  /* ------------------------------------------------------------------ */

  function runAC(P) {
    var t0 = Date.now();
    resolveLoad(P);
    var pr = prepare(P), real = pr.real, dc = pr.dc;
    var ideal = buildCircuit(P, { ideal: true }), bypass = buildCircuit(P, { bypass: true });
    var H = harmonicRun(P, real, true), Hb = harmonicRun(P, bypass, false);
    var rxP = receiver(H.f, H.vp[0], H.vp[1]), rxN = receiver(H.f, H.vn[0], H.vn[1]);
    var rxPb = receiver(Hb.f, Hb.vp[0], Hb.vp[1]), rxNb = receiver(Hb.f, Hb.vn[0], Hb.vn[1]);
    var freqs = logspace(10e3, 200e6, 420);
    var sw = sweepRun(P, { real: real, ideal: ideal, bypass: bypass }, freqs);
    var zc = componentZ(P, real, freqs);

    // time waveforms from the harmonics (2 periods)
    var T = 1 / P['ld.fsw'], NT = 600, nh = Math.min(H.nmax, 1500);
    function wave(re, im) {
      var o = new Float64Array(NT);
      for (var i = 0; i < NT; i++) {
        var t = 2 * T * i / (NT - 1), s = 0;
        for (var h = 1; h <= nh; h++) { var ph = TWO_PI * h * t / T; s += re[h - 1] * Math.cos(ph) - im[h - 1] * Math.sin(ph); }
        o[i] = s;
      }
      return o;
    }
    var tw = new Float64Array(NT); for (var i = 0; i < NT; i++) tw[i] = 2 * T * i / (NT - 1);
    var waves = { t: tw, vp: wave(H.vp[0], H.vp[1]), vpb: wave(Hb.vp[0], Hb.vp[1]), vl: wave(H.vl[0], H.vl[1]) };

    // RMS ripple current per component (switching harmonics)
    var ripple = {};
    Object.keys(H.comp).forEach(function (c) {
      var s = 0, r = H.comp[c];
      for (var k = 0; k < r.re.length; k++) s += (r.re[k] * r.re[k] + r.im[k] * r.im[k]) / 2;
      ripple[c] = Math.sqrt(s);
    });
    var vrip = 0, vmin = Infinity, vmax = -Infinity;
    for (i = 0; i < NT; i++) { vmin = Math.min(vmin, waves.vl[i]); vmax = Math.max(vmax, waves.vl[i]); }
    vrip = vmax - vmin;

    return {
      P: P, freqs: freqs, sweep: sw, compZ: zc, dc: { vload: dc.vload, iload: dc.iload, cap: dc.cap, ind: dc.ind, branch: dc.branch, fp: dc.node('fp'), fn: dc.node('fn'), tvs: dc.tvs, itvs: dc.itvs },
      derated: real.derated, comps: Object.keys(real.comps),
      harm: { f: H.f, vp: H.vp, vn: H.vn, vl: H.vl, rxP: rxP, rxN: rxN, rxPb: rxPb, rxNb: rxNb, bvp: Hb.vp, bvn: Hb.vn },
      check: { p: cisprCheck(P, H.f, rxP), n: real.twoAN ? cisprCheck(P, H.f, rxN) : null, pb: cisprCheck(P, Hb.f, rxPb) },
      waves: waves, ripple: ripple, vripple: vrip, twoAN: real.twoAN,
      ms: Date.now() - t0
    };
  }

  function runTransient(P) {
    var t0 = Date.now();
    resolveLoad(P);
    var pr = prepare(P), ckt = pr.real, dc = pr.dc;
    var probes = transientProbes(ckt);
    var a = scenarioA(P), b = scenarioB(P);
    var ra = transient(P, ckt, dc, a, probes), rb = transient(P, ckt, dc, b, probes);
    return { probes: probes, a: ra, b: rb, aInfo: { t0: a.t0, tEnd: a.tEnd, label: a.label }, bInfo: { t0: b.t0, tEnd: b.tEnd, label: b.label }, ms: Date.now() - t0 };
  }

  /* ------------------------------------------------------------------ */
  /* SPICE netlist (LTspice / ngspice)                                   */
  /* ------------------------------------------------------------------ */

  function spiceNum(v) {
    if (v === 0) return '0';
    var a = Math.abs(v), units = [[1e12, 'T'], [1e9, 'G'], [1e6, 'Meg'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'u'], [1e-9, 'n'], [1e-12, 'p'], [1e-15, 'f']];
    for (var i = 0; i < units.length; i++) if (a >= units[i][0] * 0.9999) return +(v / units[i][0]).toPrecision(5) + units[i][1];
    return v.toExponential(4);
  }

  function spice(P, opts) {
    opts = opts || {};
    resolveLoad(P);
    var pr = prepare(P), ckt = pr.real, X = expand(ckt), names = ckt.names.slice();
    function nn(k) { if (k < 0) return '0'; return k < names.length ? names[k] : 'x' + k; }
    var L = [], cnt = {};
    function id(prefix, base) { var k = prefix + (base || ''); k = k.replace(/\+/g, 'p').replace(/-/g, 'n').replace(/[^A-Za-z0-9_]/g, '_'); cnt[k] = (cnt[k] || 0) + 1; return cnt[k] > 1 ? k + '_' + cnt[k] : k; }
    var fsw = P['ld.fsw'], T = 1 / fsw, D = P['ld.d'], tr = Math.min(P['ld.tr'], 0.49 * Math.min(D, 1 - D) * T);
    L.push('* EMI filter: battery - CISPR 25 AN - cable - CMC block - pi filter - switching load');
    L.push('* Generated by the EMI filter simulator on krishnawa.github.io');
    L.push('* Values are derated for DC bias / DC current at the operating point.');
    L.push('* Nodes: mp/mn = AN receiver ports (+/- line), op/on = load input.');
    L.push('');
    L.push('Vbat bat 0 ' + spiceNum(P['src.vin']) + ' Rser=' + spiceNum(Math.max(P['src.rs'], 1e-4)));
    var kcount = 0;
    X.prims.forEach(function (p) {
      var o = p.owner, base = (o ? o.name : '') + (p.tag || '');
      if (o && o.name === 'Rs') return; // the battery's Rser carries it
      if (p.t === 'D') {
        var m = p.m, sp = function (x) { return '(max(' + x + ',0)+ln(1+exp(-abs(' + x + '))))'; };
        var vv = 'V(' + nn(p.a) + ',' + nn(p.b) + ')';
        var ex = spiceNum(m.s / m.rd) + '*' + sp('(' + vv + '-' + spiceNum(m.vbr) + ')/' + spiceNum(m.s));
        ex += m.bi ? '-' + spiceNum(m.s / m.rd) + '*' + sp('(-' + vv + '-' + spiceNum(m.vbr) + ')/' + spiceNum(m.s))
          : '-' + spiceNum(m.sf / m.rf) + '*' + sp('(-' + vv + '-' + spiceNum(m.vf) + ')/' + spiceNum(m.sf));
        L.push('* TVS: VBR ' + spiceNum(m.vbr) + ' V, Rdyn ' + spiceNum(m.rd) + ' Ohm, ' + (m.bi ? 'bidirectional' : 'unidirectional'));
        L.push('BTVS ' + nn(p.a) + ' ' + nn(p.b) + ' I=' + ex);
        return;
      }
      if (p.t === 'R') L.push(id('R', base) + ' ' + nn(p.a) + ' ' + nn(p.b) + ' ' + spiceNum(p.v));
      else if (p.t === 'C') L.push(id('C', base) + ' ' + nn(p.a) + ' ' + nn(p.b) + ' ' + spiceNum(p.v));
      else if (p.t === 'L') L.push(id('L', base) + ' ' + nn(p.a) + ' ' + nn(p.b) + ' ' + spiceNum(p.v));
      else if (p.t === 'K') {
        var l1 = id('L', base + 'a'), l2 = id('L', base + 'b');
        L.push(l1 + ' ' + nn(p.a1) + ' ' + nn(p.b1) + ' ' + spiceNum(p.L1));
        L.push(l2 + ' ' + nn(p.a2) + ' ' + nn(p.b2) + ' ' + spiceNum(p.L2));
        L.push('K' + (++kcount) + ' ' + l1 + ' ' + l2 + ' ' + +(p.M / Math.sqrt(p.L1 * p.L2)).toPrecision(6));
      }
    });
    var op = nn(ckt.node('op')), on = nn(ckt.node('on'));
    var ton = Math.max(D * T - tr, 1e-12);
    L.push('* Switching load: DM input current pulse and switch node to chassis capacitance');
    if (opts.ac) {
      L.push('Idm ' + op + ' ' + on + ' AC 1');
    } else {
      L.push('Idm ' + op + ' ' + on + ' PULSE(0 ' + spiceNum(P['ld.i'] / D) + ' 0 ' + spiceNum(tr) + ' ' + spiceNum(tr) + ' ' + spiceNum(ton) + ' ' + spiceNum(T) + ')');
      if (P['ld.cpar'] > 0) {
        L.push('Vsw sw ' + on + ' PULSE(0 ' + spiceNum(P['src.vin']) + ' 0 ' + spiceNum(tr) + ' ' + spiceNum(tr) + ' ' + spiceNum(ton) + ' ' + spiceNum(T) + ')');
        L.push('Cpar sw 0 ' + spiceNum(P['ld.cpar']));
      }
    }
    if (!opts.ac) {
      L.push('Rload ' + op + ' ' + on + ' 1e9 ; the DC load current is in Idm');
      L.push('');
      L.push('.tran 0 ' + spiceNum(Math.max(200 * T, 1e-3)) + ' ' + spiceNum(100 * T) + ' ' + spiceNum(tr / 4));
      L.push('.options method=gear');
      L.push('* FFT of V(mp) in LTspice: View > FFT; for CISPR compare use dBuV = dBV + 120.');
    }
    L.push('.end');
    return L.join('\n');
  }

  var API = {
    PARAMS: PARAMS, PARAM_BY_ID: PARAM_BY_ID, defaults: defaults, resolveLoad: resolveLoad, CISPR25: CISPR25,
    buildCircuit: buildCircuit, dcOp: dcOp, prepare: prepare, runAC: runAC, runTransient: runTransient,
    harmonicRun: harmonicRun, sweepRun: sweepRun, receiver: receiver, trapHarm: trapHarm,
    capEff: capEff, indEff: indEff, tvsModel: tvsModel, tvsI: tvsI, cFromSfr: cFromSfr, spice: spice, spiceNum: spiceNum, logspace: logspace,
    transient: transient, scenarioA: scenarioA, scenarioB: scenarioB, transientProbes: transientProbes
  };

  // Web Worker: { id, P, what: 'ac' | 'tran' } -> { id, what, result }
  if (typeof self !== 'undefined' && typeof importScripts === 'function' && typeof document === 'undefined') {
    self.onmessage = function (ev) {
      var m = ev.data;
      try {
        var r = m.what === 'tran' ? runTransient(m.P) : runAC(m.P);
        self.postMessage({ id: m.id, what: m.what, result: r });
      } catch (err) {
        self.postMessage({ id: m.id, what: m.what, error: String(err && err.stack || err) });
      }
    };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.EmiEngine = API;
})(typeof self !== 'undefined' ? self : this);
