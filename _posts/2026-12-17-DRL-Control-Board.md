---
title: DRL Control – Board
date: 2026-12-17 20:00:00 +0530
categories:
- Hardware
- Boards
tags:
- kicad
- drl
- motorcycle
- attiny13
- led-driver
comments: true
toc: false
math: true
mermaid: true
board: DRL-Control
description: To Controll DRL of bike with respect to the Left and Right Indicator
image:
  path: /assets/boards/DRL-Control/top.webp
  alt: DRL Control, top side
---

{% include board.html %}

<!-- Write anything else about the board below this line. -->
---
title: "Falcon Indicator – Designing a Motorcycle DRL Controller"
date: 2026-12-19
categories: [Electronics, Embedded Systems, PCB Design]
tags: [KiCad, DRL Controller, Motorcycle Electronics, ATTiny13A, PCB Design, Hardware Engineering]
---

# Falcon Indicator – Designing a Motorcycle DRL Controller

## Introduction

Here, I'm explaining the design and development of **Falcon Indicator**, a motorcycle Daytime Running Light (DRL) controller that I designed using KiCad.

The idea behind this project is to develop a dedicated electronic controller that manages the left and right DRL channels independently while interfacing with the motorcycle's indicator signals.

Rather than simply switching the DRLs on and off, I wanted to build a compact controller with proper power conditioning, input protection, and a dedicated microcontroller for managing the lighting behaviour.

This project also gave me an opportunity to work on automotive-style power electronics, signal interfacing, PCB layout, and production documentation.

I hope you enjoy the process! I'll walk you through the architecture, circuit design, PCB development, and the files prepared for manufacturing.

## Project Overview

The Falcon Indicator project is organised around a dedicated DRL controller PCB.



The design includes dedicated circuitry for power conditioning, signal interfacing, protection, and output control.

The main objective is to keep the controller compact while maintaining a clear separation between the motorcycle's electrical interface and the control electronics.

## System Architecture

Before jumping into individual circuits, let's understand how the different sections communicate with each other.

The controller can be divided into three major sections:

1. Power management
2. Indicator signal interfacing
3. DRL control and output switching

### Power Management

A motorcycle electrical system is not a particularly clean power source. Voltage variations, electrical transients, and noise make power conditioning an important part of the design.

I wanted the controller to have a properly conditioned supply rather than connecting every component directly to the incoming supply.

The power architecture incorporates several stages:

- Transient protection using TVS diodes.
- Reverse-polarity protection and rectification.
- Regulated supply rails for the control electronics.
- Output is protected with resettable fuse.

The design uses separate voltage regulation stage:

```mermaid
flowchart LR
    BAT["Bike battery<br/>12 V (9–14.8 V)"] --> D5["D5 SS14<br/>reverse polarity"]
    D5 --> TVS["D6 SMA5J18A<br/>TVS, 18 V"]
    TVS --- C["C1 100 µF<br/>C2 100 nF"]
    C --> U3["U3 TPP302080<br/>buck, 500 kHz"]
    U3 --> V5["+5 V<br/>ATtiny13A"]
```

#### Buck converter input voltage

The 5 V rail is made by a **TPP302080** synchronous buck converter from 3PEAK (U3). Its input is the board's **+12 V rail**: the bike's battery voltage after the SS14 reverse-polarity diode (D5), so about 0.4 V below the battery.

| Parameter                       | Value                                                                  | What it means here                                                     |
| ------------------------------- | ---------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Input voltage, operating        | **4.5 V to 30 V**                                                      | Covers everything a 12 V bike system does in normal use                |
| Input voltage, absolute maximum | 36 V                                                                   | Above this the IC can be damaged                                       |
| Under-voltage lockout           | Turns on at 4.3 V, off at 3.9 V (typ.)                                 | Stops cleanly when the input collapses, instead of running erratically |
| Output                          | 5.0 V                                                                  | Set by R7 = 22 kΩ and R8 = 3 kΩ: 0.6 V × (1 + 22 k / 3 k) = 5.0 V      |
| Output current                  | Up to 2 A                                                              | Far more than the ATtiny13A and the optocouplers need                  |
| Switching frequency             | 500 kHz                                                                | With L1 = 15 µH and 2 × 22 µF at the output                            |
| Quiescent current               | 70 µA (2 µA when disabled)                                             | Very little drain on the bike battery                                  |
| Soft-start                      | 2 ms, internal                                                         | No inrush spike when the ignition is switched on                       |
| Protection                      | Over-current (hiccup), output over-voltage, thermal shutdown at 160 °C | The regulator protects itself if something goes wrong                  |

A motorcycle's "12 V" is rarely 12 V:

| Condition                                       | Typical battery voltage                    | Buck input (after D5) | Inside 4.5–30 V?                       |
| ----------------------------------------------- | ------------------------------------------ | --------------------- | -------------------------------------- |
| Engine off                                      | 12.0–12.8 V                                | ~11.6–12.4 V          | ✅                                      |
| Engine running, charging                        | 13.8–14.8 V                                | ~13.4–14.4 V          | ✅                                      |
| Weak battery or cranking dip                    | down to ~9 V                               | ~8.6 V                | ✅                                      |
| Jump start from a 24 V source                   | 24 V for up to a minute                    | ~23.6 V               | ✅ but the 18 V TVS conducts, see below |
| Load dump (battery disconnected while charging) | 35 V (clamped system) to 101 V (unclamped) | see below             | ⚠️ needs protection, see below          |

#### Load dump: what it is

A **load dump** happens when the battery is suddenly disconnected while the alternator (on a motorcycle, the stator and regulator/rectifier) is charging it. That can be a loose or corroded battery terminal, a blown main fuse, or a battery that fails internally.

The charging system was pushing current into the battery. When the battery disappears, the stator's magnetic field and the regulator take time to react. For a fraction of a second, all that energy goes into the rest of the wiring instead. The battery was also the big capacitor that kept the voltage smooth, so the voltage shoots up.

It is the **most energetic transient** in a vehicle's electrical system. It's not a nanosecond spike like ESD: it can last hundreds of milliseconds and deliver tens of amps.

The automotive standard **ISO 16750-2** describes it for 12 V systems:

|                        | Test A: unsuppressed load dump               | Test B: suppressed load dump              |
| ---------------------- | -------------------------------------------- | ----------------------------------------- |
| Where it applies       | Charging system **without** central clamping | Charging system **with** central clamping |
| Peak voltage (Us)      | **79 V to 101 V**                            | clamped to **35 V**                       |
| Duration (td)          | 40 ms to 400 ms                              | 40 ms to 400 ms                           |
| Source resistance (Ri) | 0.5 Ω to 4 Ω                                 | 0.5 Ω to 4 Ω                              |

![Voltage transient comparison](assets/img/DRL Control/voltage-transient-comparison.svg)

The low source resistance (down to 0.5 Ω) is what makes it dangerous: the source can push a lot of current into anything that tries to clamp it.

On a motorcycle, the shunt-type regulator/rectifier normally limits the voltage. When it's working, the bike's system behaves more like Test B. When the regulator/rectifier fails, the voltage can go much higher, even during normal riding.

#### How this board is protected

| Stage               | Part                                 | What it handles                                                                                                                            |
| ------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| 1. Reverse polarity | D5, SS14 Schottky in series          | Battery connected backwards: D5 blocks, nothing downstream sees negative voltage                                                           |
| 2. Fast transients  | D6, SMA5J18A TVS (500 W)             | Short spikes from switching loads, the horn, the starter and ignition. Starts conducting around 20 V and clamps short pulses to about 29 V |
| 3. Filtering        | C1 100 µF + C2 100 nF                | Smooths ripple and absorbs very short spikes before the buck                                                                               |
| 4. Regulation       | U3 TPP302080 buck                    | Holds 5.0 V for the ATtiny13A anywhere from about 5.5 V to 30 V in. Its 36 V absolute maximum leaves margin above the TVS clamp            |
| 5. Outputs          | F1, F2 resettable fuses + D7, D8 TVS | Protect the DRL outputs from shorts and spikes on the wiring                                                                               |

In normal riding (11.6–14.4 V at the buck) the TVS does nothing at all. Its 18 V stand-off voltage keeps it switched off. Only a spike above about 20 V makes it conduct.

#### Is that enough for a load dump?

To be honest: **not for a full one.** A 500 W SMA-size TVS is sized for short pulses (its rating is for a 10/1000 µs pulse, about 1 ms long). A load dump is up to 400 ms long and can deliver tens of amps. Holding that down to 29 V means the TVS would have to absorb far more energy than it can. It would fail, usually as a short circuit.

The same applies to a long **24 V jump start**: 24 V is above the TVS's ~20 V breakdown, so it conducts continuously and overheats.

In this design, the surge current through D6 also has to pass through D5 (SS14, 1 A). So in a large load dump, D5 is likely to fail too. That breaks the circuit and protects the bike's wiring, but the board needs repair.

What the current design does well is the **suppressed load dump** case on a healthy bike. The 35 V level is within the buck's 36 V absolute maximum, and the 100 µF input capacitor and the TVS soak up the leading edge. But it's at the edge of the ratings, not comfortably inside them.

#### Improvements for the next revision

| Improvement                                                                                                    | Why                                                                                                   |
| -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| A TVS made for load dump, such as the Vishay **SM8S** series (e.g. SM8S24A, 6600 W)                            | Rated by the manufacturer for ISO 16750-2 load dump. A 24 V stand-off also survives a 24 V jump start |
| A resettable or blade fuse at the input, before the TVS                                                        | If the TVS fails short, the fuse opens instead of the wiring overheating                              |
| A larger series diode (e.g. a 3 A SS34 or an SMC-size Schottky), or an ideal-diode / reverse-protection MOSFET | Survives the surge current, with a lower voltage drop                                                 |
| A surge stopper IC (e.g. LTC4380 or similar) in front of the buck                                              | Disconnects or limits the input during the whole surge, so the 5 V rail rides through a load dump     |
| A higher-voltage buck (40–60 V input)                                                                          | More margin between the clamp voltage and the regulator's maximum                                     |

For a small add-on board like this one, the simplest big upgrade is: **input fuse → series diode → SM8S-class TVS → buck**.

#### Why a buck converter is the right choice

**1. A wide input range with a lot of margin.**
The buck runs from 4.5 V up to 30 V, so it has more than 15 V of headroom over the highest normal charging voltage. The TVS diode D6 (SMA5J18A) starts conducting at about 20 V and clamps a fast spike to around 29 V. That's still inside the buck's 30 V operating range and well below its 36 V absolute maximum, so the TVS and the buck work as a matched pair.

**2. It keeps the 5 V steady when the battery dips.**
A 5 V output only needs a little more than 5 V at the input. So the ATtiny13A stays powered and doesn't reset during starter cranking or with a weak battery. Below about 3.9 V the under-voltage lockout turns the regulator off cleanly, instead of letting the microcontroller brown out.

**3. Much less heat than a linear regulator.**
A linear regulator such as a 7805 drops the whole difference between input and output as heat. Its efficiency can never be better than Vout / Vin:

$$
\eta_{\text{linear}} \le \frac{V_{out}}{V_{in}} = \frac{5\ \text{V}}{14.4\ \text{V}} \approx 35\ \%
$$

With the engine running, almost two thirds of the power would be wasted as heat. A synchronous buck switches the input on and off and smooths it with L1 and the output capacitors, so its efficiency stays high over the whole input range. Less heat matters in a small sealed box sitting next to a hot engine.

**4. Low current draw from the battery.**
A buck converts power, not current. At 14 V in and 5 V out it takes roughly a third of the output current from the battery, where a linear regulator takes all of it. The 70 µA quiescent current is also small enough to leave the board connected without worrying about draining a parked bike.

**5. Good behaviour at light load.**
The controller only needs a few milliamps most of the time. The TPP302080 is the version with an automatic power-save (pulse-skip) mode, so it stays efficient at light load instead of wasting power switching at full speed.

**6. Small and simple.**
The whole regulator is a 6-pin TSOT-23 package with an internal soft-start, compensation and power MOSFETs. Only a handful of external parts are needed: the inductor, input and output capacitors, the bootstrap capacitor and two feedback resistors.

> Datasheet: [TPP30208x, 30 V input, 2 A synchronous step-down regulator](https://prod-parts-data.s3.amazonaws.com/TPP302080-T6TR/datasheet/1_DatasheetTPP30208.pdf) (3PEAK).
{: .prompt-info }



## Indicator Signal Interface

The controller needs to understand when the motorcycle's left or right indicator is activated.

However, directly interfacing an external automotive signal with a microcontroller is not something I wanted to do without considering electrical isolation and protection.

The circuit uses EL8171S1 optocoupler devices as part of the signal interface.

An optocoupler transfers a signal through light rather than a direct electrical connection between its input and output sides.

This provides electrical isolation between the external signal interface and the controller's logic circuitry.

The signal conditioning section is particularly important because the motorcycle's electrical environment can be noisy.

## DRL Control

The central part of this project is the DRL control logic.

The intention is to control the left and right DRL channels independently based on their corresponding indicator signals.

When the left indicator is activated, the left DRL channel can be switched off while the right DRL remains unaffected.

The same behaviour applies to the right side.

This avoids unnecessarily switching off both DRL channels when only one indicator is being used.

### Microcontroller

The design uses the ATtiny13A microcontroller.

I selected a small 8-bit AVR microcontroller for the control logic because this application does not require a complicated processing architecture.

The microcontroller is responsible for monitoring the input signals and controlling the corresponding output stages.

The output switching stage uses AO3400A MOSFETs.

Using a dedicated switching device allows the microcontroller to control the DRL load without directly driving the load from its GPIO pins.

### Firmware

The repository also includes an earlier Arduino-compatible Hayabusa Indicator firmware implementation.

The firmware demonstrates the independent left and right channel control logic.

The basic idea is to monitor each indicator input and maintain a separate timestamp for each channel.

When an indicator becomes active, the corresponding DRL is switched off.

After the indicator signal becomes inactive, the firmware waits for a defined timeout before restoring the DRL.

The existing example uses a 1500 ms timeout.

This is useful for ensuring that the DRL does not immediately turn back on between indicator pulses.

The firmware is available in the repository under:

{% include github-code.html url="https://github.com/Krishnawa/Falcon-Indicator/tree/main/Code/Hayabusa_Indicator" %}

Note that this firmware example and the current Rev A DRL controller PCB are separate repository assets; the firmware should be checked against the final PCB pin assignments before programming the production board.

## Circuit Design and Schematic

Once the overall architecture was established, I moved on to the schematic design in KiCad.

I prefer developing the schematic before moving to PCB layout because it gives me a clear understanding of the electrical connections and makes it easier to identify issues during the design process.



## PCB Design

After completing the circuit design, I moved on to PCB development.

The PCB is designed as a two-layer board with a thickness of 1.6 mm.

One of the important considerations was arranging the power circuitry, signal interface, microcontroller, and output switching components in a compact layout.

I also wanted to maintain a logical component arrangement so that the board would be easier to inspect, assemble, and troubleshoot.

The Rev A board measures 39.50 × 89.61 mm.

The Rev A PCB is designed with the following specifications:

| Parameter        | Specification    |
| ---------------- | ---------------- |
| PCB dimensions   | 39.50 × 89.61 mm |
| Number of layers | 2                |
| PCB thickness    | 1.6 mm           |
| Surface finish   | ENIG             |
| Design software  | KiCad 10.0.9     |
| Microcontroller  | ATtiny13A        |
| PCB revision     | Rev A            |

### 3D Visualisation

KiCad's 3D viewer is particularly useful for checking the component placement and mechanical arrangement before manufacturing.

I generated several 3D views of the PCB, including top, bottom, and isometric views.

These visualisations help identify component clearance issues and provide a better understanding of the finished assembly.

## Manufacturing Preparation

I also wanted the project to be more than just a KiCad design sitting on my computer.

A PCB project becomes much more useful when it includes the files required for actual manufacturing and assembly.

For this reason, I prepared a complete production package for Rev A.

The package includes:

| Output               | Purpose                       |
| -------------------- | ----------------------------- |
| Gerber files         | PCB fabrication               |
| Drill files          | Hole manufacturing            |
| BOM                  | Component procurement         |
| Pick and place files | Automated component placement |
| Assembly drawing     | Component assembly reference  |
| Fabrication drawing  | PCB manufacturing reference   |
| Schematic PDF        | Circuit documentation         |
| STEP model           | Mechanical integration        |
| Interactive BOM      | Assembly inspection           |
| IPC-2581             | Manufacturing data exchange   |
| ODB++                | Manufacturing data exchange   |

I also generated individual PCB layer plots and reports to make the design easier to review.

### Design Verification

For design verification, I generated both Electrical Rules Check (ERC) and Design Rules Check (DRC) reports.


The outstanding findings should be reviewed and resolved or explicitly justified before manufacturing.

This is an important part of the design process. Generating manufacturing files does not automatically mean that a PCB is electrically or mechanically validated.

## Project Files

The complete project files are available on GitHub.

**Repository:** [Falcon-Indicator](https://github.com/Krishnawa/Falcon-Indicator)

The repository is organised into the following sections:

| Directory                 | Contents                               |
| ------------------------- | -------------------------------------- |
| `Block diagrams/`         | System and power architecture diagrams |
| `Code/`                   | Firmware source and compiled HEX       |
| `DRL control/`            | KiCad design and production files      |
| `DRL control/production/` | Production outputs                     |
| `DRL control/release/`    | Versioned release packages             |

The Rev A release package includes the schematic, fabrication and assembly documentation, 3D models, Gerbers, BOM, and manufacturing reports.

## What's Next?

Rev A is the current PCB design milestone. The next important step is to validate the actual hardware.

My next steps include:

- Manufacturing the PCB.
- Assembling the components.
- Verifying the power supply and protection stages.
- Testing the indicator input interface.
- Checking independent left and right DRL operation.
- Validating the controller under real motorcycle electrical conditions.
- Reviewing the thermal performance and reliability of the output stage.

I also want to evaluate the behaviour under different operating conditions rather than relying only on bench testing.

## Conclusion

This project is another step in exploring practical embedded electronics and automotive hardware design.

What I particularly enjoyed about this project was working across different aspects of hardware development, from power architecture and signal interfacing to PCB layout and manufacturing preparation.

I believe a good hardware design should not stop at a working schematic. It should also consider protection, layout, manufacturability, documentation, and eventually real-world validation.

That's the direction I wanted to take with Falcon Indicator.

I hope you enjoyed going through the design process. If you have any questions, suggestions, or ideas for improving the design, feel free to leave a comment!

**Thanks for reading!**
