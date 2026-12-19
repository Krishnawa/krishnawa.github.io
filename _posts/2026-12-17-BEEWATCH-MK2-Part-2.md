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

The buzzer is powered directly from the battery. The main controller (ESP32-S3), gyroscope sensor (MPU6050), LCD display, and optional RGB LED (WS2812B) are powered through a 3.3V regulator (ME6217C33M5G), which has a maximum output current rating of 800mA.

The GPS module requires two additional voltage rails: 1.8V and 0.92V. For these, I've used an LDO regulator (S-1206B18-M3T1G) and a buck converter (LTC3549EDCB), respectively. Both regulators can supply up to 250mA of current.

### BEEWATCH MK2 – Functional Block Diagram

As you can see, the BEEWATCH MK2 is a relatively simple smartwatch, so the number of peripherals is kept to a minimum.

The main component is the display: a 1.28-inch, 240 × 240 TFT LCD driven by the GC9A01 display controller. It communicates with the ESP32-S3 through the SPI interface.

Another key component is the GPS module from Reyax (RYS8830). It supports both I2C and UART interfaces, but I've chosen UART to keep the implementation simple. Since the GPS module uses 1.8V logic levels while the ESP32-S3 uses 3.3V logic, a voltage-level shifter is required to ensure proper communication between the two devices.

I'm using the MPU6050 to obtain gyroscope and accelerometer data. It communicates with the ESP32-S3 through the I2C interface.

To monitor the battery voltage, I've dedicated one of the ESP32-S3's ADC pins to voltage measurement. For programming and debugging, I'm using a USB Type-C connection, taking advantage of the ESP32-S3's built-in USB OTG functionality.

Finally, the two push buttons, WS2812B RGB LED, and buzzer are connected directly to the ESP32-S3's GPIO pins.