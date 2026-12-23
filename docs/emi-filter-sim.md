# EMI filter simulator

An interactive conducted-emissions simulator for a DC input filter, used in the
post `_posts/2026-12-22-How-an-EMI-Filter-Works.md`, below the playground (the older
stand-alone post is kept in `_drafts/2026-12-20-EMI-Filter-Simulator.md`).

The load is given as output voltage, output current and efficiency by default
(`ld.mode = out`); the engine then works out `ld.d = Vout·1.008 / Vin` and
`ld.i = Vout·Iout / (η·Vin)` in `resolveLoad()` before every run. With
`ld.mode = in` the input current and duty cycle are typed directly.

```
DC input - CISPR 25 LISN - cable - TVS (optional) - CMC (X cap, choke, Y caps) - pi filter - switching load
```

## Put it in a post

```liquid
{% include emi-filter-sim.html %}
```

## Files

| File | What it does |
| --- | --- |
| `_includes/emi-filter-sim.html` | Loads the CSS and JS and places the simulator |
| `assets/js/emi-filter-engine.js` | The circuit maths: netlist, DC point, AC and transient solvers, CISPR 25 limits, SPICE export. Runs in a Web Worker, also loads in Node. |
| `assets/js/emi-filter-sim.js` | Schematic, parameter panel, plots, design checks |
| `assets/css/emi-filter-sim.css` | Styles, light and dark mode from Chirpy's variables |
| `tools/emi-filter/check.js` | Compares the engine with ngspice |

## Change a default or add a parameter

Every parameter is one line in `PARAMS` at the top of
`assets/js/emi-filter-engine.js`: id, block, label, unit, default, slider range
(`log: 1` for a log slider) and help text. The panel builds itself from that
list. To use a new parameter in the circuit, read `P['its.id']` in
`buildCircuit`.

## Check the engine against ngspice

```sh
sudo apt install ngspice
node tools/emi-filter/check.js
```

It solves several filter setups in both the engine and ngspice and prints the
largest AC difference (dB) and the transient peak difference. At the time of
writing: AC within 0.001 dB, transient peaks identical.

## Notes

- The TVS is the only nonlinear part. Each transient step solves the linear
  circuit once and then the TVS against its Thevenin equivalent (a scalar
  Newton solve), so it costs almost nothing. In AC it is its small-signal
  conductance at the DC point plus Cj and its lead inductance. The SPICE export
  writes it as a B source with the same I-V equation.

- CISPR 25 limits are the conducted emissions, voltage method table of
  Ed.4 (2016), which Ed.5 (2021) keeps.
- Values the visitor changes are kept in `localStorage` under
  `emi-filter-sim:v1`. Reset clears them.
