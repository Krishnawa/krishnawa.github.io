---
title: "How an EMI Filter Works: Watch the Noise Move"
date: 2026-12-22 14:30:00 +0530
categories: [Hardware, EMC]
tags: [emi, emc, cispr25, pi-filter, common-mode-choke, tutorial]
comments: true
math: true
toc: true
description: An animated, interactive guide to the input EMI filter of a DC/DC converter. See how the noise starts, what X caps, Y caps, the pi filter and the common mode choke do, and what attenuation in dB really means.
---

A buck converter makes two kinds of noise, and each needs its own filter:

- **Differential mode** flows between V+ and V−. The converter takes its input current in gulps. The **pi filter** and the **X capacitor** deal with it.
- **Common mode** leaves on both wires together and comes back through the metal case. The fast switch node pushes it out through a few picofarads of stray capacitance. The **Y capacitors** and the **common mode choke** deal with it.

The example below is the input filter of a generic 9–32 V to 3.3 V, 1 A buck running at 1 MHz.

1. Press **Play all lessons** for the full tour (about a minute and a half), or tap any part to remove it.
2. Enter your switching frequency and press **Calculate my filter** to get standard values for your own converter.
3. Change the values of designs A to E and compare them in the same graphs. Your designs stay in this browser.
4. Pick the CISPR 25 class at the top (Class 5 is the strictest). Press **Designs A–E: on** to hide the design tabs and work on one filter only.

**Margin** is how far the noise stays under the limit, in dB: margin = limit − noise. +6 dB means the noise is half of what is allowed and +20 dB a tenth. A negative margin fails. Aim for at least 6 dB to cover the spread between parts and test setups.

**Why the spectrum has so few lines.** A converter that switches at 1 MHz only makes noise at 1, 2, 3 … MHz, so there are just 30 harmonics below 30 MHz. Each stick in the spectrum is one of them; open **List every harmonic** under the graphs for the exact numbers. This playground uses ideal parts to keep the lessons clear. The [full simulator](/posts/EMI-Filter-Simulator/) adds parasitics, resonances and the receiver bandwidths.

{% include emi-filter-playground.html %}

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

At 1 MHz a 1.8 µH choke is only about 11 Ω, but 10 µH is about 63 Ω. That is why changing this one part turns a fail into a pass here.

**Stability.** A converter takes more current when its input voltage drops, so it behaves like a negative resistance. The filter's output impedance must stay well below it:

$$ |Z_{out}| \ll |Z_{in}| = \frac{V_{in}^2\,\eta}{P_{out}} $$

A gap of 6 dB or more is the usual rule, checked at the lowest input voltage.

## What it leaves out

This is a learning tool. It stops at 30 MHz, because above that the board layout decides the result. The 10 pF of stray capacitance, the 10 ns edges and the DC-bias losses are assumed values, and so are the parts the auto design picks from: check the current rating, voltage rating and self-resonance of the real ones.

To design a real filter, use the [EMI Filter Simulator]({% post_url 2026-12-20-EMI-Filter-Simulator %}), then confirm it with a pre-scan.
