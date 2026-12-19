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

The Rev A PCB is designed with the following specifications:

| Parameter | Specification |
|---|---|
| PCB dimensions | 39.50 × 89.61 mm |
| Number of layers | 2 |
| PCB thickness | 1.6 mm |
| Surface finish | ENIG |
| Design software | KiCad 10.0.9 |
| Microcontroller | ATtiny13A |
| PCB revision | Rev A |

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

### 3D Visualisation

KiCad's 3D viewer is particularly useful for checking the component placement and mechanical arrangement before manufacturing.

I generated several 3D views of the PCB, including top, bottom, and isometric views.

These visualisations help identify component clearance issues and provide a better understanding of the finished assembly.

## Manufacturing Preparation

I also wanted the project to be more than just a KiCad design sitting on my computer.

A PCB project becomes much more useful when it includes the files required for actual manufacturing and assembly.

For this reason, I prepared a complete production package for Rev A.

The package includes:

| Output | Purpose |
|---|---|
| Gerber files | PCB fabrication |
| Drill files | Hole manufacturing |
| BOM | Component procurement |
| Pick and place files | Automated component placement |
| Assembly drawing | Component assembly reference |
| Fabrication drawing | PCB manufacturing reference |
| Schematic PDF | Circuit documentation |
| STEP model | Mechanical integration |
| Interactive BOM | Assembly inspection |
| IPC-2581 | Manufacturing data exchange |
| ODB++ | Manufacturing data exchange |

I also generated individual PCB layer plots and reports to make the design easier to review.

### Design Verification

For design verification, I generated both Electrical Rules Check (ERC) and Design Rules Check (DRC) reports.


The outstanding findings should be reviewed and resolved or explicitly justified before manufacturing.

This is an important part of the design process. Generating manufacturing files does not automatically mean that a PCB is electrically or mechanically validated.

## Project Files

The complete project files are available on GitHub.

**Repository:** [Falcon-Indicator](https://github.com/Krishnawa/Falcon-Indicator)

The repository is organised into the following sections:

| Directory | Contents |
|---|---|
| `Block diagrams/` | System and power architecture diagrams |
| `Code/` | Firmware source and compiled HEX |
| `DRL control/` | KiCad design and production files |
| `DRL control/production/` | Production outputs |
| `DRL control/release/` | Versioned release packages |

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
