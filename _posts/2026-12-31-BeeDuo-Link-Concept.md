---
title: "BeeDuo-Link: One Pocket Tool for UART, RS485, RS232 and CAN (Concept)"
date: 2026-12-31 12:15:00 +0530
categories: [Homelab, Project]
tags: [esp32-s3, uart, rs485, rs232, can-bus, can-fd, j1939, modbus, usb-c, simulator, concept, open-source, diy]
comments: true
toc: true
media_subpath: /assets/img/BeeDuo-Link/
description: My concept for a small, battery-powered adapter with two ports, its own screen and a free app. The device on this page works, so turn the knob and try it.
image:
  path: cover.webp
  alt: Drawing of the BeeDuo-Link concept, a dark pocket device with a green five-terminal connector, a small display and a knob, beside its parts in 3D
---

BeeDuo-Link is my concept for a small, battery-powered adapter with two ports, its own screen, and a free app. The device below works. Turn the knob and try it.

> **This is a concept.** The simulator and the desktop app work today. The circuit board has not been built yet.
{: .prompt-warning }

{% include beeduo-link.html part="device" %}

The traffic on the screen is sample data. Turn your sound on to hear the buzzer.

## Ten adapters, all dead

At work we use a lot of USB to RS485 adapters. We once bought about ten in one batch, from a well-known brand. After a few uses they stopped working, every one of them.

I don't know exactly why they failed. But I was tired of replacing them, so I asked a different question: why not design our own, with stronger protection?

Then the idea grew. Our company uses many different modules, and they don't all speak the same way. Some need RS485. Others need UART at different voltages, RS232 or CAN. Each one normally needs its own adapter.

So this became the main goal: **one compact device that carries all of those interfaces.** One thing to pack and one screen to learn, simple enough that anyone in the office can use it without a manual. When a single small box can do all of that, it feels a bit like magic.

## Two ports, and each one can be anything

BeeDuo-Link sits between your equipment and your computer. Each port can be UART, RS485, RS232, CAN or CAN FD. Most jobs need only one port, so the other can be turned off. When both are on, any mix works, even CAN on both.

{% include beeduo-link.html part="system" %}

### One connector with five terminals

Every one of these connections needs two signal wires and ground. So two ports fit on five terminals, with a shared ground in the middle.

| Mode | A1 | A2 | GND | B1 | B2 |
| --- | :-: | :-: | :-: | :-: | :-: |
| UART | TX | RX | GND | TX | RX |
| RS485 | A+ | B- | GND | A+ | B- |
| RS232 | TX | RX | GND | TX | RX |
| CAN, CAN FD | H | L | GND | H | L |

The display sits right beside the connector and names each terminal for the mode you picked. You never have to remember which wire goes where.

## One knob runs everything

My first version had three buttons. A knob is quicker: turn it to move, press it to select. Nothing has to be held down, and every list ends with Back.

On the home screen, dots move up when data is sent and down when it is received. The packet screen shows the contents as hex or text. A small buzzer clicks as you turn, warns you before risky changes, and can be switched off.

{% include beeduo-link.html part="screens" %}

## How the hardware fits together

The ESP32-S3 is the main chip. It has Wi-Fi, Bluetooth LE and USB in one small module, and over USB it can appear as two separate serial ports. Around it, each port has one circuit for each kind of connection.

**Pick a mode for each port** to light up the path its data takes. The device at the top of the page changes with it. If it does not fit your screen, slide the diagram sideways.

{% include beeduo-link.html part="diagram" %}

### What each part does

| Part | Job |
| --- | --- |
| ESP32-S3-MINI-1 | Runs the display, knob, USB and wireless, and moves the data |
| MCP2518FD and TCAN3413, one pair per port | CAN and CAN FD. The first chip handles the messages, the second drives the wires |
| THVD2410, one per port | RS485, up to 500 kbps |
| SP3232E, shared by both ports | RS232 |
| TXU0202, one per port | Shifts UART signals to 1.2, 1.8, 2.5, 3.3 or 5 V |
| TPS60150 and TLV9062 | Make the UART voltage. The first makes 5 V, even from the battery. The second turns it into the voltage you chose for each port |
| ADS1015 | Measures the terminals before anything connects |
| Solid-state relays, five per port | Connect UART, RS232 and the 120 Ω terminator only when they are needed |
| MCP73832 and ME6217 | Charge the battery and make the 3.3 V supply |

I also looked for one chip that does it all. I found none that covers UART, RS232, RS485 and CAN together. Chips that combine RS232 and RS485 save little space, cost more, and survive much less voltage.

## It measures before it connects

Four kinds of circuit share the same two terminals, and you may not know what voltage is on the other side. That worried me the most. A 24 V wire or an RS232 signal could damage a UART input.

1. **Start disconnected.** All relays are open. Only the RS485 and CAN chips touch the wires, switched off. They are rated to survive ±70 V and ±58 V.
2. **Measure.** The device reads the voltage on all four signal terminals.
3. **Decide.** If the voltage suits the mode, the relays close. If not, the port stays off and a warning appears.
4. **Keep watching.** If the voltage rises later, the relays open again.

**Try it on the device at the top:** press "Port A setup" and change the mode to UART. Then choose "3.3 V board" or "24 V supply" in the "Connect to port A" list.

It protects the other board too. A UART port starts at 1.8 V, and the device will refuse to put 5 V into a 1.8 V board.

### The limits

This comes from datasheets and has not been tested on real parts. RS232 is the weakest point, because its chip is rated for only ±15 V. The shared ground is not isolated, so a wrong ground connection can still cause damage.

> Never connect mains or anything above 50 V.
{: .prompt-danger }

![Schematic of port A](schematic-port-a.webp){: width="2400" height="1791" }
_First draft of port A. The green A1 and A2 lines on the right show how everything shares two terminals. Tap to enlarge_

![Schematic of the controller and power](schematic-controller-power.webp){: width="2400" height="1888" }
_The controller, power, display, knob and buzzer. Tap to enlarge_

## Take it apart

The target is about 50 × 40 × 18 mm with the case and battery. This is an example board with guessed sizes, and the real one will replace it once it is designed. Drag to turn it around.

{% include beeduo-link.html part="exploded" %}

The battery is small on purpose. About 250 mAh should give 1 to 2 hours on Wi-Fi, which is an estimate. For longer work it runs from USB-C.

## How the software fits together

Vector's CAN programs work only with Vector's own hardware, so BeeDuo-Link needed its own app. It is written in Python. The highlighted layer in the middle is the most important part: it decides whether sending is allowed, and everything passes through it.

{% include beeduo-link.html part="software" %}

### One language on every link

The app and the device exchange the same packets over USB, Wi-Fi and Bluetooth:

{% include beeduo-link.html part="packet" %}

The small numbers are bytes. The number in each packet goes up by one, so the app notices when one is missing. The checksum catches damaged packets. The device also adds the time to each message, so a slow link does not change it.

Over USB, each port starts as a plain serial port, so PuTTY and Minicom will work too. The device switches to these packets only when the app says hello.

## From raw bytes to engine speed

CAN messages are only numbers. The useful part is knowing what they mean.

This is a real J1939 message type, used by trucks to report engine speed. Its ID is `0CF00400`. Move the slider and watch the two yellow bytes change. They hold the speed, smaller byte first, in steps of 0.125 rpm.

{% include beeduo-link.html part="decoder" %}

The app does this for every message it knows. For others, you can open a DBC file, which lists what each byte means.

## An analyzer you can use before the hardware exists

The BeeDuo-Link Analyzer runs on Windows and Linux. Choose "Simulated device", press Connect, and a pretend BeeDuo-Link starts sending. Port A has a truck engine with two faults. Port B has a motor and a car computer. You can read them, send them commands and practise, and nothing can break.

![The Trace tab with live CAN messages](app-trace.webp){: width="1600" height="1000" }
_**Trace:** every message with its meaning in plain words. Recordings open and save in Vector and PEAK formats. Tap any picture to enlarge it_

![The Dashboard tab with dials](app-dashboard.webp){: width="1600" height="1000" }
_**Dashboard:** dials and warning lights. Add, change or remove dials, up to 12_

![The Graphs tab with three live graphs](app-graphs.webp){: width="1600" height="1000" }
_**Graphs:** tick a value to see it live. Up to 8 at a time_

![The Logic tab with the bits of a message](app-logic.webp){: width="1600" height="1000" }
_**Logic:** the bits inside a message. The app works them out from the data, so this is not a measurement of the wires_

![The diagnostics tab with fault codes](app-diagnostics.webp){: width="1600" height="1000" }
_**OBD-II and UDS:** fault codes, the vehicle number and live values from a car computer_

![The Serial B tab](app-serial-b.webp){: width="1600" height="1000" }
_**Serial A and Serial B:** one tab per port, so both can work at the same time_

![The Scripts tab with a test and its results](app-scripts.webp){: width="1600" height="1000" }
_**Scripts:** small Python programs that test a device for you_

### Three kinds of simulation

- **The device on this page** shows how the screen, knob, buzzer and voltage check will behave.
- **The simulated BeeDuo-Link in the app** uses the same packets the real device will use, so the app can be tested now.
- **The Simulate tab** stands in for a missing truck engine, motor or car computer, answers messages automatically, and plays recordings back.

### A test in a few lines

Scripts read almost like English. This one checks an engine and prints PASS or FAIL for each line:

```python
rpm = read("Engine speed")
check("Engine is running", rpm > 600)
check("Coolant is not too hot", read("Coolant temperature") < 105)
```

### It listens first

A CAN command can move or stop a real machine. So every port starts in listen-only mode, and the app sends nothing until you tick "Allow sending" for that port.

## Local first, internet only if you want it

By default the device will use USB, Bluetooth or its own Wi-Fi network, and send nothing to the internet. That matters in offices with strict IT rules.

At home you will be able to join it to your Wi-Fi and reach it from anywhere through a VPN such as Tailscale, running on a home server. No cloud service is needed.

| Link | Best for |
| --- | --- |
| USB-C | Full recordings, busy CAN networks and charging |
| Wi-Fi | Recording without a cable. Uses the most battery |
| Bluetooth LE | Commands, settings and quieter traffic |

## What is real, and what comes next

**Done:**

- Plan the hardware and draw the first schematic
- Build the device simulator
- Build the Windows and Linux app, tested with a simulated device

**Next:**

1. Prototype on an ESP32-S3 development board
2. Test the voltage check with 5, 12 and 24 V
3. Measure two busy CAN FD ports and the battery life
4. Design the circuit board and case
5. Write the firmware
6. Test the app with the real device
7. Build the Android app

### What it might cost

I am paying for this myself, so the first version has to be cheap. This is my estimate for one device that I solder at home, using some parts I already have:

| Version | Rough cost |
| --- | --- |
| One port fitted | **about ₹4,800** |
| Both ports fitted | **about ₹6,000** |

Prices were checked on 22 December 2026, before delivery. The board and case are rough guesses until I have a quote.

### What it will not do

LIN, K-Line, J1850 and FlexRay need other chips. It will not replace the special adapters that truck makers' diagnostic programs expect. And the app's Logic view cannot show noise or a bad cable. For that you still need an oscilloscope.

### Everything is open source

You may use, change, share and sell it if you keep the notices. The software is under the MIT licence, and the hardware design is under CERN-OHL-P.

- [Code, schematic and app on GitHub](https://github.com/Krishnawa/BeeDuo-Link)
- [Guide to the app](https://github.com/Krishnawa/BeeDuo-Link/blob/main/docs/app-guide.md), written for beginners
- [Write your own scripts](https://github.com/Krishnawa/BeeDuo-Link/blob/main/docs/app-scripting.md), with no Python knowledge needed
- [The simulator on its own page](https://krishnawa.github.io/BeeDuo-Link/)

If you work with RS485 or CAN and something here looks wrong or missing, tell me now. It is much easier to change before the board exists.
