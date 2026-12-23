---
title: "EMI Filter Simulator: LISN, CMC and Pi Filter against CISPR 25"
date: 2026-12-20 10:00:00 +0530
categories: [Hardware, EMC]
tags: [emi, emc, cispr25, lisn, pi-filter, common-mode-choke, spice, simulator]
comments: true
math: true
toc: true
description: An interactive EMI input filter simulator for DC/DC converters. Change any part and see the conducted emissions against CISPR 25, the insertion loss, every part's real impedance, the start-up and load-disconnect transients and a SPICE netlist update at once.
image:
  path: https://i.postimg.cc/wv0CFzr4/Evaluation-Board-Multiple-Line-Filter.jpg
  lqip: https://i.postimg.cc/wv0CFzr4/Evaluation-Board-Multiple-Line-Filter.jpg
  alt: Evaluation Board Multiple Line Filter
---

A switching converter draws its input current in pulses. Those pulses, and the fast edges of the switch node, are what the EMC lab measures as **conducted emissions** on the supply wires. The input filter is what keeps them under the CISPR 25 limits, and it is easy to get wrong: a capacitor loses most of its value at DC bias, a choke turns into a capacitor above its self resonance, and an undamped pi filter can make the converter oscillate.

So I built a simulator for the whole chain, the way it sits on the test bench:

```
DC input ─ LISN (CISPR 25 AN) ─ cable ─ TVS ─ CMC filter (X cap, choke, Y caps) ─ pi filter ─ switching load
```

Every part can be switched on or off, and every value, including the parasitics, can be changed. All the plots follow at once.

{% include emi-filter-sim.html %}

## How to use it

- **Click a part in the schematic** (or a tab above the parameters) to edit it. Type a value with an SI prefix (`4.7u`, `10n`, `2k2`, `1meg`) or drag the slider. The arrow keys in a field step the value.
- **The chips under the schematic** switch parts on and off. Switching off the **CMC filter** removes the choke, X and Y capacitors together and connects the cable straight to the pi filter. With the CMC on, the X and Y capacitors can still be switched off one by one. The same works for the pi filter and its C1, L, C2 and Cd. The **TVS** chip adds a TVS diode across the input.
- **The tiles** above the parameters sum up the design: CISPR 25 margin, stability margin, transient peak and how many checks fail. Click one to open its plot.
- **Full screen** puts the parameters next to the plots, which is the easiest way to play with it on a big screen.
- Your values stay in this browser. **Reset** brings back the default design.

## What is in the model

| Block | Model |
| --- | --- |
| DC input | Ideal source with internal resistance and lead inductance |
| LISN | CISPR 25 artificial network on each line: 5 µH, 1 µF on the supply side, 0.1 µF to a 50 Ω receiver with a 1 kΩ bleed. The return line can go through its own AN (remote ground) or be grounded at the EUT. |
| Cable | Resistance and inductance per wire, coupling between the + and − wires, capacitance to chassis and between the wires |
| TVS diode | Optional, across the input on the EUT side of the cable, before the CMC filter. Unidirectional (it conducts forward on reverse polarity) or bidirectional. Off below VBR, then a dynamic resistance $(V_C - V_{BR}) / I_{PP}$ from the datasheet, with junction capacitance and lead inductance. |
| CMC | Two coupled windings (inductance, coupling K, DC resistance). The SFR sets the winding capacitance, the impedance peak sets the core loss, plus the capacitance between the windings. Leakage $(1-K)L$ is the choke's differential inductance. |
| X and Y caps | Capacitance with ESR and ESL, DC-bias loss, rated voltage, voltage derating and ripple current rating |
| Pi filter | C1, L on the + line, an optional L on the return line, C2 and a damping capacitor Cd (bulk electrolytic, whose ESR damps the LC resonance) |
| Inductors | DC resistance, soft saturation (70 % of L at Isat), SFR (winding capacitance) and impedance peak (core loss) |
| Layout | A stray capacitance from the filter input to the load side on each line (0.1 pF by default). It is what caps the real high-frequency attenuation; set it to 0 for a perfect layout. |
| Load | A buck-type converter: a trapezoidal input current pulse of $I/D$ with set rise and fall time, plus the switch node coupling to chassis through a parasitic capacitance (the common mode source) |

Capacitors lose capacitance with DC voltage as $C = C_0\,(1 - \text{loss}\cdot(V/V_r)^{0.7})$, which follows the shape of typical X7R curves; set the loss to 0 for C0G, film or electrolytic parts. Inductors follow $L = L_0 / (1 + \tfrac{3}{7}(I/I_{sat})^4)$. Both are worked out at the DC operating point before every run, so the plots always use the values the parts really have in circuit.

## What each plot tells you

**Spectrum (FFT).** The voltage at the LISN receiver port at every switching harmonic up to 108 MHz. Each harmonic is solved exactly in the full circuit, which is the same as an FFT of the steady state, without window or leakage errors. Grey is the same converter with no filter. You can also split the signal into its common mode and differential parts, which tells you whether the choke or the pi filter needs the work.

**CISPR 25.** A receiver estimate with the real bandwidths (9 kHz below 30 MHz, 120 kHz above) against the peak, quasi-peak and average limits of the class you pick, and a table of the margin in every band. When the switching frequency is well above the receiver bandwidth, every detector reads the same as the line itself. When it is not, the peak adds the lines that fall in the bandwidth and the average is an estimate.

**Attenuation.** Insertion loss in the real setup: the LISN voltage without the filter divided by the voltage with it, for differential and common mode. Solid lines are the real parts, dashed lines the ideal ones, so you see exactly where ESL, winding capacitance and DC-bias loss cost you. The dots are the attenuation each harmonic needs to meet the average limit with your margin.

**Components.** The impedance of every part against its ideal value, with the self resonance marked.

**Transients.** The full circuit in the time domain:
- *Hot-plug*: the input steps from 0 V to Vin (the "voltage connected" case) and the plot runs for 1 ms. Or pick *Spike* to add a pulse of ΔV on top of Vin for a set width, 1 ms by default.
- *Load disconnect*: the converter stops drawing current at once, and the inductors push their energy into the capacitors.

With the TVS on, pick *Spike* to see it clamp: the plots show the TVS current, and the table gives its peak current and power, which the design check compares with IPP and the peak pulse power rating. The TVS is the one nonlinear part, and it is solved exactly at every time step.

The plots show the minimum and maximum of each time slice, so a 10 ns spike is never lost in a 1 ms plot. The table lists the peaks, overshoot and settling time, which the design check compares with the capacitor ratings, the inductor saturation current and the converter's absolute maximum input.

**Stability.** The filter's output impedance against the converter's input impedance $|V^2/P|$ (Middlebrook's criterion). The converter only behaves as a negative resistance inside its control loop bandwidth, so the margin is checked up to $f_{sw}/5$, and it should be 6 dB or more there. If it is not, raise the damping: an electrolytic Cd with ESR near $\sqrt{L/C_2}$ is the usual cure.

**Ripple.** The voltage ripple at the converter input and the RMS ripple current in each capacitor and inductor, against their ratings.

**Design check.** Every rule in one table: EMI margin, pi resonance below $f_{sw}/10$, stability, capacitor voltage after derating, capacitance left at DC bias, ripple currents, inductor current against rating and saturation, losses, DC drop and transient peaks.

**SPICE.** The same circuit as a netlist for LTspice or ngspice, with every parasitic and the derated values, so you can check anything here in your own simulator.

## How accurate is it?

The solver is a modified nodal analysis of the full netlist: complex AC at every harmonic, and a Gear-2 (BDF2) transient, the same method SPICE uses with `method=gear`. I checked it against ngspice on the same netlists, for several setups (with and without the CMC, one or two ANs, the X capacitor before or after the choke, a second inductor in the return line, and with the TVS off and clamping):

- AC, 10 kHz to 108 MHz: within **0.001 dB** for both the differential and the common mode path.
- Hot-plug transient: the **same peak voltage** to the millivolt.

The script is `tools/emi-filter/check.js` in the blog's repository, so the check can be run again after any change.

What it leaves out, so you know where the real board can differ:

- The converter is a current pulse and a switch node edge. Ringing of the switch node, diode recovery and the converter's own layout are not in it.
- Parts are linear at their DC operating point. Saturation is applied to the DC current, not cycle by cycle, and ferrite permeability is modelled through the impedance peak only.
- The quasi-peak and average readings are estimates when the switching frequency is close to or below the receiver bandwidth.
- Radiated emissions and coupling between parts on the board are not modelled.

Use it to choose parts and to understand why a design passes or fails, then confirm on the bench.
