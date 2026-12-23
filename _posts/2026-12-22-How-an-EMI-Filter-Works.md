---
title: "How an EMI Filter Works: Watch the Noise Move"
date: 2026-12-22 14:30:00 +0530
categories: [Hardware, EMC]
tags: [emi, emc, cispr25, lisn, pi-filter, common-mode-choke, spice, simulator, tutorial]
comments: true
math: true
toc: true
description: An animated guide and a full simulator for the input EMI filter of a DC/DC converter. See how the noise starts and what each filter part does, then design a real filter with every parasitic against CISPR 25, with transients, stability and a SPICE netlist.
image:
  path: https://i.postimg.cc/wv0CFzr4/Evaluation-Board-Multiple-Line-Filter.jpg
  lqip: https://i.postimg.cc/wv0CFzr4/Evaluation-Board-Multiple-Line-Filter.jpg
  alt: Evaluation Board Multiple Line Filter
---

A switching converter draws its input current in pulses. Those pulses, and the fast edges of the switch node, are what the EMC lab measures as **conducted emissions** on the supply wires. The input filter is what keeps them under the CISPR 25 limits, and it is easy to get wrong: a capacitor loses most of its value at DC bias, a choke turns into a capacitor above its self resonance, and an undamped pi filter can make the converter oscillate.

A buck converter makes two kinds of noise, and each needs its own filter:

- **Differential mode** flows between V+ and V−. The converter takes its input current in gulps. The **pi filter** and the **X capacitor** deal with it.
- **Common mode** leaves on both wires together and comes back through the metal case. The fast switch node pushes it out through a few picofarads of stray capacitance. The **Y capacitors** and the **common mode choke** deal with it.

This page has two tools that work together:

1. **The playground** shows the noise moving through the filter with ideal parts, so you can learn what each part does and get a first set of values.
2. **The detailed simulator** further down models every part with its parasitics, the LISN and cable of the test bench, and the transients. Press **Open this design in the detailed simulator** in the playground to carry your design across.

Both use the same converter inputs: input voltage, switching frequency, output voltage and output current. The simulator works out the duty cycle and the input current from them, so the two cannot disagree on the load.

## The playground

The example below is the input filter of a generic 9–32 V to 3.3 V, 1 A buck running at 1 MHz.

1. Press **Play all lessons** for the full tour (about a minute and a half), or tap any part to remove it.
2. Enter your switching frequency and press **Calculate my filter** to get standard values for your own converter.
3. Change the values of designs A to E and compare them in the same graphs. Your designs stay in this browser.
4. Pick the CISPR 25 class at the top (Class 5 is the strictest). Press **Designs A–E: on** to hide the design tabs and work on one filter only.

**Margin** is how far the noise stays under the limit, in dB: margin = limit − noise. +6 dB means the noise is half of what is allowed and +20 dB a tenth. A negative margin fails. Aim for at least 6 dB to cover the spread between parts and test setups.

**Why the spectrum has so few lines.** A converter that switches at 1 MHz only makes noise at 1, 2, 3 … MHz, so there are just 30 harmonics below 30 MHz. Each stick in the spectrum is one of them; open **List every harmonic** under the graphs for the exact numbers. The playground uses ideal parts to keep the lessons clear. The [detailed simulator](#the-detailed-simulator) adds parasitics, resonances and the receiver bandwidths.

{% include emi-filter-playground.html %}

## What each part does

Every part in the filter has one main job. Here they are in the order the noise meets them, from the converter out to the supply cable. The numbers are for the example design (design A in the playground) at 1 MHz, the switching frequency, which is where the biggest noise line sits. The name in brackets is the one the detailed simulator uses.

### Input capacitor at the converter, Cin (C2)

**Cin supplies the converter's current pulses, so they don't have to come all the way from the supply.** It is the first and most important part of the filter.

**How it works:** the buck switch takes current in gulps, about 1 A for a tenth of each period and nothing for the rest. Cin sits right at the switch and gives out that pulse, then refills slowly from the supply between pulses. The supply wires see a smooth current with a small ripple on top, instead of the full square pulse.

**In the example design:** 10 µF of ceramic is about 5.6 µF at 32 V after the DC-bias loss. The ripple on it is about 17 mV peak to peak, and it carries about 0.31 A RMS. At 9 V input the duty rises to 40 % and the ripple current to about 0.49 A, which is the worst case.

**What to check when choosing one**
- **Capacitance at your voltage:** read the DC-bias curve in the datasheet. A 10 µF X7R part rated 50 V can lose half its value at 32 V.
- **Ripple current rating:** it must be above the worst case, at the lowest input voltage.
- **Placement:** as close to the switch and its ground as you can. The loop from Cin through the switch and back is the loop that makes the noise; every millimetre adds inductance.

### Damping capacitor, Cd with its ESR Rd (Cd)

**Cd stops the filter from ringing, so it keeps the converter stable.** It does almost nothing for the noise itself.

**How it works:** the filter inductor and Cin form an LC circuit with a resonance, 67 kHz here. Ceramic capacitors have almost no resistance, so at that frequency the filter's output impedance shoots up to tens of ohms. The converter sees that peak, and because a converter behaves like a negative resistance (see the stability maths below), the two together can oscillate. Cd is a bulk capacitor, usually an electrolytic, whose ESR is a resistor in series with it. That resistor soaks up the energy at the resonance and flattens the peak.

**In the example design:** the damping target is $\sqrt{L_f / C_{in}} = \sqrt{1\ \mu\text{H} / 5.6\ \mu\text{F}} \approx 0.42\ \Omega$. Cd is 22 µF with 0.3 Ω, which is close, and about 4 times Cin, which is the usual rule of thumb.

**What to check when choosing one**
- **ESR:** near $\sqrt{L_f / C_{in}}$. Too low and it doesn't damp; too high and it doesn't connect. A polymer capacitor often has too little ESR for this job.
- **Capacitance:** at least 4 times Cin, so it can hold the resonance down.
- **Voltage and ripple current rating:** like any capacitor on the input.

### Filter inductor, Lf (L+)

**Lf blocks the differential mode noise on its way to the supply.** Together with Cin and Cf it makes the pi filter.

**How it works:** an inductor's impedance rises with frequency ($Z_L = 2\pi f L$). The DC current passes with only the small drop of its resistance, but the 1 MHz ripple meets a high impedance and most of it stays in Cin.

**In the example design:** 1 µH is about 6.3 Ω at 1 MHz, against about 0.02 Ω for Cf. The noise current is divided by roughly that ratio, which is where most of the pi filter's 49 dB comes from.

**What to check when choosing one**
- **Saturation current:** above your highest input current, with margin. A saturated inductor loses its inductance exactly when the current is highest.
- **Self-resonant frequency (SRF):** above it the inductor behaves like a capacitor and stops blocking. Pick one with an SRF well above 30 MHz if you can.
- **DC resistance:** lower means less drop and heat. A shielded part also leaks less magnetic field onto the board.

The simulator can add a second inductor in the return line (L−). It filters common mode a little as well, but costs a part; most designs leave it out.

### Filter capacitor, Cf (C1)

**Cf shorts the ripple that got past Lf, before it reaches the cable.** It is the other half of the LC filter.

**How it works:** a capacitor's impedance falls with frequency ($Z_C = 1/2\pi f C$). Lf turns the ripple into a small current, and Cf gives that current an easier path back than the supply wires.

**In the example design:** 10 µF (about 5.6 µF at 32 V) is about 0.02 Ω at 1 MHz. Its lead inductance of about 1 nH makes it self-resonate near 2 MHz; above that it acts like a small inductor and the filter slowly loses attenuation at the higher harmonics.

**What to check when choosing one**
- **Capacitance at your voltage,** as for Cin.
- **ESL and placement:** a small package with short, wide traces to ground. A 100 nF part in parallel helps above the SRF.

### X capacitor, Cx

**Cx shorts the differential mode noise right at the cable entry.** It is a second, smaller line of defence after the pi filter.

**How it works:** it connects V+ to V−. Any differential noise that reaches it, including noise picked up on the board after the pi filter, goes through it instead of out along the cable. Placed after the choke, it also works with the choke's leakage inductance as a second small LC filter.

**In the example design:** 2.2 µF is about 0.1 Ω at 1 MHz, against the 50 Ω the LISN shows, so almost all the differential noise that reaches it is shorted.

**What to check when choosing one**
- **Voltage rating** with the same DC-bias check as the others.
- **Placement:** close to the connector, so nothing on the board can couple noise in after it.

### Common mode choke, Lcm (CMC)

**The common mode choke blocks common mode noise from reaching the supply cable, while letting the normal supply current through.** The Y capacitors divert the noise; the choke makes the path to the cable harder to take.

**How it works:** it has two windings on one core, one in each supply wire.
- **Supply current and differential noise** go out on one wire and back on the other. Their magnetic fields cancel in the core, so the choke barely affects them, and the DC current doesn't saturate the core.
- **Common mode noise** flows the same way in both wires. The fields add, so the choke acts as a large impedance.

**In the example design:** 10 µH is about 63 Ω to common mode noise at 1 MHz, while the Y capacitors are below 1 Ω. Most of the noise therefore goes back through the Y capacitors. Doubling the choke gives up to about 6 dB less common mode noise.

**Leakage inductance helps too.** The two windings never couple perfectly, and the leftover inductance, $(1 - K)L$ per winding, filters some differential noise. With K = 0.995, a 10 µH choke leaves about 0.1 µH in the loop. A 20 µH choke with K = 0.97 leaves about 1.2 µH, more than Lf itself, which is why a looser choke can pass where a tighter one fails.

**What to check when choosing one**
- **Impedance curve:** look at the impedance at your noise frequencies, not just the µH value. Above its self-resonance the choke blocks less and less.
- **Rated current:** above your highest input current, which comes at the lowest input voltage.
- **DC resistance:** lower means less voltage drop and heat.
- **Voltage rating:** it must suit your highest input voltage.

### Y capacitors, Cy

**The main job of the Y capacitors is to reduce common mode noise.** They give it a short path back to the converter through the metal case, so less of it flows out along the supply cable and into the LISN.

**How it works:**
1. The switch node pushes a small noise current through the stray capacitance into the metal case (10 pF in the example).
2. That current has to get back to the converter. Without Y capacitors, it returns through the LISN and both supply wires, so it is measured as noise.
3. The Y capacitors connect each supply wire to the case, so most of the current returns through them instead.

**In the example design:** each 220 nF Y capacitor is about 0.8 Ω at 1 MHz, far below the 63 Ω of the choke and the 13 Ω of the two LISNs in parallel. The choke blocks the noise while the Y capacitors divert it, so they work best together.

**X or Y capacitor?**
- **X** connects plus to minus, and reduces differential noise.
- **Y** connects each wire to the case, and mainly reduces common mode noise.

**What to check when choosing one**
- **Short connections:** long leads or traces to the case add inductance, which makes Y capacitors much less effective at high frequency.
- **Size:** on AC mains, safety limits on leakage current keep Y capacitors small, usually a few nF. A 9–32 V DC input has no such limit, so 220 nF is possible. Still check the voltage rating and any isolation needed between the supply and the case.

### TVS diode (simulator only)

**The TVS protects the converter from voltage spikes on the supply.** It is not part of the noise filter, but it sits at the same input.

**How it works:** below its breakdown voltage it does nothing, apart from a little capacitance. When a spike pushes the voltage above breakdown, it starts to conduct and clamps the voltage, taking the spike's energy as heat.

**What to check when choosing one**
- **Stand-off voltage (VRWM):** above the highest normal input, so it never conducts in normal use.
- **Clamping voltage (VC):** below the converter's absolute maximum input at the surge current. With a 32 V input and a 40 V converter these two often don't both fit, which is the time to pick a converter rated higher.
- **Peak pulse power:** above the energy of the test pulse your standard asks for.

### Stray capacitance and layout (simulator only)

**The layout decides how well the filter works at high frequency.** No part on the list can fix a bad one.

**How it works:** a fraction of a picofarad between the noisy side and the clean side of the filter lets high frequency noise jump straight past it. The simulator models this with 0.1 pF on each line by default. Keep the input connector and the filter away from the switch node and the converter's inductor, and keep the filter's ground short and solid.

## The maths behind it

**Attenuation** is how many times smaller the noise gets, written in dB:

$$ A = 20\,\log_{10}\left(\frac{V_{in}}{V_{out}}\right) $$

So 20 dB is 10 times smaller, 40 dB is 100 times and 60 dB is 1000 times.

**Impedance** is resistance to AC. An inductor blocks more as the frequency rises, and a capacitor blocks less:

$$ Z_L = 2\pi f L \qquad Z_C = \frac{1}{2\pi f C} $$

**Pi filter.** The filter inductor $L_f$ and capacitor $C_f$ start to work above their corner frequency:

$$ f_0 = \frac{1}{2\pi\sqrt{L_f C_f}} \qquad A \approx 20\,\log_{10}\left(\left(\frac{f}{f_0}\right)^2 - 1\right) $$

With 1 µH and 5.6 µF (10 µF after DC-bias loss), $f_0$ is 67 kHz and the attenuation at 1 MHz is about 47 dB. The playground shows about 49 dB, because it also counts the capacitor's lead inductance and how the parts load each other.

**Common mode choke.** The Y capacitors set the noise voltage, and the choke divides it against the LISN:

$$ V_{LISN} = V_Y \cdot \frac{|Z_{LISN}|}{|Z_{LISN} + Z_{choke}|} $$

At 1 MHz a 1.8 µH choke is only about 11 Ω, but 10 µH is about 63 Ω, against about 13 Ω for the two LISNs in parallel. That is why changing this one part turns a fail into a pass here.

**The converter as a load.** A buck draws its input current only while the switch is on, as a pulse of about $I_{out}$ for a fraction $D$ of each period:

$$ D \approx \frac{V_{out}}{V_{in}} \qquad I_{in} = \frac{V_{out}\,I_{out}}{\eta\,V_{in}} \qquad I_{pulse} = \frac{I_{in}}{D} \approx \frac{I_{out}}{\eta} $$

The duty cycle sets how the noise spreads over the harmonics, so it matters as much as the current. A 3.3 V output from 32 V runs at about 10 % duty; from 12 V at about 28 %.

**Stability.** A converter takes more current when its input voltage drops, so it behaves like a negative resistance. The filter's output impedance must stay well below it:

$$ |Z_{out}| \ll |Z_{in}| = \frac{V_{in}^2\,\eta}{P_{out}} $$

A gap of 6 dB or more is the usual rule, checked at the lowest input voltage.

## The detailed simulator

The simulator models the whole chain, the way it sits on the test bench:

```
DC input ─ LISN (CISPR 25 AN) ─ cable ─ TVS ─ CMC filter (X cap, choke, Y caps) ─ pi filter ─ switching load
```

Every part can be switched on or off, and every value, including the parasitics, can be changed. All the plots follow at once. Its C1, L and C2 are the playground's Cf, Lf and Cin, and its Cd with its ESR is the playground's Cd and Rd.

{% include emi-filter-sim.html %}

### How to use the simulator

- **Press Open this design in the detailed simulator** in the playground to start from the design you just made. It copies the parts, the switching frequency, the input voltage, Vout and Iout, the CISPR class and your margin.
- **Click a part in the schematic** (or a tab above the parameters) to edit it. Type a value with an SI prefix (`4.7u`, `10n`, `2k2`, `1meg`) or drag the slider. The arrow keys in a field step the value.
- **The chips under the schematic** switch parts on and off. Switching off the **CMC filter** removes the choke, X and Y capacitors together and connects the cable straight to the pi filter. With the CMC on, the X and Y capacitors can still be switched off one by one. The same works for the pi filter and its C1, L, C2 and Cd. The **TVS** chip adds a TVS diode across the input.
- **The tiles** above the parameters sum up the design: CISPR 25 margin, stability margin, transient peak and how many checks fail. Click one to open its plot.
- **Full screen** puts the parameters next to the plots, which is the easiest way to play with it on a big screen.
- Your values stay in this browser. **Reset** brings back the default design.

### What is in the model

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
| Load | A buck-type converter: a trapezoidal input current pulse of $I/D$ with set rise and fall time, plus the switch node coupling to chassis through a parasitic capacitance (the common mode source). Give it as output voltage, output current and efficiency (the default), or as input current and duty cycle. |

Capacitors lose capacitance with DC voltage as $C = C_0\,(1 - \text{loss}\cdot(V/V_r)^{0.7})$, which follows the shape of typical X7R curves; set the loss to 0 for C0G, film or electrolytic parts. Inductors follow $L = L_0 / (1 + \tfrac{3}{7}(I/I_{sat})^4)$. Both are worked out at the DC operating point before every run, so the plots always use the values the parts really have in circuit.

### What each plot tells you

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

### How accurate is it?

The solver is a modified nodal analysis of the full netlist: complex AC at every harmonic, and a Gear-2 (BDF2) transient, the same method SPICE uses with `method=gear`. I checked it against ngspice on the same netlists, for several setups (with and without the CMC, one or two ANs, the X capacitor before or after the choke, a second inductor in the return line, and with the TVS off and clamping):

- AC, 10 kHz to 108 MHz: within **0.001 dB** for both the differential and the common mode path.
- Hot-plug transient: the **same peak voltage** to the millivolt.

The script is `tools/emi-filter/check.js` in the blog's repository, so the check can be run again after any change.

### Why the playground and the simulator can show different margins

Even with the same parts, the two tools will not give the same number, and the difference is the point of having both:

- **Real parts.** The playground uses fixed losses (ceramic capacitors at 56 % of their value, small ESR and ESL). The simulator works out each capacitor's value at its real DC voltage and uses the ESR, ESL and self resonance you give it. A bulk capacitor with 1 Ω of ESR in place of a ceramic one, for example, costs several dB at 1 MHz.
- **The worst line.** The simulator measures the + line and the − line through their own LISNs, and its verdict tile takes the worse one. The CISPR 25 plot shows the line you pick.
- **The receiver.** The simulator reads the spectrum with the real receiver bandwidths and detectors; the playground compares each harmonic with the average limit.
- **The choke.** The simulator's choke has leakage inductance, which adds differential mode filtering, and winding capacitance, which takes common mode filtering away at high frequency.

If the simulator fails where the playground passes, open **Attenuation**: the band where the solid line drops below the dots is where the filter is short, and the differential or common mode split tells you which part to change.

## What it leaves out

The playground is a learning tool. It stops at 30 MHz, because above that the board layout decides the result. The 10 pF of stray capacitance, the 10 ns edges and the DC-bias losses are assumed values, and so are the parts the auto design picks from: check the current rating, voltage rating and self-resonance of the real ones.

The simulator goes further, but it still leaves out some things, so you know where the real board can differ:

- The converter is a current pulse and a switch node edge. Ringing of the switch node, diode recovery and the converter's own layout are not in it.
- Parts are linear at their DC operating point. Saturation is applied to the DC current, not cycle by cycle, and ferrite permeability is modelled through the impedance peak only.
- The quasi-peak and average readings are estimates when the switching frequency is close to or below the receiver bandwidth.
- Radiated emissions and coupling between parts on the board are not modelled.

Use the playground to understand the filter, the simulator to choose the parts and see why a design passes or fails, then confirm it with a pre-scan on the bench.
