---
title: The One GPS Module Every DIYer Needs to Know About
date: 2025-05-20 07:40:00 +0530
categories: [Homelab, Modules]
tags: [gps, gnss, uart, i2c]
comments: true
mermaid: true
math: true
image:
    path: https://i.postimg.cc/pTpkdDWv/RYS8830-3.png
    lqip: https://i.postimg.cc/pTpkdDWv/RYS8830-3.png
    alt: RYS8830
---

## Introduction

I'm working on a GNSS-based watch to get accurate time ⌚, so I needed a tiny GNSS module that's both affordable and easy to use. Luckily, I found the **RYS8830** from [Reyax](https://reyax.com), a Chinese company that designs and manufactures GNSS modules, along with LoRa, Bluetooth, and cellular (4G/LTE) modules for IoT (Internet of Things) applications.

The RYS8830 is available locally for me, which is a big plus. It's incredibly small, just **11 × 11 × 2.2 mm**  and has very low current consumption (idle current: **3.7 mA**, sleep current: **0.26 mA**), making it a perfect fit for my project. So I thought this module might be a good fit for your future project too.

### Key Features of the RYS8830 

- **Small SMD form factor (11 x 11 mm)**
- **Ultra low power consumption**
- **Enhanced GNSS filter and low noise amplifier (LNA)**
- **Embedded antenna** for simplified integration
- **Powered by SONY CXD5605AGF Engine**

These features make it ideal for compact, battery-powered projects like wearables and IoT sensors.

Personally, working with GNSS feels like dealing with alien technology 👽. Once you understand the magic behind it, it genuinely gives you goosebumps!

Just think about it: you're getting the **exact time from your GNSS receiver** by decoding the data from multiple GNSS satellites 🛰️ flying over **20,000 km++** above the Earth 🌍. Mind-blowing, right?

Maybe I'll write a blog about GNSS sometime in the future. Stay tuned!


## What This Blog Covers

In this blog, I'm introducing the tiny GPS module **RYS8830**, and using its evaluation board to show how we can communicate with it to gather useful information like:

- **Basic understanding of GNSS**
- **The RYS8830's pins, specifications and commands**
- **NMEA-0183 GNSS Message structure**
- **Time**
- **Date**
- **Position**
- **Speed**
- **Altitude**

Let’s explore how to bring precise satellite timing to your next DIY project!

## Basic Understanding of GNSS

If you think the GNSS module in your device (like your smartphone) gets location data by **sending a request to a satellite** and the satellite then **replies with your location**, you're actually mistaken.

Think about it — there are around **6.9 billion smartphones** in the world, plus many more GNSS-enabled devices in **vehicles, drones, aviation, maritime, farming**, and other applications totaling over **1.5 billion** additional devices. If each device were actively sending requests to satellites and waiting for a reply, imagine how many satellites and how much processing power that would require!

It's okay to think this way at first, but let's break down how it really works.

---

A **GNSS system** typically has **24 to 30+ satellites** orbiting Earth at around **20,000 km altitude**. These satellites are **constantly broadcasting radio signals** that include:
- Their current **position**
- The **exact time**, from highly precise **atomic clocks**

Your device like a smartphone or a GNSS module is a **passive receiver**. It **picks up these signals** from multiple satellites and **measures the time delay** between when the signal was sent and when it was received.

Using this delay, the receiver calculates the **distance** to each satellite. Then, it uses [**Trilateration**](https://en.wikipedia.org/wiki/Trilateration) to determine its exact position on Earth.

To calculate your position in 3D space (latitude, longitude, altitude), you need a **minimum of 3 satellites**. But there's a catch:  
Your device's clock is **not synchronized** with the atomic clocks in the satellites. Even a **microsecond** (1 µs) of timing error can cause a **300 km error** in calculated position.

To fix this, your receiver needs a **4th satellite** to solve for the **time offset**, so in practice, **you need at least 4 satellites** for an accurate location fix.

I'm not diving into too much detail here, but if you're curious, I recommend watching this [**YouTube video**](https://www.youtube.com/watch?v=qPTIi7Ds15M) for a better visual explanation.

---

You might notice that I often say “**GPS**” instead of “GNSS.” Why?

That’s because **GPS** was the **first GNSS**, built by the **United States**. It stands for **Global Positioning System**. It was initially developed for **military use**, and was opened to the public in the **1980s**, after a tragic incident in 1983 where a **civilian airliner (KAL 007)** was shot down due to navigation errors. Since then, GPS has become the **most widely used** term, even though today we have multiple GNSS systems like **GLONASS, Galileo, BeiDou,** and **NavIC**.

So, I use the word “GPS” simply because it’s more familiar and widely recognized, even though “GNSS” is the correct general term.

---

I hope this short overview helps you understand the **basic working of GNSS** and clears up common misconceptions!


Here is how the GNSS systems of different countries compare:

### 🛰️ Global GNSS Systems Comparison Table

| GNSS System | Country / Region | Constellation Name | # Satellites (Operational) | Frequency Bands      | Accuracy (Civil) | Altitude (km)             | Orbital Type       | Notes                                             |
|-------------|------------------|---------------------|-----------------------------|-----------------------|------------------|----------------------------|---------------------|---------------------------------------------------|
| **GPS**     | 🇺🇸 USA           | NAVSTAR              | 31+                         | L1, L2, L5            | ~5 m             | ~20,200                    | MEO                 | First GNSS, fully operational since 1995          |
| **GLONASS** | 🇷🇺 Russia        | GLONASS              | 23+                         | L1, L2, L3            | ~5–10 m          | ~19,100                    | MEO                 | Slightly lower orbits than GPS                   |
| **Galileo** | 🇪🇺 EU            | Galileo              | 28+ (24 usable)             | E1, E5, E6            | <1 m             | ~23,222                    | MEO                 | Dual-frequency for all users                     |
| **BeiDou**  | 🇨🇳 China         | BeiDou (BDS)         | 45+                         | B1, B2, B3            | ~2.5–5 m         | ~21,500 (MEO), ~36,000 (GEO) | MEO, IGSO, GEO     | BDS-3 offers worldwide coverage                  |
| **NavIC**   | 🇮🇳 India         | IRNSS / NavIC        | 7 (4 more planned)          | L5, S-band            | ~10–20 m         | ~36,000                    | GEO + IGSO         | Regional system covering India + 1500 km         |
| **QZSS**    | 🇯🇵 Japan         | QZSS (Michibiki)     | 4 (7 planned by 2025)       | L1, L2, L5, L6        | ~0.5–1 m (with GPS) | ~36,000                 | Quasi-Zenith + GEO | Regional GPS enhancement in Asia-Pacific region  |

> **Fun fact:** every GPS signal is built from one 10.23 MHz atomic clock frequency. The L1 carrier that the RYS8830 listens to is exactly 154 × 10.23 MHz = **1575.42 MHz**, and the C/A code runs at 10.23 MHz ÷ 10 = 1.023 MHz.
{: .prompt-tip }

> **Another one:** the first commercial GPS receivers, in the early 1980s, were the size of a suitcase. The Texas Instruments TI 4100 weighed about 24 kg and cost more than $100,000. Today a chip smaller than a coin does the same job for a few dollars.
{: .prompt-tip }

## Meet the RYS8830

![RYS8830 with a coin](https://i.postimg.cc/hPvfzjWm/RYS8830-Coin.png)

## Pin out
![Pinout](https://i.postimg.cc/NfFPRBYv/RYS8830-PINOUT.png)

| Pin | Name | I/O | What it does |
|-----|------|-----|--------------|
| 1, 7, 16, 22, G1–G4 | GND | – | Ground |
| 2 | NC | – | Leave unconnected |
| 3 | LDO2_OUT | O | Internal LDO output for the memory core |
| 4 | VDD | I | Main supply, 1.8 V |
| 5 | LDO_IN | I | Core supply: 0.92 V from a buck converter, or 1.8 V |
| 6 | LDO1_OUT | O | Internal LDO output for the digital block |
| 8 | I2C_SDA | I/O | Leave unconnected if not used |
| 9 | I2C_SCL | I/O | Leave unconnected if not used |
| 10 | BOOT_REC | I/O | Reserved, connect to GND |
| 11 | SEN_IRQ_IN | I | Interrupt input, leave unconnected if not used |
| 12 | RST_X | I | Reset, active low |
| 13 | RTC_CLK_IN | I | 32.768 kHz clock input, connect to GND if not used |
| 14 | SYSTEM0 | I | Picks the host interface: **VDD = UART**, **GND = I2C** |
| 15 | EXTLD_IN | I | Timing input from an LTE module, leave unconnected if not used |
| 17 | 1PPS_OUT | O | One pulse per second, after `@GPPS 1` |
| 18 | TXD / SCL | O | UART output (or I2C clock) |
| 19 | RXD / SDA | I/O | UART input (or I2C data) |
| 20 | UART_RTS | I/O | Flow control, optional |
| 21 | UART_CTS | I/O | Flow control, optional |

The interface is chosen by **one pin**: tie SYSTEM0 (pin 14) to VDD for UART, or to GND for I2C. Everything else uses the same pins 18 and 19.

## Technical Specifications

### 🔌 Power Supply Voltage

| Item                                | Min. | Typical | Max. | Unit | Condition    |
| ----------------------------------- | ---- | ------- | ---- | ---- | ------------ |
| Power Supply Voltage (VDD)          | 1.71 | 1.8     | 1.89 | V    | VDD          |
| Power Supply Voltage (VDD\_LDO\_IN) | 0.9  | 1.8     | 1.95 | V    | VDD\_LDO\_IN |

### 🌐 GNSS Current consumption in different modes

| Item                          | Min. | Typical | Max. | Unit | Condition |
| ----------------------------- | ---- | ------- | ---- | ---- | --------- |
| Idle Current                  |      | 3.7     |      | mA   | (1)       |
| Satellite Acquisition Current | 16   | 19      |      | mA   | (1)(3)    |
| Satellite Tracking Current    | 9    | 13      |      | mA   | (1)(3)    |
| Idle Current                  |      | 3.3     |      | mA   | (2)(4)    |
| Satellite Acquisition Current |      | 11.5    |      | mA   | (2)(3)(4) |
| Satellite Tracking Current    |      | 8.2     |      | mA   | (2)(3)(4) |
| Sleep0 Mode Current           |      | 0.5     |      | mA   | (2)(4)    |
| Sleep1 Mode Current           |      | 0.26    |      | mA   | (2)(4)    |
| Sleep2 Mode Current           |      | 0.26    |      | mA   | (2)(4)    |
| Satellite Tracking Avg Current (low power mode, `@GSOP 2 1000 0`) | 2.6  |         | 8.2  | mA   | (2)(3)(4) |

> (1) VDD_LDO_IN = 1.8V. (2) VDD_LDO_IN = 0.92V. (3) The typical value is field test. (4) Use buck regulator.
{: .prompt-info }

Feeding the core from a 0.92 V buck converter instead of 1.8 V saves about a third of the tracking current (8.2 mA instead of 13 mA). That is why the [BEEWATCH MK2]({% post_url 2026-12-17-BEEWATCH-MK2-Part-2 %}) has a separate 0.92 V buck just for this module.

### 📡 Interface & Communication

| Item              | Value  | Unit | Notes           |
| ----------------- | ------ | ---- | --------------- |
| I2C Slave         | –      | –    | Clock: 400kHz   |
| Address Length    | 7 bits |      |                 |
| Slave Address     | 0x24   |      |                 |
| Default Baud Rate(UART) | 115200 | bps  | Format: 8, N, 1 |


### 💻 Digital Levels

| Item                    | Min     | Typical | Max     | Unit | Condition |
| ----------------------- | ------- | ------- | ------- | ---- | --------- |
| Input Level High (VIH)  | 0.7×VDD |         | VDD+0.3 | V    |           |
| Input Level Low (VIL)   | -0.3    |         | 0.3×VDD | V    |           |
| Output Level High (VOH) | 0.8×VDD |         | VDD     | V    | @2mA      |
| Output Level Low (VOL)  | 0       |         | 0.2×VDD | V    | @2mA      |

> The I/O pins run at **1.8 V**. An input may not go above VDD + 0.3 V ≈ 2.1 V, so **never connect a 3.3 V or 5 V microcontroller pin straight to the module**. Use a level shifter (see [the ESP32 wiring](#getting-data-from-rys8830_evb-to-esp32) below).
{: .prompt-danger }

### 💾 Memory & RF

| Item                    | Value                          | Unit  | Notes                  |
| ----------------------- | ------------------------------ | ----- | ---------------------- |
| Flash Size              | 8                              | M-bit |                        |
| GNSS Center Frequencies | 1561.098 / 1575.42 / 1602.5625 | MHz   | BeiDou / GPS / GLONASS |

### 🛰️ GNSS Performance

| Item                   | Value | Unit | Condition                 |
| ---------------------- | ----- | ---- | ------------------------- |
| Navigation Update Rate | 1     | Hz   |                           |
| Accuracy (2DRMS)       | 1     | m    | Signal strength: -130 dBm |
| Cold Start             | 35    | s    | Signal strength: -130 dBm |
| Hot Start              | 1     | s    |                           |
| Tracking Sensitivity   | -161  | dBm  |                           |
| Hot Start Sensitivity  | -160  | dBm  |                           |
| Cold Start Sensitivity | -147  | dBm  |                           |
| Altitude Limit         | –     | m    | No limit                  |
| Velocity Limit         | 600   | m/s  |                           |


### 🌡️ Environment & Physical

| Item           | Min | Typical | Max | Unit | Notes               |
| -------------- | --- | ------- | --- | ---- | ------------------- |
| Operating Temp | -40 | 25      | +85 | ˚C   |                     |
| Dimensions     |     |         |     |      | 11mm × 11mm × 2.2mm |
| Weight         |     | 0.43    |     | g    |                     |

### 📐 PCB layout tips from the datasheet

The antenna is inside the module, so where you put it on your board matters a lot:

- Keep metal (and anything else that blocks the sky) away from the top of the module.
- Put it near a **long edge** of the PCB, not in a corner, the centre or on a short edge, and at least 10 mm from the nearest ground plane corner.
- The ground plane should be at least **45 × 25 mm**. Reyax says 78 × 40 mm is ideal.
- Keep parts taller than 2 mm at least 5 mm away, and leave at least 1 mm between the module and a plastic case.
- Keep it at least 5 mm from the body.
- Place plenty of ground vias around the module, and keep the VDD ripple below 30 mVpp.

## Typical Applications

- IoT devices
- Wearables
- Asset tracking
- Drones and robotics


## What you need to get started

1. 1 x [RYS8830_EVB](https://www.amazon.com/REYAX-RYS8830_EVB-Glonass-Antenna-Interface/dp/B09BMZJMD9)
2. 1 x Micro USB Cable
3. 1 x Any Arduino compatible board (I used an ESP32 Zero)
4. 1 x Bidirectional level shifter that works down to 1.8 V (for example a TXS0102 or TXB0104 breakout)
5. 1 x Bread board
6. Couple of wires
7. GNSS software: Reyax's **GNSS_Monitor2_ForCustomer** (you get it from Reyax sales), or any serial terminal

### What's on the RYS8830_EVB

The evaluation board is a 78 × 40 mm PCB (the ideal ground plane size from the layout tips above). The [EVB datasheet](https://reyax.com/upload/products_download/download_file/RYS8830_EVB.pdf) shows what's on it:

| Part | What it does |
|------|--------------|
| CP2102N | USB-to-UART bridge. Its I/O runs at 1.8 V, so it talks to the module directly |
| AMS1117-3.3 | 5 V (USB) to 3.3 V |
| S-1206B18 | 3.3 V to 1.8 V for the module's VDD |
| LTC3549 | Buck converter that makes the 0.92 V core supply |
| 3-pin jumpers | Route the module's TXD and RXD to the USB chip or to the header, and set UART or I2C (SYSTEM0) |

So the EVB is a complete reference design: the same rails you would build into your own product.

### Getting Data from RYS8830_EVB to PC

1. Install the GNSS software.
2. Connect the RYS8830_EVB to the PC with the USB cable.
3. Open **GNSS_Monitor2_ForCustomer** and choose **Target → CXD5605**.
4. Open **Setup → Serial Port**.
5. Set the COM port number and the baud rate (default is 115200 bps).
6. If the connection works, the firmware version message is shown.
7. Click **IDLE**. The terminal window shows `[GSTP] Done`.
8. Click **Satellite Selection**, pick the satellite systems and click **Send**. The terminal shows `[GNS] Done`.
9. Click **Hot start**. The terminal shows `[GSR] Done`, and the module starts sending NMEA sentences.
10. Click **IDLE** again to stop tracking.

<!-- TODO: add screenshots of the GNSS Monitor serial port setup, the satellite view and the NMEA log -->

> **No GNSS Monitor? Any serial terminal works.** Open the EVB's COM port at 115200 baud, 8N1, in PuTTY, CoolTerm or the Arduino Serial Monitor, and set the line ending to **CR + LF**. Then type the commands from the next section yourself.
{: .prompt-tip }

Take the board outside or next to a window. The first fix (a cold start) takes about 35 seconds under a clear sky, and much longer indoors.

## RYS8830 commands

The module is controlled with short text commands. Each one starts with `@`, must end with **CR + LF** (`\r\n`), and the module answers with the command name in square brackets:

```text
@GSTP        ->  [GSTP] Done
@GNS 47      ->  [GNS] Done
@GSR         ->  [GSR] Done
```

When something goes wrong the reply carries a negative error code instead, such as `-22` (`-EINVAL`, argument out of range) or `-16` (`-EBUSY`, the command is not allowed in the current state).

### The commands you will actually use

| Command | Example | What it does |
|---------|---------|--------------|
| `@GSTP` | `@GSTP` | Stop positioning and go to **Idle** |
| `@GNS` | `@GNS 47` | Choose the satellite systems (Idle only, see below) |
| `@GSR` | `@GSR` | Hot start, fastest first fix (falls back to warm or cold start when it has to) |
| `@GSP` | `@GSP` | Hot start that favours accuracy, about 1 s slower than `@GSR` |
| `@GCD` | `@GCD` | Cold start, forgets everything it knew |
| `@BSSL` | `@BSSL 0x21` | Choose which NMEA sentences are sent |
| `@GSOP` | `@GSOP 2 1000 0` | Operation mode: `1` normal, `2` low power, then the update period and sleep time in ms |
| `@GPPS` | `@GPPS 1` | Turn on the 1PPS output (pin 17) |
| `@GTIM` | `@GTIM 2026 12 19 06 30 00` | Give it the UTC time, which helps a hot start |
| `@GPOS` | `@GPOS 12974187 77594648 9150` | Give it a rough position: latitude × 10⁶, longitude × 10⁶, altitude × 10 (m) |
| `@BUP` | `@BUP` | Save position, ephemeris and almanac to flash, for a hot start after power off (Idle only) |
| `@CSBR` | `@CSBR 9600` | Change the UART baud rate (4800 to 460800) |
| `@SLP` | `@SLP 1` | Sleep 0, 1 or 2 (deeper sleep uses less power, but needs a reboot to wake) |
| `@WUP` | `@WUP` | Wake up from sleep (send it again until it answers) |
| `@VER` | `@VER` | Read the firmware version |
| `@GUSE` | `@GUSE 0x08000` | Positioning algorithm: fitness (default), swimming, driving, airborne and more |

### Choosing satellite systems with `@GNS`

The argument is a bit mask. Add up the systems you want:

| Bit | Value | System |
|-----|-------|--------|
| 0 | 1 | GPS |
| 1 | 2 | GLONASS |
| 2 | 4 | SBAS |
| 3 | 8 | QZSS L1-CA |
| 5 | 32 | QZSS L1-S |
| 6 | 64 | BeiDou (needs special firmware) |
| 7 | 128 | Galileo |

So `@GNS 47` = 1 + 2 + 4 + 8 + 32 = GPS + GLONASS + SBAS + QZSS, which is the example Reyax uses. The default is `0x01`, **GPS only**. You can pick at most two of GLONASS, BeiDou and Galileo, and never GLONASS and BeiDou together.

### Choosing NMEA sentences with `@BSSL`

This is a bit mask too:

| Bit | Value | Sentence |
|-----|-------|----------|
| 0 | 0x01 | GGA |
| 1 | 0x02 | GLL |
| 2 | 0x04 | GSA |
| 3 | 0x08 | GSV |
| 4 | 0x10 | GNS |
| 5 | 0x20 | RMC |
| 6 | 0x40 | VTG |
| 7 | 0x80 | ZDA |

The default is `0xEF`, which is everything except GNS. If you only need time, date, position, speed and altitude, `@BSSL 0x21` (GGA + RMC) cuts the UART traffic a lot.

### Module states

```mermaid
stateDiagram-v2
    [*] --> Idle: power on
    Idle --> Exec: @GSR / @GSP / @GCD
    Exec --> Idle: @GSTP
    Idle --> Sleep: @SLP 0 / 1 / 2
    Sleep --> Idle: @WUP
```

Most settings (`@GNS`, `@BUP`, `@CSBR`...) can only be changed in **Idle**. That's why every start-up sequence begins with `@GSTP`.

## NMEA-0183 GNSS Message structure

Once positioning is running, the module sends plain text lines called **NMEA sentences**, once per second. The RYS8830 follows **NMEA 0183 version 4.10**. Every sentence looks like this:

```text
$GNGGA,063015.00,1258.4512,N,07735.6789,E,1,09,0.9,915.2,M,-86.4,M,,*51
│ │ │  └──────────────── data fields, separated by commas ───────────┘ │
│ │ └─ sentence ID: GGA                                                └─ checksum
│ └─── talker ID: GN = more than one satellite system
└───── every sentence starts with $
```

- **`$`**: start of the sentence.
- **Talker ID** (2 letters): which system the data came from. `GP` = GPS, `GL` = GLONASS, `GA` = Galileo, `BD` = BeiDou, `GQ` = QZSS, `GN` = a combination.
- **Sentence ID** (3 letters): what kind of data it holds.
- **Fields**: separated by commas. An empty field (`,,`) means "no data".
- **`*hh`**: the checksum, the XOR of every character between `$` and `*`, written as two hex digits.
- **CR + LF** ends the line.

> The sentences in this post are made-up examples to show the format. Your module will print your own time and position.
{: .prompt-info }

### The sentences the RYS8830 sends

| Sentence | Name | Gives you |
|----------|------|-----------|
| **GGA** | Fix data | Time, position, fix quality, satellites used, HDOP, **altitude** |
| GLL | Geographic position | Position and time |
| GSA | DOP and active satellites | Which satellites are used, 2D/3D fix, PDOP/HDOP/VDOP |
| GSV | Satellites in view | Every visible satellite: elevation, azimuth, signal strength |
| GNS | GNSS fix data | Like GGA, with a mode letter per system |
| **RMC** | Recommended minimum | Time, **date**, position, **speed**, course, valid flag |
| VTG | Course and speed | Speed in knots **and km/h** |
| ZDA | Time and date | UTC time and the full date with a 4-digit year |

### GGA: time, position and altitude

```text
$GNGGA,063015.00,1258.4512,N,07735.6789,E,1,09,0.9,915.2,M,-86.4,M,,*51
```

| Field | Value | Meaning |
|-------|-------|---------|
| UTC time | `063015.00` | 06:30:15.00 UTC |
| Latitude | `1258.4512,N` | 12° 58.4512′ North |
| Longitude | `07735.6789,E` | 77° 35.6789′ East |
| Fix quality | `1` | 0 = no fix, 1 = fix, 2 = differential (SBAS), 6 = dead reckoning |
| Satellites | `09` | 9 satellites used |
| HDOP | `0.9` | Horizontal dilution of precision, lower is better |
| Altitude | `915.2,M` | 915.2 m above mean sea level |
| Geoid separation | `-86.4,M` | Difference between the ellipsoid and sea level |

Position is in **degrees and minutes**, not decimal degrees. To convert:

$$
\text{decimal degrees} = \text{dd} + \frac{\text{mm.mmmm}}{60}
$$

So `1258.4512` → 12 + 58.4512 / 60 = **12.974187°**, and `07735.6789` → 77 + 35.6789 / 60 = **77.594648°**. South and West are negative.

Before the first fix, the fields are empty and the fix quality is 0:

```text
$GNGGA,063015.00,,,,,0,00,,,M,,M,,*57
```

### RMC: date, speed and a "data valid" flag

```text
$GNRMC,063015.00,A,1258.4512,N,07735.6789,E,0.12,85.30,191226,,,A,V*03
```

| Field | Value | Meaning |
|-------|-------|---------|
| UTC time | `063015.00` | 06:30:15 UTC |
| Status | `A` | **A = valid**, V = not valid. Check this before you trust anything else |
| Latitude / Longitude | `1258.4512,N` / `07735.6789,E` | Same as GGA |
| Speed | `0.12` | Speed over ground in **knots** (× 1.852 = km/h) |
| Course | `85.30` | Direction of travel in degrees from true north |
| Date | `191226` | 19 December 2026 (ddmmyy) |
| Mode | `A` | A = autonomous, D = differential, N = not valid |

### VTG and ZDA: speed in km/h, and the full date

```text
$GNVTG,85.30,T,,M,0.12,N,0.22,K,A*1E
$GNZDA,063015.00,19,12,2026,,*74
```

VTG gives the speed as `0.12,N` (knots) and `0.22,K` (km/h), so you don't have to convert. ZDA gives the time and the date with a 4-digit year.

> All times are **UTC**. For India Standard Time add 5 h 30 min: 06:30:15 UTC is 12:00:15 IST.
{: .prompt-tip }

## Getting Data from RYS8830_EVB to ESP32

The EVB's UART pins run at **1.8 V**. The ESP32 runs at **3.3 V**, which is too much for the module's inputs. It also only reads a pin as high above about 2.5 V, so it may not see the module's 1.8 V output either. So you need a **bidirectional level shifter** between them, one that works down to 1.8 V on its low side.

1. On the EVB, take the **TXD** and **RXD** jumpers off, so the on-board USB chip lets go of the lines. Keep the UART/I2C jumper on **UART**.
2. Power the EVB from its USB port (a phone charger or your PC). It makes its own 1.8 V and 0.92 V.
3. Wire it as in the table and diagram below. Check the pin names against the EVB silkscreen and the schematic in the [EVB datasheet](https://reyax.com/upload/products_download/download_file/RYS8830_EVB.pdf).

| RYS8830_EVB | Level shifter (LV side, 1.8 V) | Level shifter (HV side, 3.3 V) | ESP32 Zero |
|-------------|------------------|------------------|------------|
| GNSS 1.8 V | LV / VCCA | – | – |
| – | – | HV / VCCB | 3V3 |
| GND | GND | GND | GND |
| TXD (module side of the jumper) | A1 | B1 | GPIO 5 (RX) |
| RXD (module side of the jumper) | A2 | B2 | GPIO 6 (TX) |

```mermaid
flowchart LR
    subgraph EVB["RYS8830_EVB (1.8 V)"]
        TX["TXD"]
        RX["RXD"]
        V18["1.8 V"]
        G1["GND"]
    end
    subgraph LS["Level shifter"]
        A1["A1"] <--> B1["B1"]
        A2["A2"] <--> B2["B2"]
    end
    subgraph ESP["ESP32 Zero (3.3 V)"]
        R5["GPIO 5 (RX)"]
        T6["GPIO 6 (TX)"]
        G2["GND"]
    end
    TX --> A1
    B1 --> R5
    T6 --> B2
    A2 --> RX
    V18 -. LV reference .- LS
    G1 --- G2
```

TX always goes to RX: the module's **TXD** goes to the ESP32's **RX** pin, and the ESP32's **TX** goes to the module's **RXD**. The ESP32 can use almost any GPIO for UART, so you can change GPIO 5 and 6 in the code.

> The 1.8 V for the level shifter's low side must come from the EVB's own 1.8 V rail, not from a separate regulator, so that both sides agree on what "high" means.
{: .prompt-warning }

> Simple MOSFET level shifters (the BSS138 kind) are made for 3.3 V ↔ 5 V. At 1.8 V the MOSFET barely turns on and the signal can be unreliable. A TXS0102, TXB0104 or SN74LVC1T45 is made for 1.8 V.
{: .prompt-info }

## Arduino code and explanation

There are two sketches:

- **rys8830_passthrough.ino** is a USB-to-serial bridge. Whatever you type in the Arduino Serial Monitor goes to the module, and everything it says comes back. Use it to try the commands by hand.
- **rys8830_tinygps.ino** sets the module up and decodes the NMEA sentences into time, date, position, speed and altitude.

### Arduino Lib

The second sketch uses **TinyGPSPlus** by Mikal Hart. In the Arduino IDE open **Tools → Manage Libraries**, search for `TinyGPSPlus` and install it. It reads the GGA and RMC sentences, including the `GN` ones the RYS8830 sends when you use more than one satellite system.

For the ESP32 Zero, choose your board in **Tools → Board** (for example *ESP32S3 Dev Module* for an ESP32-S3-Zero). Turn on **USB CDC On Boot** so that `Serial` prints over the USB port.

<div class="code-tabs" markdown="1">

```cpp
// RYS8830 passthrough: type @ commands in the Serial Monitor
// (115200 baud, line ending "Both NL & CR") and see the replies.

#define GNSS_RX_PIN 5   // ESP32 RX  <- module TXD (through the level shifter)
#define GNSS_TX_PIN 6   // ESP32 TX  -> module RXD (through the level shifter)

HardwareSerial GNSS(1);

void setup() {
  Serial.begin(115200);
  GNSS.begin(115200, SERIAL_8N1, GNSS_RX_PIN, GNSS_TX_PIN);
  delay(1000);
  Serial.println("RYS8830 passthrough ready. Try @VER, @GSTP, @GNS 47, @GSR");
}

void loop() {
  while (Serial.available()) GNSS.write(Serial.read());
  while (GNSS.available())   Serial.write(GNSS.read());
}
```
{: file="rys8830_passthrough.ino" }

```cpp
// RYS8830 + TinyGPSPlus: time, date, position, speed and altitude.

#include <TinyGPSPlus.h>

#define GNSS_RX_PIN 5   // ESP32 RX  <- module TXD (through the level shifter)
#define GNSS_TX_PIN 6   // ESP32 TX  -> module RXD (through the level shifter)
#define GNSS_BAUD   115200

// Local time offset from UTC in minutes (India: +5:30 = 330).
const int UTC_OFFSET_MIN = 330;

HardwareSerial GNSS(1);
TinyGPSPlus gps;

// Send one command and wait for "[XXXX] Done". Returns true if it came.
bool sendCommand(const char *cmd, uint32_t timeoutMs = 1000) {
  // The reply tag is the command name without '@' and arguments.
  String tag = "[";
  for (const char *p = cmd + 1; *p && *p != ' '; p++) tag += *p;
  tag += "]";

  while (GNSS.available()) GNSS.read();   // drop old data
  GNSS.print(cmd);
  GNSS.print("\r\n");                     // every command ends with CR+LF

  String line;
  uint32_t start = millis();
  while (millis() - start < timeoutMs) {
    if (!GNSS.available()) continue;
    char c = GNSS.read();
    if (c == '\n') {
      line.trim();
      if (line.startsWith(tag)) {
        Serial.printf("%-16s -> %s\n", cmd, line.c_str());
        return line.indexOf("Done") >= 0;
      }
      line = "";
    } else {
      line += c;
    }
  }
  Serial.printf("%-16s -> no reply\n", cmd);
  return false;
}

void setupGnss() {
  sendCommand("@GSTP");          // stop positioning, go to Idle
  sendCommand("@GNS 47");        // GPS + GLONASS + SBAS + QZSS
  sendCommand("@BSSL 0x21");     // only GGA + RMC: all we need
  sendCommand("@GSR");           // hot start (falls back to cold start if needed)
}

void printTwoDigits(int v) {
  if (v < 10) Serial.print('0');
  Serial.print(v);
}

void printReport() {
  if (!gps.time.isValid() || !gps.date.isValid()) {
    Serial.printf("Waiting for satellites... (%lu chars, %lu sentences)\n",
                  (unsigned long)gps.charsProcessed(),
                  (unsigned long)gps.passedChecksum());
    return;
  }

  // UTC -> local time (date rollover is ignored to keep it short).
  int minutes = gps.time.hour() * 60 + gps.time.minute() + UTC_OFFSET_MIN;
  minutes = (minutes % 1440 + 1440) % 1440;

  Serial.print("Date  : ");
  printTwoDigits(gps.date.day());   Serial.print('/');
  printTwoDigits(gps.date.month()); Serial.print('/');
  Serial.println(gps.date.year());

  Serial.print("Time  : ");
  printTwoDigits(gps.time.hour());   Serial.print(':');
  printTwoDigits(gps.time.minute()); Serial.print(':');
  printTwoDigits(gps.time.second());
  Serial.print(" UTC  (");
  printTwoDigits(minutes / 60); Serial.print(':');
  printTwoDigits(minutes % 60); Serial.print(':');
  printTwoDigits(gps.time.second());
  Serial.println(" local)");

  if (gps.location.isValid()) {
    Serial.printf("Lat   : %.6f\n", gps.location.lat());
    Serial.printf("Lon   : %.6f\n", gps.location.lng());
    Serial.printf("Speed : %.2f km/h\n", gps.speed.kmph());
    Serial.printf("Alt   : %.1f m\n", gps.altitude.meters());
    Serial.printf("Sats  : %lu   HDOP: %.1f\n",
                  (unsigned long)gps.satellites.value(), gps.hdop.hdop());
    Serial.printf("Map   : https://maps.google.com/?q=%.6f,%.6f\n",
                  gps.location.lat(), gps.location.lng());
  } else {
    Serial.println("Position: no fix yet");
  }
  Serial.println();
}

void setup() {
  Serial.begin(115200);
  GNSS.begin(GNSS_BAUD, SERIAL_8N1, GNSS_RX_PIN, GNSS_TX_PIN);
  delay(1000);                    // give the module time to boot
  Serial.println("\nRYS8830 + ESP32");
  setupGnss();
}

void loop() {
  while (GNSS.available()) gps.encode(GNSS.read());

  static uint32_t lastPrint = 0;
  if (millis() - lastPrint >= 1000) {
    lastPrint = millis();
    printReport();
  }
}
```
{: file="rys8830_tinygps.ino" }

</div>

### How the code works

1. **UART.** `HardwareSerial GNSS(1)` uses the ESP32's second UART on GPIO 5 (RX) and GPIO 6 (TX) at the module's default 115200 baud, 8N1.
2. **`sendCommand()`** sends a command with the CR + LF the module needs. Then it waits up to one second for the matching `[XXXX] Done` reply, and prints what came back, so you can see each step in the Serial Monitor.
3. **`setupGnss()`** runs Reyax's quick start sequence:
   - `@GSTP` puts the module in Idle, because most settings can only be changed there.
   - `@GNS 47` turns on GPS, GLONASS, SBAS and QZSS. More satellites means a faster, steadier fix.
   - `@BSSL 0x21` keeps only GGA and RMC. TinyGPSPlus reads just these two, so the others would only waste time on the UART.
   - `@GSR` starts positioning with a hot start. If the module has no saved data, it falls back to a warm or cold start by itself.
4. **`loop()`** feeds every received character to `gps.encode()`. TinyGPSPlus checks each checksum and pulls the fields out of the sentences.
5. **`printReport()`** prints the data once a second. It takes the time and **date** from RMC, the position from both sentences, the **speed** from RMC (converted to km/h), and the **altitude**, satellite count and HDOP from GGA. Before the first fix it prints how many characters and sentences it has received, which also tells you whether the wiring works.

> If you only see `Waiting for satellites... (0 chars...)`, nothing is arriving on GPIO 5: check the TX → RX crossing, the level shifter and the jumpers on the EVB. If the character count goes up but there is no fix, take the board outside and give it a minute.
{: .prompt-tip }

### Results

With the passthrough sketch, typing the start-up commands gives replies like these (example values):

```text
@GSTP
[GSTP] Done
@GNS 47
[GNS] Done
@GSR
[GSR] Done
$GNGGA,063015.00,1258.4512,N,07735.6789,E,1,09,0.9,915.2,M,-86.4,M,,*51
$GNRMC,063015.00,A,1258.4512,N,07735.6789,E,0.12,85.30,191226,,,A,V*03
```

And the TinyGPSPlus sketch prints this, once a second (example values):

```text
Date  : 19/12/2026
Time  : 06:30:15 UTC  (12:00:15 local)
Lat   : 12.974187
Lon   : 77.594648
Speed : 0.22 km/h
Alt   : 915.2 m
Sats  : 9   HDOP: 0.9
Map   : https://maps.google.com/?q=12.974187,77.594648
```

<!-- TODO: add a screenshot of the Serial Monitor with your real output -->

## Conclusion

The RYS8830 is tiny, uses very little power and has its antenna built in. Once you remember two things, it's easy to use:

1. **It's a 1.8 V part.** Give it 1.8 V (plus 0.92 V for the lowest current) and put a level shifter between it and a 3.3 V microcontroller.
2. **It doesn't start on its own.** Send `@GSTP`, `@GNS ...` and `@GSR` and it starts sending standard NMEA sentences that any GPS library can read.

That's exactly how it's used in my [BEEWATCH MK2]({% post_url 2026-12-17-BEEWATCH-MK2-Part-2 %}) watch.

## References

- [RYS8830 product page and downloads](https://reyax.com/product/GPS-GNSS/RYS8830)
- [RYS8830 datasheet](https://reyax.com/upload/products_download/download_file/RYS8830_DS.pdf)
- [RYS8830_EVB datasheet](https://reyax.com/upload/products_download/download_file/RYS8830_EVB.pdf)
- [RYS8830 / RYS8833 Software Guide](https://reyax.com/upload/products_download/download_file/RYS8830_RYS8833_Software_Guide.pdf): every command and NMEA sentence
- [TinyGPSPlus library](https://github.com/mikalhart/TinyGPSPlus)
