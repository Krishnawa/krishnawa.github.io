---
title: BEEWATCH MK2 – Board
date: 2026-12-17 20:00:00 +0530
categories:
- Hardware
- Boards
tags:
- beewatch
- kicad
- esp32
- gps
comments: true
toc: false
board: BEEWATCH-MK-Part-2
description: A round GPS smartwatch built around the ESP32-S3. It has a 1.28" round 240×240 display, a Reyax RYS8830 GNSS module, a 6-axis motion sensor, a buzzer, two buttons and a USB-C port for charging and programming. The main board and the display board are made as one panel.
image:
  path: /assets/boards/BEEWATCH-MK-Part-2/top.webp
  alt: BEEWATCH MK2, top side
---

{% include board.html %}

<!-- Write anything else about the board below this line. -->
## Introduction

In this section, I'll explain the complete architecture of the BEEWATCH MK2, describing each block and explaining how and why I designed the circuits.

I hope you enjoy following the design process! I'll walk you through each step, so sit back, relax, and enjoy the blog. If you have any questions or suggestions, please feel free to leave a comment below.

## BLOCK DIAGRAMS

Before diving into the schematic, it's always a good idea to create a block diagram that clearly illustrates the overall system architecture. For the BEEWATCH MK2, I've created two block diagrams:

- Power Architecture Block Diagram
- Functional Block Diagram

The **Power Architecture Block Diagram** illustrates how power is distributed to each peripheral and functional block, including their respective voltage requirements and current consumption. This makes it easier to understand the overall power distribution and estimate the device's power consumption.

On the other hand, the **Functional Block Diagram** illustrates how the different peripherals and functional blocks are interconnected with each other and the main controller. It provides an overview of how the hardware works, highlighting the interfaces used and the connections between each block.

### BEEWATCH MK2 – Power Architecture Block Diagram

Since this is a smartwatch, the primary power source is a 3.7V Li-ion battery with a capacity of 250mAh. To charge the battery, I've included a dedicated Li-ion battery charger circuit. A USB Type-C connector is used for both battery charging and programming the device.

The buzzer is powered directly from the output of the power switch, which is the battery voltage when USB is unplugged. The main controller (ESP32-S3), gyroscope sensor (MPU6050), LCD display, and optional RGB LED (WS2812B) are powered through a 3.3V regulator (ME6217C33M5G), which has a maximum output current rating of 800mA.

The GPS module requires two additional voltage rails: 1.8V and 0.92V. For these, I've used an LDO regulator (S-1206B18-M3T1G) and a buck converter (LTC3549EDCB), respectively. Both regulators can supply up to 250mA of current.

### BEEWATCH MK2 – Functional Block Diagram

As you can see, the BEEWATCH MK2 is a relatively simple smartwatch, so the number of peripherals is kept to a minimum.

The main component is the display: a 1.28-inch, 240 × 240 TFT LCD driven by the GC9A01 display controller. It communicates with the ESP32-S3 through the SPI interface.

Another key component is the GPS module from Reyax (RYS8830). It supports both I2C and UART interfaces, but I've chosen UART to keep the implementation simple. Since the GPS module uses 1.8V logic levels while the ESP32-S3 uses 3.3V logic, a voltage-level shifter is required to ensure proper communication between the two devices.

I'm using the MPU6050 to obtain gyroscope and accelerometer data. It communicates with the ESP32-S3 through the I2C interface.

To monitor the battery voltage, I've dedicated one of the ESP32-S3's ADC pins to voltage measurement. For programming and debugging, I'm using a USB Type-C connection, taking advantage of the ESP32-S3's built-in USB OTG functionality.

Finally, the two push buttons, WS2812B RGB LED, and buzzer are connected directly to the ESP32-S3's GPIO pins.

## POWER BUDGET

The power architecture block diagram shows *where* the power goes. The power budget puts numbers on it: how much current each block takes in each state, how much the regulators can give, and how long the battery lasts in real use.

The battery in the schematic is a **3.7 V, 400 mAh Li-Po** (BT1). I only count about **340 mAh (85 %)** as usable: below about 3.5 V the 3.3 V LDO starts to drop out during Wi-Fi bursts, so the firmware should treat 3.5 V as empty.

Numbers come from the datasheets where they exist. Values marked with \* are my estimates and will be replaced with measured values once the board is running.

### Current per block

| Block | Part | Rail | Sleep / off | Low power | Active | Peak |
|---|---|---|---|---|---|---|
| MCU | ESP32-S3FH4R2 | 3.3 V | 8 µA (deep sleep) | 380 µA (light sleep) | ~25 mA\* (CPU on, radio off) | 340 mA (Wi-Fi TX, 802.11b, 21 dBm) |
| Display controller | GC9A01 | 3.3 V | ~20 µA\* (sleep in) | – | ~3 mA\* | – |
| Display backlight | 2 LEDs, R19 = 22 Ω, Q2 | 3.3 V | 0 (Q2 off) | PWM dimmed | ~14 mA\* | – |
| IMU | MPU-6050 | 3.3 V | 5 µA | 10–140 µA (accel. low-power, 1–40 Hz) | 3.8 mA (gyro + accel.) | 3.9 mA |
| RGB LED | WS2812B | 3.3 V | ~0.7 mA\* (idle, even when dark) | – | – | ~36 mA\* (full white) |
| GNSS | RYS8830 + LTC3549 buck | 1.8 V / 0.92 V | 0 (Q8 off) | 0.26 mA (sleep) | 8.2 mA (tracking) | 11.5 mA (acquisition) |
| Buzzer | CL9032A | VBAT | 0 | – | ~40 mA\* (beeping) | ~90 mA\* |
| Battery sense | R44, R45, Q9 | VBAT | 0 | – | 0.21 mA (only while measuring) | – |
| 3.3 V LDO | ME6217C33M5G | – | ~60 µA\* (quiescent) | – | – | 800 mA max |
| 1.8 V LDO | S-1206B18 | – | 1 µA (quiescent) | – | – | 250 mA max |
| Charger | MCP73832 | – | 0.25 µA (battery drain, no USB) | – | – | – |

Two things are worth noticing:

- **Every regulator except the GNSS buck is linear.** A linear regulator passes its load current straight through, so 8.2 mA for the GNSS at 1.8 V is still 8.2 mA from the battery. The voltage difference is lost as heat.
- **The WS2812B never really sleeps.** Its driver takes about 0.7 mA even when the LED is dark. That is almost ten times the rest of the watch in deep sleep put together.

### Regulator headroom

| Rail | Regulator | Worst case load | Rating | Margin |
|---|---|---|---|---|
| 3.3 V | ME6217C33M5G | ~408 mA (Wi-Fi TX + display + IMU + GNSS + LED white) | 800 mA | ~2× |
| 1.8 V | S-1206B18 | 11.5 mA (GNSS acquisition) | 250 mA | ~20× |
| 0.92 V | LTC3549 | GNSS core, a few mA | 250 mA | large |

At the worst case, with the buzzer on as well, the battery gives about **500 mA (≈ 1.25 C)** for a short burst. The 3.3 V LDO then drops (4.2 V − 3.3 V) × 0.41 A ≈ **0.37 W** in a SOT-23-5 package. That's fine for a Wi-Fi burst, but not for long.

### Battery life

| Use case | What is on | Average current | Battery life (340 mAh) |
|---|---|---|---|
| Storage | Everything asleep | 0.79 mA (0.09 mA without the WS2812B) | ~18 days (~150 days without the WS2812B) |
| Everyday watch | Screen on ~72 min a day, wrist-raise detection, one Wi-Fi time sync, two alarms | 72 mAh per day | **~4.7 days** |
| Everyday watch, no RGB LED | Same, with the WS2812B left off the board or switched off | 55 mAh per day | ~6.2 days |
| Everyday watch, no RGB LED, backlight at 50 % | Same, backlight dimmed with PWM | 47 mAh per day | ~7.3 days |
| GPS activity, screen off | GNSS tracking, IMU on, ESP32-S3 in light sleep reading the GNSS | ~14.5 mA | ~23 hours |
| GPS activity, screen always on | Same, with the display and backlight on | ~52 mA | ~6.6 hours |

How the everyday case adds up:

| Part of the day | Current | Time | Charge |
|---|---|---|---|
| Screen on (CPU 25 mA + display 3 mA + backlight 14 mA + IMU 0.5 mA + LED idle + LDO) | 43.3 mA | 1.2 h | 52.0 mAh |
| Asleep (deep sleep, IMU wrist-raise at 20 Hz, display asleep, LED idle, LDO) | 0.86 mA | 22.8 h | 19.6 mAh |
| Wi-Fi time sync (10 s at ~120 mA\*) | – | – | 0.3 mAh |
| Two alarms (5 s each at ~40 mA\*) | – | – | 0.1 mAh |
| **Total** | | | **72.0 mAh per day** |

My requirement was **one week** on one charge. The budget shows that the screen-on time dominates, and that the always-on WS2812B costs more than a full day of sleep. Without the LED and with the backlight dimmed, the watch reaches about a week.

### Charging

The MCP73832 charge current is set by R20: I<sub>REG</sub> = 1000 V / R<sub>PROG</sub> = 1000 / 22 kΩ ≈ **45 mA**. A 400 mAh cell then takes about 9–10 hours to charge. On USB, the system runs from VBUS through D2, so charging and running the watch at the same time is no problem for a 500 mA USB port.
