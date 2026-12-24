---
title: "EMI and EMC Basics: Learn It with Water, Then Try It on Your Board"
date: 2026-12-25 01:00:00 +0530
categories: [Hardware, EMC]
tags: [emi, emc, signal-integrity, return-path, termination, crosstalk, decoupling, ground-bounce, pi-filter, common-mode-choke, cispr25, kicad, boardwave, tutorial]
comments: true
math: true
toc: true
media_subpath: /assets/img/EMI_EMC_Basics/
description: Seven short lessons on board noise, each starting with water and ending in a simulator. Fast edges, return paths, reflections, crosstalk, capacitors, ground bounce and cables, then a full pi filter and common mode choke design for a 9 to 32 V vehicle input.
image:
  path: cover.webp
  alt: A pump and two pipes, the water picture of a signal and its return path
---

Most board noise problems come from fast edges, broken return paths and weak supplies. Each of these seven short lessons starts with water or another everyday picture. Then it shows the same thing on a board, and then in BoardWave.

The tool is [BoardWave](https://github.com/Krishnawa/boardwave), my free and open-source simulator for KiCad boards. You can read the lessons without it, but it is more fun to run them yourself.

> The numbers in this post are calculated or simulated. They haven't been measured in a lab.
{: .prompt-info }

> Every drawing follows the light or dark theme of this page. The BoardWave window itself is always dark.
{: .prompt-tip }

<style>.content .table-wrapper > table td { white-space: normal; min-width: 5.5rem; } @media (max-width: 600px) { .content .w-75 { width: 100% !important; } } html[data-mode=light] .preview-img > img { content: url(/assets/img/EMI_EMC_Basics/cover-light.webp); } @media (prefers-color-scheme: light) { html:not([data-mode]) .preview-img > img { content: url(/assets/img/EMI_EMC_Basics/cover-light.webp); } }</style>

## The big idea

A tap drips at night. The wall carries the sound, and you can’t sleep. You can fix the tap, block the sound in the wall, or wear earplugs.

Every noise problem has three parts: a **source** that makes noise, a **path** that carries it, and a **victim** that it upsets. Weaken any one of them and the problem shrinks.

![Noise needs a source, a path and a victim](light/source-path-victim.svg){: .light w="880" h="464" }
![Noise needs a source, a path and a victim](dark/source-path-victim.svg){: .dark w="880" h="464" }

- **EMI** (electromagnetic interference) is the unwanted noise itself.
- **EMC** (electromagnetic compatibility) is the goal: your product doesn’t disturb others, and others don’t disturb it.

## Six words to know

- **Net:** all the copper that joins the same pins, such as `CLK` or `GND`.
- **Plane:** a large copper area on one layer, usually ground.
- **Rise time:** how long a signal takes to go from low to high. A small number means a fast edge, which makes more noise.
- **Impedance (Ω):** how hard it is to push a changing current through something.
- **Inductance (nH):** what makes copper resist fast changes in current. Long, thin or looping paths have more.
- **dB:** a way to compare sizes. For fields and voltages, 6 dB is a factor of 2 and 20 dB is a factor of 10.

## Get ready

1. Start BoardWave and press **Open board**.
2. Choose `demo_board.kicad_pcb` in the `examples` folder of your BoardWave copy.
3. Pick a tool on the left, fill in its boxes, and press **Run**.
4. Read the picture in the middle, the graph below it, and the main numbers on the right. Yellow notes on the right are warnings.

![BoardWave window with the tool list on the left, the demo board in the middle and results on the right](screen-window.webp){: w="1560" h="940" }
_Tools and inputs on the left, the board in the middle, results on the right._

The experiments below were run on this board with BoardWave 0.3.0, so you should see the same numbers. Leave every box that isn’t mentioned as it is.

## Lesson 1: fast edges make the noise

**Remember this first:** a small rise time is a fast edge, and it makes **more** noise. A large rise time is a slow edge, and it makes **less**.

**Start with water.** Lower a big stone into a pond slowly, and you get one gentle swell. Drop the same stone in, and quick little ripples race out as well. The sudden move made the ripples.

A signal does the same. A sudden edge makes many quick ripples, and a gentle edge makes few.

In electronics, those ripples are called harmonics. Take these four steps slowly.

### Step 1: what a harmonic is

Look at the sea. There is one big, slow swell, with smaller and quicker waves riding on top. You see one shape, but it is many waves added together.

The smoothest wave there is, a **sine wave**, has only one frequency. It is like one clean whistle note.

Every other shape that repeats is a mix of several sine waves. The slowest one is at the clock’s own frequency. The others are at exact multiples of it. Those extra waves are the **harmonics**.

This is the mix inside a perfect square 50 MHz clock:

| Wave | Frequency | Strength |
|---|---|---|
| The clock itself | 50 MHz | 100 % |
| 3rd harmonic | 3 × 50 = 150 MHz | 33 % |
| 5th harmonic | 5 × 50 = 250 MHz | 20 % |
| 7th harmonic | 7 × 50 = 350 MHz | 14 % |

The even ones (100, 200, 300 MHz) are missing when the clock is high for exactly half the time. Real clocks are never that perfect, so they have weak even ones too.

### Step 2: why harmonics appear

Nobody adds them on purpose. The square shape can’t exist without them.

A single smooth wave can’t make a steep side or a flat top. Add the 3rd harmonic and the sides get steeper. Add the 5th and the top gets flatter. Each new wave brings the shape closer to a square.

Now watch it being built, one wave at a time:

![Animation: waves of 50, 150, 250 MHz and more add up until the shape looks like a square clock](light/harmonics-add-up.webp){: .light w="800" h="640" }
![Animation: waves of 50, 150, 250 MHz and more add up until the shape looks like a square clock](dark/harmonics-add-up.webp){: .dark w="800" h="640" }

It also works the other way round. When a chip switches its pin quickly between low and high, it makes all of these waves at once. They are real: a spectrum analyser shows each one as its own line, and each one can radiate.

**Why only exact multiples?** A 50 MHz clock repeats every 20 ns. Only waves that fit a whole number of cycles into 20 ns can repeat with it. One cycle is 50 MHz, two is 100 MHz, three is 150 MHz.

If you have met **Fourier** before, this is the same idea. A repeating signal is a sum of sine waves, called a Fourier series. For a square clock with frequency _f_:

$$
\begin{aligned}
\text{square}(t) =\ &\frac{4}{\pi}\left[\sin(2\pi f t) + \frac{1}{3}\sin(2\pi\, 3f\, t)\right.\\ &\left. +\ \frac{1}{5}\sin(2\pi\, 5f\, t) + \cdots\right]
\end{aligned}
$$

The 1/3 and 1/5 are the 33 % and 20 % in the table above.

### Do only square waves have harmonics?

No. Every repeating shape has them, except a pure sine wave. The sharper the shape, the stronger its high harmonics.

![Four wave shapes and their harmonics](light/four-shapes.svg){: .light .w-75 w="880" h="948" }
![Four wave shapes and their harmonics](dark/four-shapes.svg){: .dark .w-75 w="880" h="948" }

- **A pure sine can still cause interference** at its own frequency. A strong 500 MHz sine can radiate at 500 MHz. But one known frequency is easier to filter than many.
- **Real sine waves aren’t perfect.** Amplifiers and diodes bend the shape a little, and that adds small harmonics.

### Step 3: why fast edges have stronger harmonics

A sudden jump needs fast waves to build it. A gentle slope can be built mostly from slow ones. So a slow edge still has harmonics, but the high ones are much weaker.

Think of a guitar string. A soft finger gives a mellow note. A hard pick on the same string gives the same note, but brighter, because its harmonics are stronger. The clock frequency is the note, and the edge is how you pluck it.

| Harmonic of a 50 MHz clock | 1 ns edge | 5 ns edge |
|---|---|---|
| 150 MHz | 32 % | 3 % |
| 250 MHz | 17 % | 5 % |
| 350 MHz | 10 % | 1 % |

The strengths are compared with the 50 MHz wave, calculated the same way BoardWave does it.

### Step 4: the knee frequency

Picture a walk downhill. At first the path slopes gently, and then it suddenly gets steep. The strength of the harmonics goes down in the same way.

Harmonics get weaker as their frequency goes up. At first they fade gently. After a certain point they fade much faster, so the line bends down like a knee. That point is the **knee frequency**:

$$
f_{\text{knee}} \approx \frac{0.35}{t_{\text{rise}}}
$$

For a 2 ns rise time:

$$
\begin{aligned}
f_{\text{knee}} &\approx \frac{0.35}{2\ \text{ns}} \\[4pt] &= 0.175\ \text{GHz} = 175\ \text{MHz}
\end{aligned}
$$

**What the knee is good for:**

- **Where to look.** Check the harmonics below the knee first. Here, those are 50 and 150 MHz.
- **What a filter must cover.** It should work at least up to the knee.
- **What a slower edge gains you.** A longer rise time moves the knee down, so fewer strong harmonics are left.

Don’t ignore everything above it. Higher frequencies radiate more easily, so a weak harmonic can still matter. In the 1 ns experiment below, the strongest estimated field is at 450 MHz, above the 350 MHz knee.

More examples:

| Rise time | Knee |
|---|---|
| 1 ns | 350 MHz |
| 2 ns | 175 MHz |
| 3 ns | about 117 MHz |
| 5 ns | 70 MHz |

Watch the knee move as the edge gets slower. The clock stays at 50 MHz all the time:

![Animation: the rise time goes from 1 to 5 ns, the knee moves from 350 down to 70 MHz and the harmonics shrink](light/rise-time-and-knee.webp){: .light w="800" h="760" }
![Animation: the rise time goes from 1 to 5 ns, the knee moves from 350 down to 70 MHz and the harmonics shrink](dark/rise-time-and-knee.webp){: .dark w="800" h="760" }

The clock frequency isn’t in the formula. **Only the rise time sets the knee.** It is a rule of thumb, not a wall, and some books use 0.5 instead of 0.35.

### Where does 0.35 come from?

You can skip this part and still use the formula. It comes from the simplest circuit that slows an edge: a resistor _R_ and a capacitor _C_.

![Rise time is measured from 10 % to 90 %](light/rise-time-rc.svg){: .light w="880" h="560" }
![Rise time is measured from 10 % to 90 %](dark/rise-time-rc.svg){: .dark w="880" h="560" }

Its rise time is:

$$
t_{\text{rise}} \approx 2.2\,RC
$$

The highest frequency it passes well, called its bandwidth, is:

$$
f = \frac{1}{2\pi RC}
$$

Put the first into the second, and _RC_ disappears:

$$
f \approx \frac{2.2}{2\pi\, t_{\text{rise}}} = \frac{0.35}{t_{\text{rise}}}
$$

### See the harmonics in BoardWave

In **Near field and emissions**, each corner of the blue line is one harmonic: 50, 150, 250 MHz and so on. To see the field of just one, type its frequency, such as `250`, in **Frequency to show** and run again.

**Try it: Near field and emissions**

1. Set **Net** to `CLK`. Keep the clock at 50 MHz and the rise time at 1 ns. Press **Run**.
2. Change **Rise time** to 3, run again, then try 5.

![Animation: the steps in Near field and emissions, with a 1 ns edge and then a 5 ns edge](light/howto-near-field.webp){: .light w="800" h="620" }
![Animation: the steps in Near field and emissions, with a 1 ns edge and then a 5 ns edge](dark/howto-near-field.webp){: .dark w="800" h="620" }

| Rise time | Distance below the limit |
|---|---|
| 1 ns | 12 dB |
| 3 ns | 17 dB |
| 5 ns | 22 dB |

![Magnetic field above the CLK track, with the emission graph below](screen-nearfield.webp){: w="864" h="878" }
_The 1 ns run. The glow stops where the track dives to an inner layer behind a plane._

**How to read it:** bright areas are where a small probe held above the board would pick up the most noise. In the graph, the blue line should stay below the orange limit line. **Closest to limit** is the smallest gap between them.

**What it teaches:** the clock stayed at 50 MHz, yet a slower edge cut the worst point by 10 dB, about 3 times.

**On your board:** use the slowest edge that still works. Lower the pin’s drive strength in firmware, or add a small series resistor beside the driver.

## Lesson 2: current always comes back

### Start with water

Think of water going round in a circle. A pump pushes it out through one pipe. The water must come back to the pump through another pipe, or the flow stops.

- **Return pipe right beside the first one:** the circle is long but very thin. It is a **small loop**.
- **A ditch blocks the return pipe:** the water has to go the long way round. Now it is a **big loop**.

![Animation: water flows from a pump and back. With a ditch in the way it takes a long detour](light/loop-water.webp){: .light .w-75 w="800" h="900" }
![Animation: water flows from a pump and back. With a ditch in the way it takes a long detour](dark/loop-water.webp){: .dark .w-75 w="800" h="900" }

### The same thing on a board

- The pump is the **chip** that sends the signal.
- The pipe going out is the **track**.
- The pipe coming back is the **ground layer** under the track. This is the return current.
- The ditch is a **gap** in that ground layer.

![Animation: return current flows in the ground beside the signal. With a gap in the ground it takes a long detour](light/loop-board.webp){: .light .w-75 w="800" h="900" }
![Animation: return current flows in the ground beside the signal. With a gap in the ground it takes a long detour](dark/loop-board.webp){: .dark .w-75 w="800" h="900" }

This top view draws the two paths side by side so that you can see both. On a real board, the way back is directly under the track.

Here the water picture ends. A loop of water is silent, but a loop of fast current works like a small antenna. **A small loop is quiet. A big loop is noisy.**

That is all of Lesson 2: keep the ground whole under your fast tracks.

### What makes the loop big?

Three things on a board can do it.

**1. A gap in the ground plane**

This is the ditch. The return current has to go around it, so the loop grows, and so does the noise.

**2. A layer change with no ground via nearby**

The water pipe goes down to another floor. The return pipe must go down too, and right beside it. If the only way down is at the other end of the house, the loop gets big.

On a board, a **via** takes the signal to another layer. Put a ground via close to it, so the return current can change layers there too.

![A ground via beside the signal via keeps the loop small](light/ground-via.svg){: .light w="880" h="800" }
![A ground via beside the signal via keeps the loop small](dark/ground-via.svg){: .dark w="880" h="800" }

**3. A track along the edge of the plane**

A stream at the very edge of a field spills over the side. In the same way, a track at the edge has too little ground on one side, so the return current and the field spread out past the edge.

![A track in the middle and at the edge of the plane](light/track-at-the-edge.svg){: .light w="880" h="456" }
![A track in the middle and at the edge of the plane](dark/track-at-the-edge.svg){: .dark w="880" h="456" }

### How much does the loop matter?

You can skip the formula and still use the rule. For a small loop, the field _E_ grows with the frequency _f_, the loop area _A_ and the current _I_:

$$
E \propto f^{2} \cdot A \cdot I
$$

So twice the area gives twice the field, and twice the frequency gives four times the field.

### Find a gap with BoardWave

Shout into a long pipe and listen. If the pipe changes somewhere, an echo comes back. A late echo means the change is far away.

The **TDR impedance** tool does this with a track. It sends a tiny electrical step along the track and listens for echoes. Over a gap in the ground the impedance jumps up, so you see a peak. A flat line means no surprises.

A peak isn’t always a gap. A change in track width or a via can make one too, so look at that spot on the board.

**Try it: TDR impedance**

1. Set **Net** to `SLOT_NET`, which crosses a 3 mm gap in the ground plane. Press **Run**.
2. Set **Net** to `RF_50R`, which has solid ground under it. Run again.

![Animation: the steps in TDR impedance, first with SLOT_NET and then with RF_50R](light/howto-tdr.webp){: .light w="800" h="620" }
![Animation: the steps in TDR impedance, first with SLOT_NET and then with RF_50R](dark/howto-tdr.webp){: .dark w="800" h="620" }

![TDR result for SLOT_NET with a peak where the ground has a gap](screen-tdr.webp){: w="864" h="878" }
_The bright spot on the board and the peak in the graph are the same place: the gap._

**How to read it:** the blue line shows impedance along the track. Flat is good. `RF_50R` stays near 48 Ω, but `SLOT_NET` jumps to about 85 Ω at the gap. The table says where the gap starts: 21.5 mm along the track.

**On your board:** don’t route fast tracks across gaps in the ground plane. When a fast signal changes layer, put a ground via next to its via.

### Is that the same as a reflection?

No. They are easy to mix up, because both go back towards the driver.

![Return current and reflection compared](light/return-or-reflection.svg){: .light w="880" h="860" }
![Return current and reflection compared](dark/return-or-reflection.svg){: .dark w="880" h="860" }

- **Return current** is the other half of the circuit. It is there on every track, even a perfect one. You can’t remove it, only give it a good path.
- **A reflection** is part of the signal bouncing back where the impedance changes. A well-matched track has almost none. That is Lesson 3.

## Lesson 3: impedance and reflections

A fast signal travels along a track like a wave in a pipe. If the pipe changes size, part of the wave bounces back. The bounce makes **ringing**, which adds noise and can cause false signals.

![Animation: a wave passes through an even pipe, but part of it bounces back where the pipe gets narrower](light/wave-reflection.webp){: .light w="800" h="760" }
![Animation: a wave passes through an even pipe, but part of it bounces back where the pipe gets narrower](dark/wave-reflection.webp){: .dark w="800" h="760" }

The size of the pipe is what we call **impedance**. A narrow pipe is a high impedance and a wide pipe is a low one. The aim is one size all the way, often 50 Ω.

Track width, and the distance down to the plane, set the impedance. Wider or closer to the plane means lower.

For a track on the outer layer with ground below, called a **microstrip**, there is a rough formula:

$$
Z_0 \approx \frac{87}{\sqrt{\varepsilon_r + 1.41}} \ln\left(\frac{5.98\,h}{0.8\,w + t}\right)
$$

- _h_ is the height above the ground, _w_ the track width and _t_ the copper thickness, all in mm.
- _ε_ is the board material’s value, about 4.3 for FR4.

For a 0.33 mm track, 0.2 mm above ground, it gives about 50 Ω, the same as BoardWave. For wide copper it fails. A 0.9 mm strip gives 17 Ω by formula, but 27 Ω in BoardWave. For wide tracks and pads, use the solver.

### What causes a sudden change?

Anything that suddenly changes the size of the pipe. These are the six common places. The red arrow is the part that bounces back.

![Six places where a signal bounces: a width change, a via, a connector or cable, a gap in the ground, a branch, and the end of the track](light/sudden-changes.webp){: .light .w-75 w="1600" h="1760" }
![Six places where a signal bounces: a width change, a via, a connector or cable, a gap in the ground, a branch, and the end of the track](dark/sudden-changes.webp){: .dark .w-75 w="1600" h="1760" }

The end of the track is usually the biggest one. A chip input takes almost no current, so the wave hits it like water hitting a closed tap.

### The same thing in a real circuit

A fast edge doesn’t fill the whole track at once. It travels along it at about 15 cm per nanosecond. At each point it only feels the impedance right there, called _Z₀_. When it runs into a different impedance, _Z_L_, part of it bounces back. That part is called Γ (gamma):

$$
\Gamma = \frac{Z_L - Z_0}{Z_L + Z_0}
$$

**Going from 50 Ω to 85 Ω**, about a quarter bounces back:

$$
\Gamma = \frac{85 - 50}{85 + 50} \approx 0.26
$$

**At a chip input**, _Z_L_ is huge, so almost everything bounces back:

$$
\Gamma \approx 1
$$

**When both are 50 Ω**, nothing bounces back:

$$
\Gamma = \frac{50 - 50}{50 + 50} = 0
$$

A very short change matters less for a slower edge. The 3 mm gap in Lesson 2 reads 85 Ω with a 35 ps test edge, but it hardly shows with a 500 ps edge. The bigger loop is still there, so the gap is still bad for noise.

### How to stop the bounce: the echo and the curtain

Shout into a tunnel with hard walls. The echo comes back, hits the wall behind you, and goes down the tunnel again. That back and forth is **ringing**. A thick curtain soaks up the sound, and there are two places to hang it:

- **Behind you.** One echo comes back, sinks into the curtain, and it is quiet. This is **series termination**.
- **On the far wall.** Your shout sinks in when it arrives, so there is no echo at all. This is **parallel termination**.

![Animation: with no curtain the echo keeps bouncing, with a curtain behind you there is one echo, with a curtain on the far wall there is none](light/echo-and-curtain.webp){: .light .w-75 w="800" h="1010" }
![Animation: with no curtain the echo keeps bouncing, with a curtain behind you there is one echo, with a curtain on the far wall there is none](dark/echo-and-curtain.webp){: .dark .w-75 w="800" h="1010" }

On a board, the curtain is a **resistor**. You are the driver chip, and the far wall is the receiving chip.

### The curtain in a real circuit

This is a 3.3 V clock on a 50 Ω track. The driver chip has about 15 Ω inside it.

![Animation: the voltage along the track with no resistor, with a series resistor and with a parallel resistor](light/termination-circuit.webp){: .light .w-75 w="800" h="1130" }
![Animation: the voltage along the track with no resistor, with a series resistor and with a parallel resistor](dark/termination-circuit.webp){: .dark .w-75 w="800" h="1130" }

**Series: a 33 Ω resistor right beside the driver.** Follow the wave in three steps:

1. **It leaves at half height.** The driver and the resistor make about 50 Ω together, the same as the track. They share the voltage equally, so about 1.65 V goes out.
2. **It doubles at the far end.** The wave bounces off the chip input. The bounce adds to the wave that is arriving, and the chip gets the full 3.3 V.
3. **It comes home and stops.** The returning wave meets 50 Ω at the driver. This is the curtain, so there is no second bounce.

$$
1.65\ \text{V} + 1.65\ \text{V} = 3.3\ \text{V}
$$

The one bounce is useful here, because it lifts the signal to its full height. Places in the middle of the track sit at half height for a moment, so use this for one receiver at the end of the track.

**Parallel: a 50 Ω resistor at the far end, from the signal to ground.** The wave is soaked up where it arrives. There are two catches. Current flows all the time the signal is high, which wastes power. And the driver’s own 15 Ω takes a share, so the chip gets less than 3.3 V:

$$
V = 3.3\ \text{V} \times \frac{50}{15 + 50} \approx 2.5\ \text{V}
$$

|  | Series | Parallel |
|---|---|---|
| Where | Beside the driver | At the far end |
| Echoes | One, and it helps | None |
| Wastes power | No | Yes, while the signal is high |
| Good for | One driver, one receiver | Several receivers along one track |

**Try it: Trace impedance**

Run it with **Trace width** 0.2, then 0.36. You get 62.8 Ω and 47.6 Ω. **Width for 50 Ω** gives the answer for this board: about 0.33 mm.

![Electric field around a trace, and impedance against width](screen-impedance.webp){: w="864" h="878" }
_The electric field around a 0.36 mm trace. The graph shows that a wider trace has lower impedance._

**Try it: Wave propagation and delay**

1. Set **Net** to `CLK`, **Driver impedance** to 25 and **Load impedance** to `1e6`, which means a normal input pin. Press **Run**, then **Play**.
2. Change **Driver impedance** to 50. This acts like a 25 Ω resistor added beside the driver.

![Animation: the steps in Wave propagation and delay, with the edge travelling along CLK](light/howto-delay.webp){: .light w="800" h="620" }
![Animation: the steps in Wave propagation and delay, with the edge travelling along CLK](dark/howto-delay.webp){: .dark w="800" h="620" }

![A signal edge travelling along CLK](screen-delay.webp){: w="864" h="878" }
_The edge partway along CLK. This picture uses a 50 Ω driver and a 50 Ω load, so there is no ringing._

**How to read it:** look at **Overshoot at load**. It falls from about 27 % to about 1 %. **Needs termination above** is the track length where this starts to matter: 13 mm for a 0.5 ns edge.

**Try it: compare the two curtains**

Stay in **Wave propagation and delay** with `CLK`, and run it three times. BoardWave has no box for the series resistor, so add it to the driver: 15 + 33 = 48.

![Animation: the three runs in Wave propagation and delay, with no resistor, series and parallel](light/howto-termination.webp){: .light w="800" h="620" }
![Animation: the three runs in Wave propagation and delay, with no resistor, series and parallel](dark/howto-termination.webp){: .dark w="800" h="620" }

| Run | Driver impedance | Load impedance | Overshoot | Chip ends at |
|---|---|---|---|---|
| No resistor | `15` | `1e6` | 48 % | about 3.3 V, after ringing |
| Series | `48` | `1e6` | 2 % | 3.3 V |
| Parallel | `15` | `50` | 0 % | 2.5 V |

**On your board:** slow signals such as buttons and LEDs don’t need a controlled impedance. Clocks, USB, Ethernet and antenna tracks do need this check.

For a clock that goes from one chip to one other chip, start with a series resistor, placed right beside the driver. It is the same resistor that slows the edge in Lesson 1, so it helps twice.

### Practical trick: cut the ground under a wide pad

This one comes from real board work. You have a matched 50 Ω track, or a USB line, with a small capacitor to ground on it. The capacitor’s pad is wider than the track, so the impedance changes right there.

**Start with water.** The pipe suddenly gets wider at the pad, so part of the wave bounces back. You need to make the pipe narrow again, but you can’t make the pad smaller, because the capacitor must fit on it.

**On the board.** The pad and the ground under it are two metal plates facing each other. That is a small capacitor. A wide pad means more capacitance, and more capacitance means lower impedance. Cut away the ground just under the pad, and the nearest ground is now one layer deeper. The plates are further apart, the capacitance falls, and the impedance comes back up.

![Animation: with solid ground the pad is at 40 ohms, a cut 1.3 times the pad brings it to 51 ohms, and a cut twice the pad goes too high, to 62 ohms](light/pad-ground-cut.webp){: .light .w-75 w="800" h="1080" }
![Animation: with solid ground the pad is at 40 ohms, a cut 1.3 times the pad brings it to 51 ohms, and a cut twice the pad goes too high, to 62 ohms](dark/pad-ground-cut.webp){: .dark .w-75 w="800" h="1080" }

**Before and after.** I made small test boards with a 0.95 × 0.9 mm pad on a 50 Ω track and simulated them with BoardWave’s openEMS engine:

| Cut in the ground | Impedance at the pad | Bounces back |
|---|---|---|
| No cut | 40 Ω | 11 % |
| Same size as the pad | 45 Ω | 5 % |
| **1.3 × the pad** | **51 Ω** | **less than 1 %** |
| 1.6 × the pad | 56 Ω | 6 % |
| 2 × the pad | 62 Ω | 11 % |

![Impedance along the track without a cut, with a 1.3 times cut and with a 2 times cut](light/pad-cut-simulated.webp){: .light w="1600" h="1440" }
![Impedance along the track without a cut, with a 1.3 times cut and with a 2 times cut](dark/pad-cut-simulated.webp){: .dark w="1600" h="1440" }

These values are for a very fast 35 ps edge. A slower edge sees a smaller dip. Only the pad is simulated, not the capacitor on it.

#### How big should the cut be?

There is no exact formula, because the field also spreads out sideways from the edges of the pad. Use these steps:

1. **Check that a cut can work.** In **Live trace impedance**, type the pad’s width as **Width** and the distance to the deeper ground as **Height**. This is the most a huge cut could give. Here it is 81 Ω, well above 50, so a cut can work. If it is below your target, you need a deeper ground or a smaller pad.
2. **Start with 1.3 × the pad** in both directions. This is a rule of thumb from practice.
3. **Simulate it, then adjust.** Still too low? Make the cut bigger. Too high? Make it smaller.

The right size depends on your layers. I tried three cases:

| Pad and layers | No cut | Cut 1.3 × | Cut 1.6 × |
|---|---|---|---|
| 0.95 × 0.9 mm pad, next ground 1.06 mm lower | 40 Ω | 51 Ω | 56 Ω |
| 0.62 × 0.56 mm pad, same layers | 46 Ω | 51 Ω | 53 Ω |
| 0.95 × 0.9 mm pad, next ground only 0.2 mm lower | 40 Ω | 47 Ω | 50 Ω |

So 1.3 × is a good start, but when the next ground is close, the cut must be bigger.

#### Why is this gap good, when a gap in Lesson 2 was bad?

It is tiny, and there is solid ground on the next layer right below it. The return current only takes a small step down and back. So follow these rules:

- Cut only under the signal pad, and only as big as you need.
- Keep the next ground layer solid under the cut.
- Put ground vias close by, so the two ground layers are joined there.
- Don’t let any other track cross the cut.

#### See it in BoardWave

Use **Reflections (openEMS)**, because it simulates the real copper in 3D.

![Animation: the steps in Reflections openEMS, with the wave crossing the pad, and the echo without and with the cut](light/howto-pad-cut.webp){: .light w="800" h="620" }
![Animation: the steps in Reflections openEMS, with the wave crossing the pad, and the echo without and with the cut](dark/howto-pad-cut.webp){: .dark w="800" h="620" }

- **Look at the blue line.** That is the openEMS result. The orange line comes from the quick model.
- **For a quick first check, use TDR impedance.** From 25 December 2026, BoardWave counts pads and small ground cuts there too. It reads 41.7 Ω without a cut, 51.8 Ω with the 1.3 × cut and 62.4 Ω with the 2 × cut. Older versions show about 50 Ω for all three, so update first.
- **The values can differ a little.** For the tables above I used a finer grid around the pad than the tool uses, so expect a difference of a few ohms.

## Lesson 4: crosstalk

**Start with water.** Two boats float side by side. One of them rocks hard, and its waves rock the other one too, though nobody touched it. Move the boats apart, or rock more gently, and the second boat stays calm.

Two tracks side by side share some of their fields. When one switches, a small copy of the signal appears on the other. The noisy track is the **aggressor** and the other is the **victim**.

![The field of one track reaches its neighbour](light/crosstalk-field.svg){: .light w="880" h="472" }
![The field of one track reaches its neighbour](dark/crosstalk-field.svg){: .dark w="880" h="472" }

### What really crosses over

Two things leak from the noisy track to the quiet one:

- **Its electric field** works like a tiny capacitor between the two tracks.
- **Its magnetic field** works like a tiny transformer between them.

Both only act while the signal is changing. That is why a slower edge helps here too.

### Why the ground underneath helps

Put the two boats on very shallow water. The bottom is so close that the waves die out before they reach the other boat. In deep water they travel much further.

The ground layer is the bottom of the lake. When it is close, it holds each track’s field down, and little reaches the neighbour. Where the ground has a **gap**, the bottom suddenly drops away. The field spreads out, and the neighbour gets much more noise. So a gap hurts twice: it makes the loop bigger, as in Lesson 2, and it makes crosstalk worse.

![Animation: in shallow water the second boat stays calm, in deep water the waves rock it](light/boats-and-ground.webp){: .light .w-75 w="800" h="1010" }
![Animation: in shallow water the second boat stays calm, in deep water the waves rock it](dark/boats-and-ground.webp){: .dark .w-75 w="800" h="1010" }

These are values from BoardWave’s solver, for two 0.33 mm tracks running side by side for a long way. “Height” is the distance down to the ground, 0.2 mm in the first group:

![Crosstalk against the space between tracks and the distance to the ground](light/crosstalk-spacing.webp){: .light w="1600" h="1280" }
![Crosstalk against the space between tracks and the distance to the ground](dark/crosstalk-spacing.webp){: .dark w="1600" h="1280" }

**Try it: Crosstalk map**

1. Leave both nets on **any** and press **Run**.
2. Change **Rise time** from 0.5 to 2 and run again.

![Crosstalk map with one bright track pair](screen-crosstalk.webp){: w="864" h="878" }
_The bright pair is DATA0 and DATA1, only 0.2 mm apart for 43 mm._

**How to read it:** bright tracks receive the most noise. The table lists the worst pairs first. `DATA1` puts 256 mV on `DATA0`, and the slower edge cuts it to 76 mV.

**On your board:**

- **Space:** leave about 3 × the height above ground between fast tracks. Here that is 0.6 mm, and it cuts the noise to about 2 %.
- **Length:** keep the side-by-side part short.
- **Ground:** keep it close and whole under the tracks, with no gaps.
- **A ground track in between:** this can protect a very sensitive track. Join it to ground with vias all along it, not only at the ends. In my check it halved the noise at the same spacing.

## Lesson 5: capacitors keep the supply quiet

**Start with water.** The town’s pump is far away, so many houses have a small tank on the roof. Open a tap, and the tank gives water at once. The pump fills it up again later.

A chip takes current in short, fast gulps. The regulator is too far away to react in time. A **decoupling capacitor** beside the chip is a small local tank that fills the gap.

Distance matters because every millimetre of copper adds inductance, which blocks fast current.

![The nearby capacitor feeds the fast current](light/nearby-capacitor.svg){: .light w="880" h="564" }
![The nearby capacitor feeds the fast current](dark/nearby-capacitor.svg){: .dark w="880" h="564" }

### Why use big and small capacitors together?

A big capacitor is a big tank on a long pipe. It holds a lot, but it is slow. A small capacitor is a cup of water in your hand. It holds little, but it is there at once. You need both.

### The V curve

Draw a capacitor’s impedance against frequency and you get a **V**:

- **Left side, falling:** it works as a capacitor.
- **Bottom:** the self-resonance. Only its small resistance, the **ESR**, is left. This is where it works best.
- **Right side, rising:** the small inductance of its package and vias, the **ESL**, has taken over. Now it behaves like an inductor.

The bottom sits at this frequency, where _L_ is the inductance and _C_ the capacitance:

$$
f_0 = \frac{1}{2\pi\sqrt{L\,C}}
$$

For 100 nF with 2.07 nH, as on the demo board:

$$
f_0 = \frac{1}{2\pi\sqrt{2.07\ \text{nH} \times 100\ \text{nF}}} \approx 11\ \text{MHz}
$$

A bigger capacitor has its V at a lower frequency, and a smaller one at a higher frequency.

![Animation: the V of a 100 nF capacitor, the V of a 10 nF capacitor, and both together with a peak between them](light/capacitor-v-curves.webp){: .light .w-75 w="800" h="860" }
![Animation: the V of a 100 nF capacitor, the V of a 10 nF capacitor, and both together with a peak between them](dark/capacitor-v-curves.webp){: .dark .w-75 w="800" h="860" }

### The peak between two Vs: anti-resonance

Picture two tanks joined by a pipe. Push the water once, and it sloshes from one tank to the other and back.

Two capacitors can do the same. Between the two bottoms, the 100 nF already behaves like an inductor, while the 10 nF is still a capacitor. Energy sloshes between them, and the impedance jumps up to a peak. If your chip takes current at that frequency, the supply gets noisy.

**To keep the peak low:** choose values that aren’t too far apart, use several capacitors, and keep their connections short.

**Try it: Supply impedance and capacitors**

1. Press **Run**. Look at **Meets target up to**: 6.4 MHz.
2. Type `C3, C6` in **Leave out** and run again. It drops to 5.0 MHz.
3. Clear that box, type `C1=1uF, C2=1uF` in **Change values**, and run again. It rises to 17.3 MHz.

**See the Vs and the peak yourself.** The same tool has two graphs, as tabs. **Each capacitor on its own** shows every V, and **Supply impedance at the load** shows them all together.

![Animation: the steps in Supply impedance and capacitors, with every V, the combined curve, and the peak between two capacitors](light/howto-capacitors.webp){: .light w="800" h="620" }
![Animation: the steps in Supply impedance and capacitors, with every V, the combined curve, and the peak between two capacitors](dark/howto-capacitors.webp){: .dark w="800" h="620" }

With only `C1` and `C6` left, the peak near 20 MHz is about 1.2 Ω. With all six capacitors it falls to about 0.3 Ω. The other peak, near 4 MHz, is between the regulator and `C1`.

![Supply impedance with and without capacitors](screen-pdn.webp){: w="864" h="878" }
_Blue is with capacitors, orange is without. The dashed line is the target._

**How to read it:** the blue line is how hard it is for the chip to get current at each frequency. Keep it **below** the dashed target line. Above about 50 to 100 MHz, the chip’s own package takes over, so don’t chase the line there.

**Then ask about one chip: Supply impedance at a chip.** Choose `U2`, and type `J1.1=5` and `U2=1` in the power boxes. The table shows that `C3`, 5 mm away, has 3.8 nH to the chip, while `C5`, 31 mm away, has 6.0 nH.

**On your board:**

- Put the small capacitors right beside the supply pins. The big ones can be further away.
- Make their tracks short and wide.
- Give each capacitor its own ground via, very close to its pad.

## Lesson 6: ground bounce

**Start with water.** Four people empty their sinks into one thin drain at the same moment. The drain can’t take it all at once, so the water backs up. It even rises in the fifth sink, which nobody used. With more drains, the water stays low.

![Animation: with one thin drain the water rises in the unused sink, with four drains it stays low](light/ground-bounce-sinks.webp){: .light .w-75 w="800" h="1060" }
![Animation: with one thin drain the water rises in the unused sink, with four drains it stays low](dark/ground-bounce-sinks.webp){: .dark .w-75 w="800" h="1060" }

When many outputs switch low together, all their current rushes out through the chip’s few ground pins. The inductance of those pins and vias lifts the chip’s own ground for a moment. Quiet outputs then look high when they should be low.

The sinks are the outputs, and the thin drain is the ground pin. Inductance fights a sudden change of current, so the faster the current rises, the higher the chip’s ground jumps:

$$
V_{bounce} = L_{ground} \times \frac{\Delta I}{\Delta t}
$$

On the demo board, chip `U2` has 1.9 nH to ground. The current of the 8 outputs rises by about 0.57 A every nanosecond:

$$
V_{bounce} = 1.9\ \text{nH} \times 0.57\ \text{A/ns} \approx 1.08\ \text{V}
$$

![Animation: the chip lifts on the inductance of its ground pins, and the graph of its ground passes 0.8 volts](light/ground-bounce-chip.webp){: .light .w-75 w="800" h="1090" }
![Animation: the chip lifts on the inductance of its ground pins, and the graph of its ground passes 0.8 volts](dark/ground-bounce-chip.webp){: .dark .w-75 w="800" h="1090" }

A quiet output that should be at 0 V rides up with the chip’s ground, like the unused sink. The same thing happens on the supply side when outputs switch high together. The small capacitors of Lesson 5 help there.

**Why 0.8 V?** Think of it as a fence. While the quiet output stays below 0.8 V, the next chip reads a 0. Above the fence, it may read a 1 by mistake. On a scope, this looks like a short spike on a line that should be flat, and that is called a glitch.

**These are calculated values, not measurements.** `U2` is a small 8-pin example chip with ground on pins 4 and 5, and it has no real outputs. The number of outputs is a value you type in, to see what would happen. For your own chip, type in how many outputs switch together, the edge time, and the package inductance from the datasheet.

**Try it: Ground bounce**

1. Keep chip `U2` and 8 outputs. Press **Run**, then **Play**.
2. Change **Outputs switching together** to 4.
3. Go back to 8 outputs and change **Edge time** to 3.

![Animation: the steps in the Ground bounce tool, with a 1 ns edge and then a 3 ns edge](light/howto-ground-bounce.webp){: .light w="800" h="620" }
![Animation: the steps in the Ground bounce tool, with a 1 ns edge and then a 3 ns edge](dark/howto-ground-bounce.webp){: .dark w="800" h="620" }

| Setting | Peak bounce |
|---|---|
| 8 outputs, 1 ns edge | 1.08 V |
| 4 outputs, 1 ns edge | 0.66 V |
| 8 outputs, 3 ns edge | 0.38 V |

![Ground bounce with eight outputs switching](screen-bounce.webp){: w="864" h="878" }
_Eight outputs, 1 ns edge. The blue line crosses the dashed 0.8 V limit._

**How to read it:** the peak should stay under the dashed 0.8 V line, where other chips could start to read a false high.

**What helps, and how much?** Each bar changes one thing and leaves the rest as it was:

![Peak ground bounce with different fixes, against the 0.8 V limit](light/ground-bounce-fixes.webp){: .light w="1600" h="1400" }
![Peak ground bounce with different fixes, against the 0.8 V limit](dark/ground-bounce-fixes.webp){: .dark w="1600" h="1400" }

The slower edge helps most. The vias help only a little here, because most of the inductance is inside the chip’s package. The tool assumes 3 nH for each pin, so type in the value from your chip’s datasheet.

**Do decoupling capacitors stop it?** Only partly. They help when outputs switch high. When outputs switch low, the current still has to leave through the same ground pin. A full tank gives water, but it doesn’t make the drain wider.

### Measure it on a real board

You can’t put a probe on the ground inside the chip, but a quiet output shows it to you:

1. Choose one spare output and hold it at 0 V. On a microcontroller, set the pin as an output and write it low. On a logic chip, tie its input so that the output stays low.
2. Put the scope probe on that pin.
3. Connect the probe’s ground with a very short spring, right beside the chip. The long ground clip adds noise of its own.
4. Let the other outputs switch, and watch the quiet pin. Any spike is the ground bounce.

The spike lasts only about a nanosecond. A 50 MHz scope is too slow for it and shows a smaller, blurred bump.

### Lower the inductance of the vias

- Use two or three vias side by side for each ground pad.
- Put them right beside the pad.
- Keep them short, with the ground layer just below the chip.
- Wider vias help a little.

**On your board:**

- Use the slowest drive setting that still works.
- Put a resistor of about 33 Ω in series with each fast output. It is the same one that stops ringing in Lesson 3.
- Don’t switch many outputs at the same instant.
- Choose a package with many ground pins, or a ground pad underneath.
- Give every ground pin its own via, right beside it.

## Lesson 7: cables and filters

**Start with water.** Your board is a small tank with a little dirt in the water. While the dirt stays in the tank, it bothers no one. Now connect a long hose. The dirt travels out and spreads all over the garden. So you put a strainer exactly where the hose leaves the tank. In the middle of the tank it wouldn’t help much, because dirt can get in again after it.

The dirt is noise, the hose is your cable, and the strainer is a filter at the connector.

![Animation: without a strainer the hose spreads the dirt, with a strainer where the hose leaves only clean water comes out](light/hose-and-strainer.webp){: .light .w-75 w="800" h="1060" }
![Animation: without a strainer the hose spreads the dirt, with a strainer where the hose leaves only clean water comes out](dark/hose-and-strainer.webp){: .dark .w-75 w="800" h="1060" }

Cables are often the biggest radiators, because they are long and work like antennas. Noise that leaves on all the wires of a cable together is called **common mode** noise. A filter at the connector stops it before it reaches the cable.

### Differential mode and common mode

Picture two hoses side by side.

- **Out in one, back in the other.** From far away the two flows cancel, so nobody notices them. This is your normal signal, and it is called **differential mode**.
- **Both push the same way.** Someone shakes the whole tank, and water is pushed into both hoses together. It has to find its way home through the garden. This is **common mode**. Its loop is very big, so even a tiny current makes a lot of noise.

What shakes the tank? Things you already know: a gap in the ground (Lesson 2) and ground bounce (Lesson 6).

![Animation: signal current goes out and back and cancels, common mode current goes the same way in both wires and returns through the space around the cable](light/two-hoses-common-mode.webp){: .light .w-75 w="800" h="1130" }
![Animation: signal current goes out and back and cancels, common mode current goes the same way in both wires and returns through the space around the cable](dark/two-hoses-common-mode.webp){: .dark .w-75 w="800" h="1130" }

**How big is the difference?** These two formulas give the strongest field _E_ at a distance _d_, for a cable that is short compared with the wavelength. The first is for the signal, the second for common mode:

$$
E_{DM} \approx 1.317 \times 10^{-14}\ \frac{f^2\,L\,s\,I}{d}
$$

$$
E_{CM} \approx 1.257 \times 10^{-6}\ \frac{f\,L\,I}{d}
$$

Here _f_ is the frequency, _L_ the cable length, _s_ the space between the wires and _I_ the current in each wire.

Take a 1 m cable with wires 1.27 mm apart, at 50 MHz. The limit for home equipment (FCC Class B) is 100 µV/m at 3 m:

| Current | Reaches the limit at |
|---|---|
| Signal, differential mode | about 7 mA in each wire |
| Noise, common mode | about 5 µA in each wire |

So common mode needs about 1,500 times less current to fail the test. ([Formulas: Michigan State University](https://www.egr.msu.edu/emrg/sites/default/files/content/module9_radiated_emissions.pdf))

**Try it: Filter calculator**

1. Set **Type** to `C` and keep 100 nF. Press **Run**. It removes more than 20 dB from 0.65 to 658 MHz.
2. Change **Capacitance** to 1000. The lower end improves to 0.065 MHz, but the upper end stays at 658 MHz.
3. Go back to 100 and change **Capacitor ESL** to 0.3. The upper end moves to 1.3 GHz.

![Animation: the steps in the Filter calculator, with 100 nF, 1 µF and a lower inductance](light/howto-filter.webp){: .light w="800" h="620" }
![Animation: the steps in the Filter calculator, with 100 nF, 1 µF and a lower inductance](dark/howto-filter.webp){: .dark w="800" h="620" }

![Noise removed by 100 nF, by 1 µF and by 100 nF with half the inductance](light/filter-capacitor-values.webp){: .light w="1600" h="1520" }
![Noise removed by 100 nF, by 1 µF and by 100 nF with half the inductance](dark/filter-capacitor-values.webp){: .dark w="1600" h="1520" }

![Noise removed by a filter with real parts and with ideal parts](screen-filter.webp){: w="864" h="310" }
_This picture shows the CLC type, which is two capacitors and an inductor. The real filter fades at high frequency._

**How to read it:** higher on the graph means more noise removed. The orange line is a perfect part and the blue line is a real one.

**What it teaches:** a bigger capacitor helps at low frequency only. At high frequency, a smaller package and shorter connections help, because they lower the inductance (ESL).

**On your board:** use **Filter on the board** to test the real filter between two pads. If it has a common mode choke, you will need values from the choke’s datasheet.

## How to design a filter

There are two kinds of noise, so there are two filters:

| Noise | Filter | Water picture |
|---|---|---|
| Differential mode: out on one wire, back on the other | **Pi filter**: capacitor, inductor, capacitor | Two tanks with a heavy water wheel between them |
| Common mode: the same way on both wires | **Common mode choke** with **Y capacitors** | A gate, and a drain beside it |

Both examples below use the same board for a vehicle:

- **Input:** 9 to 32 V, so it suits 12 V cars and 24 V trucks.
- **Current:** 1 A at 9 V. This is only an example value, so put in your own.
- **Converter:** a buck that makes 5 V and 1.6 A, and switches at 1 MHz.

The limit is CISPR 25 Class 5, the strictest one. It is 34 dBµV (average) at 1 MHz.

### The pi filter

**Start with water.** The chip takes water in gulps, one million times a second. The tank beside it, `C2`, gives each gulp, so its level goes up and down a little. The heavy wheel, `L`, can’t speed up or slow down that fast, so it turns steadily. The second tank, `C1`, smooths out what is left. The cable sees calm water.

![Animation: the chip takes gulps from the tank C2, the heavy wheel L turns steadily, and the tank C1 at the cable stays calm](light/pi-filter-tanks.webp){: .light .w-75 w="800" h="1090" }
![Animation: the chip takes gulps from the tank C2, the heavy wheel L turns steadily, and the tank C1 at the cable stays calm](dark/pi-filter-tanks.webp){: .dark .w-75 w="800" h="1090" }

#### The resonant frequency

The wheel and the tank like to swing together at one frequency:

$$
f_0 = \frac{1}{2\pi\sqrt{L\,C}}
$$

Well above it, the noise falls by this much, in dB:

$$
A \approx 40\,\log_{10}\left(\frac{f}{f_0}\right)
$$

So at 10 times the resonant frequency you get 40 dB, which is 100 times less noise.

#### What happens below, at and above the resonance?

![Animation: the filter does nothing below resonance, makes noise stronger at resonance, works above it, then stops improving and gets weaker as the parts reach their own self-resonance](light/pi-filter-sweep.webp){: .light .w-75 w="800" h="1090" }
![Animation: the filter does nothing below resonance, makes noise stronger at resonance, works above it, then stops improving and gets weaker as the parts reach their own self-resonance](dark/pi-filter-sweep.webp){: .dark .w-75 w="800" h="1090" }

1. **Below it:** the filter does nothing. DC passes through, which is what you want.
2. **At it** (26 kHz here): `L` and `C` slosh together, and the filter makes noise **stronger**. No noise may sit here.
3. **Above it:** the filter works, and gets better quickly.
4. **Above the capacitor’s own self-resonance** (about 2 MHz here): the capacitor now behaves like a coil. The filter stops improving.
5. **Above the inductor’s own self-resonance** (about 27 MHz here): the coil now behaves like a capacitor, and noise jumps through it. The filter gets weaker.

#### Design it, step by step

**Step 1. How much noise is there?** The chip’s current pulses make a small voltage on `C2`. _I_ is the output current, _f_ the switching frequency and _D_ the part of the time the switch is on. The noise is strongest at 9 V, where _D_ is 5 / 9 = 0.56. For `C2` I use 5.6 µF, which is explained in step 5:

$$
\begin{aligned}
V_{noise} &= \frac{I\,\sin(\pi D)}{\pi^2\, f\, C_2} \\[4pt] &= \frac{1.6 \times 0.98}{9.87 \times 1\ \text{MHz} \times 5.6\ \mu\text{F}} \approx 28\ \text{mV}\\[4pt] &= 89\ \text{dB}\mu\text{V}
\end{aligned}
$$

**Step 2. How much must it fall?** Down to the limit of 34 dBµV, and 6 dB more for safety:

$$
A = 89 - 34 + 6 = 61\ \text{dB}
$$

**Step 3. Choose the resonant frequency.**

$$
f_0 = \frac{f}{10^{A/40}} = \frac{1\ \text{MHz}}{10^{61/40}} \approx 30\ \text{kHz}
$$

It should be at least 10 times below the switching frequency, and here it is.

**Step 4. C****alculate** **L****.** `C1` is the same type as `C2`, so _C_ is 5.6 µF again:

$$
\begin{aligned}
L &= \frac{1}{(2\pi f_0)^2\,C} \\[4pt] &= \frac{1}{(2\pi \times 30\ \text{kHz})^2 \times 5.6\ \mu\text{F}} \approx 5\ \mu\text{H}
\end{aligned}
$$

I choose 6.8 µH, the next useful standard value. For small and medium power, 1 to 10 µH is usual ([Texas Instruments](https://ti.com/lit/pdf/snva489)). The resonance moves to 26 kHz, and the filter removes about 63 dB.

**Step 5. Choose real parts.**

| Part | Value | What to check |
|---|---|---|
| `C1` and `C2` | About 10 µF each, for example two 4.7 µF, 100 V X7R side by side | Ceramic capacitors lose capacitance under DC voltage. This example assumes 5.6 µF is left at 32 V. Read the DC bias curve of your part |
| `L` | 6.8 µH | Saturation current well above the input current. Self-resonance as high as you can get |

The input current is highest at the lowest input voltage. With 90 % efficiency:

$$
I_{in} = \frac{V_{out}\,I_{out}}{0.9\,V_{in}} = \frac{5 \times 1.6}{0.9 \times 9} \approx 1\ \text{A}
$$

So an inductor that saturates at 3 A or more is a safe choice. Above its saturation current, it loses its inductance and stops filtering.

**Step 6. Stop the ringing.** Good parts have almost no resistance, so nothing calms the sloshing. When you plug in 32 V, this filter swings up to about 61 V, and that can kill a chip.

![Animation: without damping the voltage rings up to 61 V after plugging in 32 V, with a damping capacitor it reaches 40 V](light/filter-damping.webp){: .light w="800" h="800" }
![Animation: without damping the voltage rings up to 61 V after plugging in 32 V, with a damping capacitor it reaches 40 V](dark/filter-damping.webp){: .dark w="800" h="800" }

Put a bigger capacitor with some resistance beside `C2`. An electrolytic capacitor is right for this:

$$
C_d \geq 4\,C_2 = 22\ \mu\text{F} \qquad R_d \approx \sqrt{\frac{L}{C_2}} = 1.1\ \Omega
$$

I used 33 µF with about 1.1 Ω, and the peak falls to about 40 V.

**Damping also keeps the converter stable.** A converter takes _more_ current when its input voltage falls, so it behaves like a negative resistance:

$$
Z_{in} = \frac{0.9\,V_{in}^2}{P_{out}} = \frac{0.9 \times 9^2}{8} \approx 9\ \Omega
$$

The filter’s own output impedance must stay well below this, at least by half. Without damping it peaks at about 19 Ω, so the converter could start to swing. With damping it stays near 1 Ω.

#### Check it in BoardWave

![Animation: the Filter calculator with type LC, the values of the design, and the result with real and perfect parts](light/howto-pi-design.webp){: .light w="800" h="620" }
![Animation: the Filter calculator with type LC, the values of the design, and the result with real and perfect parts](dark/howto-pi-design.webp){: .dark w="800" h="620" }

In **Filter calculator**, choose type `LC`. Type 5600 nF, 6.8 µH, ESR 3 mΩ, ESL 1.2 nH, inductor resistance 0.03 Ω and stray capacitance 5 pF. Set **Source impedance** to 0.01, because `C2` already holds the noise voltage steady. At 1 MHz it gives 63.5 dB with perfect parts and 66 dB with these real ones. The hand calculation gives 63.5 dB too.

**A trap:** with 50 Ω on both sides, the type `CLC` shows more than 100 dB for the same parts. Datasheet curves are often measured like that. Your real source isn’t 50 Ω, so don’t expect it on the board.

### The common mode choke

**Start with water.** Both hoses pass through one gate. Water that goes out in one hose and back in the other keeps the gate open. When both push the same way, the gate resists.

**On the board.** The choke has two windings on one core. Your supply current goes out through one and back through the other, so their magnetic fields cancel and the core hardly notices. Common mode noise flows the same way in both, so the fields add up and the choke blocks it.

![Animation: opposite flows pass the choke, equal flows are held back](light/common-mode-choke.webp){: .light .w-75 w="800" h="830" }
![Animation: opposite flows pass the choke, equal flows are held back](dark/common-mode-choke.webp){: .dark .w-75 w="800" h="830" }

#### It needs a partner: the Y capacitors

Common mode noise comes from fast voltage jumps at the switch. They push current through a few picofarads of stray capacitance into the metal case. That current must return somehow. The choke makes the way through the cable hard, and two small capacitors to the case, called **Y capacitors**, give the noise an easy way home.

![Animation: without a filter the noise returns through the cable and the case, with a choke and Y capacitors it returns close to the chip](light/common-mode-filter.webp){: .light .w-75 w="800" h="1180" }
![Animation: without a filter the noise returns through the cable and the case, with a choke and Y capacitors it returns close to the chip](dark/common-mode-filter.webp){: .dark .w-75 w="800" h="1180" }

#### Design it, step by step

**Step 1. How much noise is there?** The switch jumps up to 32 V, and I take 10 pF of stray capacitance. That pushes about 0.6 mA at 1 MHz. In the test lab it meets about 25 Ω:

$$
V_{noise} = 0.6\ \text{mA} \times 25\ \Omega \approx 15\ \text{mV} = 84\ \text{dB}\mu\text{V}
$$

With the same limit and safety margin, it must fall by 84 − 34 + 6 = 56 dB, or about 600 times.

**Step 2. Choose the Y capacitors.** I take 220 nF on each wire. The noise sees both together, 440 nF:

$$
\begin{aligned}
Z_Y &= \frac{1}{2\pi f \times 2C_Y} \\[4pt] &= \frac{1}{2\pi \times 1\ \text{MHz} \times 440\ \text{nF}} \approx 0.36\ \Omega
\end{aligned}
$$

**Step 3. Calculate the choke.** Its impedance must be about 600 times higher, so about 220 Ω at 1 MHz:

$$
L_{CM} = \frac{Z}{2\pi f} = \frac{220\ \Omega}{2\pi \times 1\ \text{MHz}} \approx 35\ \mu\text{H}
$$

I choose 47 µH, which gives 295 Ω. The noise falls to about 25 dBµV, and the limit is 34.

**Step 4. Check the resonant frequency.** The formula is the same as before, with the choke and both Y capacitors:

$$
f_0 = \frac{1}{2\pi\sqrt{L_{CM} \times 2C_Y}} \approx 35\ \text{kHz}
$$

That is almost 30 times below 1 MHz, so it is fine.

#### How to choose the real choke

- **Impedance at your noise frequency.** Read the curve in the datasheet, not only the µH value.
- **Self-resonance.** Above it, the winding capacitance takes over and the choke blocks less and less.
- **Current.** The rating must be above your highest input current. Here that is 1 A at 9 V, so 2 A leaves room for a hot car.
- **Resistance and size.** More current needs thicker wire and a bigger core. With 0.05 Ω in each winding, the heat is 2 × 1² × 0.05 = 0.1 W. If the choke gets too hot, take a bigger one.
- **Core material.** Manganese zinc ferrite suits low frequencies, up to a few MHz. Nickel zinc suits higher ones.
- **Leakage inductance.** The windings never match perfectly. The little that is left, about 0.4 µH here, also filters some differential noise. Too much of it can saturate the core, because the supply current does see it.
- **Voltage.** The insulation must suit your input voltage.

![Impedance of a 47 µH choke for common mode noise and for the signal](light/choke-impedance.webp){: .light w="1600" h="1600" }
![Impedance of a 47 µH choke for common mode noise and for the signal](dark/choke-impedance.webp){: .dark w="1600" h="1600" }

**For fast data lines, such as USB:** choose a choke made for data lines. Its common mode impedance is usually given at 100 MHz. Its effect on the signal must stay small up to the speed of your data. Don’t put big capacitors on these lines, because they remove the signal too.

#### Check it in BoardWave

**Filter on the board** finds the choke on your real board and draws a common mode graph as well. It needs the common mode inductance and the leakage from the datasheet.

One limit today: it leaves out a Y capacitor that sits on the return wire, so it shows less common mode filtering than you really get. For a complete filter with Y capacitors, use the simulator on my blog, below.

### Extra protection in a vehicle

A vehicle supply is rough, so put these in front of the filter, in this order: connector, fuse, TVS diode, choke with Y capacitors, pi filter, converter.

#### The fuse

**With water:** a fuse is a weak piece of pipe that breaks first, before the whole house floods.

A vehicle battery can push hundreds of amps into a short circuit, for example when a ceramic capacitor cracks. The fuse cuts that current before a track burns.

- **Current:** a fuse should carry at most 75 % of its rating at 25 °C, and less when it is hot ([Littelfuse](https://info.littelfuse.com/hubfs/Fuseology%20Design%20Guide.pdf)). For 1 A at 9 V, that gives 1 / 0.75 = 1.3 A. I choose 2 A.
- **Voltage:** a DC rating above your highest voltage, so 63 V rather than 32 V here.
- **Breaking capacity:** it must be able to stop the battery’s short circuit current.
- **Start-up:** charging the capacitors makes a short, high current. A slow-blow type survives it.
- **Resettable (PTC) fuse:** it recovers by itself, but it reacts more slowly and carries less current when it is hot.

#### The TVS diode, against load dump

When the battery is disconnected while the alternator is charging, the voltage jumps. This is called **load dump**. The test standard ISO 16750-2 gives these levels:

| Vehicle | Without protection in the alternator | With protection in the alternator |
|---|---|---|
| 12 V | 79 to 101 V | about 35 V |
| 24 V | 151 to 202 V | 58 to 65 V, depending on the source |

A TVS diode does nothing at normal voltage and clamps the jump. For 9 to 32 V, a 33 V type is a common choice. Such a type clamps at up to about 53 V ([SM8S33A](https://www.digikey.ca/en/products/detail/vishay-general-semiconductor-diodes-division/SM8S33AHE3-A-I/6709963)). So everything behind it must survive more than 53 V: a converter rated 60 V or more, and 100 V ceramic capacitors. The TVS must also be big enough for the energy of the pulse, so check that with the maker’s guide. ([Load dump values](https://p7f.vogel.de/companies/6a/4e/6a4e52d6c1b9a/app-note-load-dump-protection-v10.pdf))

#### Ceramic capacitors on the battery line

A ceramic capacitor can crack when the board bends, and then it can short the battery. TDK recommends capacitors with **soft termination**, two capacitors in series, or a part with two inside ([TDK](https://product.tdk.com/en/products/solutionguide/mlcc_flex-crack.html)). Two equal capacitors in series give only half the capacitance.

Choose parts qualified for vehicles. Passive parts, such as capacitors, inductors and chokes, should say **AEC-Q200**.

### X and Y capacitors, and why they need a safety class

> **Warning:** mains voltage can kill. Never work on a filter while it is connected to the mains, and never use ordinary capacitors there. Have a mains design checked by someone qualified.
{: .prompt-danger }

In a mains filter, the capacitors have a direct connection to 230 V. So the question is what happens when one fails.

![A mains filter: the X capacitor between live and neutral, the choke, and two Y capacitors from each wire to earth](light/mains-filter-x-y.webp){: .light .w-75 w="1600" h="1800" }
![A mains filter: the X capacitor between live and neutral, the choke, and two Y capacitors from each wire to earth](dark/mains-filter-x-y.webp){: .dark .w-75 w="1600" h="1800" }

- **X capacitor, between live and neutral.** It filters differential noise. If it shorts, the fuse should blow, but there is a risk of fire. So X types are tested against mains spikes and burning.
- **Y capacitor, from a wire to earth.** It filters common mode noise. Earth is often the metal case that you touch. If it shorted, the case could become live. So Y types are designed to fail open, like a broken bridge.

| Class | Test pulse | Typical use |
|---|---|---|
| X1 | 4 kV | Places with high mains spikes |
| X2 | 2.5 kV | General use |
| Y1 | 8 kV | Highest safety |
| Y2 | 5 kV | General use |

A Y2 part can replace an X2 part, but never the other way round. ([Vishay](https://www.vishay.com/docs/48153/ms7286_emi_safety_capacitor_solutions_v03.pdf), [All About Circuits](https://www.allaboutcircuits.com/technical-articles/safety-capacitor-class-x-and-class-y-capacitors/))

**Why are mains Y capacitors so small?** A little current always flows through them to earth. For 4.7 nF at 230 V and 50 Hz:

$$
\begin{aligned}
I &= 2\pi f\,C\,V \\[4pt] &= 2\pi \times 50\ \text{Hz} \times 4.7\ \text{nF} \times 230\ \text{V} \approx 0.34\ \text{mA}
\end{aligned}
$$

Safety standards limit this current, so mains Y capacitors are usually a few nF. An X capacitor also stays charged after you pull the plug, so a resistor across it must empty it.

**On low voltage DC,** such as a 12 or 24 V vehicle, USB or a battery, you don’t need the safety classes. You can still use capacitors in the same two places, and the example above does. They are ordinary parts, and they can be as big as 220 nF. The high voltage side of an electric vehicle is different, and does need safety rated parts.

### Try it with my EMI filter calculator

My earlier post [How an EMI Filter Works: Watch the Noise Move](/posts/How-an-EMI-Filter-Works/) has two tools. The **playground** calculates a first filter from your switching frequency. The **detailed simulator** checks it with real part flaws against CISPR 25, and also shows ringing and stability.

### Common filter mistakes

- Trusting the number printed on a ceramic capacitor, without its DC bias curve.
- Choosing an inductor that saturates at full load.
- Leaving out the damping, so the filter rings.
- Putting the filter far from the connector, or letting its input and output tracks run side by side. The noise jumps over it.
- Long, thin connections from the capacitors to ground.

## Which tool answers which question

| Your question | Open this tool |
|---|---|
| What does BoardWave still need from me? | Missing data |
| Are any tracks far from 50 Ω? | Impedance of every track |
| Are my USB or Ethernet pairs matched? | Differential pairs |
| How wide should this track be? | Trace impedance |
| What if I change this real track? | Live trace impedance |
| Does this signal ring? | Wave propagation and delay |
| Where along the track is the fault? | TDR impedance |
| Why does it bounce there? | Reflections (openEMS) |
| Which tracks disturb each other? | Crosstalk map |
| Who gets power from where? | Power tree |
| Does each chip get enough voltage? | Voltage drop on all supplies |
| Is copper too narrow for the current? | DC drop and current density |
| Are my capacitors good enough? | Supply impedance and capacitors |
| Which capacitor helps this chip? | Supply impedance at a chip |
| Does my filter work? | Filter on the board |
| Which filter parts should I choose? | Filter calculator |
| Do my outputs disturb the ground? | Ground bounce |
| Which part gets hot? | Heat and temperature |
| Which net is the noisiest? | Near field and emissions |
| Is the quick answer right? | Full wave (openEMS) |
| How do I make a board antenna? | Antenna design (openEMS) |

The tools marked openEMS are slower and more detailed. Use the quick tools first, then openEMS on the few nets that matter.

BoardWave uses two open-source projects made by other people: [openEMS](https://www.openems.de) for the 3D field simulation, and KiSI for the whole-board checks.

## Practical board techniques in one place

| Technique | What to do | Lesson |
|---|---|---|
| Slow the edge | Lower drive strength, or a series resistor at the driver | 1 |
| Whole ground | No gaps under fast tracks | 2 |
| Ground via at a layer change | Right beside the signal’s via | 2 |
| Keep away from the edge | Route fast tracks well inside the ground area | 2 |
| Series termination | About 33 Ω beside the driver, for one receiver on a 50 Ω track. Driver plus resistor should make about 50 Ω | 3 |
| Ground cut under a wide pad | Start with 1.3 × the pad, solid ground on the next layer, then simulate | 3 |
| Space between fast tracks | About 3 × the height above ground | 4 |
| Ground track beside a sensitive one | With ground vias all along it | 4 |
| Small capacitors at the chip | Right beside the supply pins, short and wide tracks, own ground via | 5 |
| Mixed capacitor values | Not too far apart, then check the peaks | 5 |
| Ground via at each ground pin | Right beside the pin | 6 |
| Resistor in every fast output | About 33 Ω, when many outputs switch together | 6 |
| Two or three vias for each ground pin | Side by side, short, right beside the pad | 6 |
| Filter at the connector | Before the noise reaches the cable | 7 |
| Pi filter | Resonance far below the switching frequency, with damping | Filter design |
| Common mode choke with Y capacitors | Enough impedance at the noise frequency, and enough current | Filter design |
| Fuse, then TVS, at a vehicle input | Parts behind the TVS must survive its clamp voltage | Filter design |

## Check your own board in this order

1. In KiCad, press **B** to fill the zones, then save. Unfilled zones look like missing planes.
2. Open the board and press **Stackup**. Compare it with your board maker’s sheet, because every impedance depends on it.
3. Run **Missing data** and fill in what is marked **First**.
4. Run **Impedance of every track**. Look only at fast signals.
5. Run **Crosstalk map** on the whole board.
6. Run **Near field and emissions** on each clock and other fast repeating signal. Note the worst one.
7. Run **TDR impedance** on those nets to find gaps in the plane.
8. Run **Supply impedance at a chip** for your main chips.
9. Fix the worst problem in KiCad, press **Reload**, and compare again.

**Heat and temperature** needs the current of each part first. Press **Part data** and fill in the red values from the datasheets.

## What BoardWave can’t tell you

- **It can’t promise a lab pass.** The emissions graph covers one net, and leaves out cables, slots and the case. Use it to compare two designs.
- **It doesn’t test immunity.** Static shocks (ESD), surges and outside radio signals aren’t simulated.
- **It hasn’t been checked against lab measurements**, only against formulas and other simulators.
- **Your inputs decide the result.** Take rise times and currents from datasheets.

## Sources

- [The Three Elements of an EMC Problem](https://web.mst.edu/emclab/elements.html), Missouri S&T EMC Laboratory: source, path and victim.
- [Fundamentals of EMC 2025](https://learnemc.com/ext/pdf/LearnEMC-Fundamentals-of-EMC-2025.pdf), LearnEMC: return currents and antenna-mode currents. A good next step, but more advanced.
- [BoardWave manual](https://github.com/Krishnawa/boardwave/blob/main/docs/manual.md): every tool in detail.
- [Harmonics in digital signals](https://www.murata.com/en-eu/products/emc/emifil/knowhow/basic/chapter02-p3), Murata: what harmonics are, and why slower edges weaken them.
- [Spectra of Digital Clock Signals](https://incompliancemag.com/spectra-of-digital-clock-signals/), In Compliance: clock harmonics, calculated and measured.
- [Where Does the Knee Frequency Formula Come From?](https://resources.altium.com/p/where-does-knee-frequency-formula-come), Altium: the 0.35 rule and its limits.
