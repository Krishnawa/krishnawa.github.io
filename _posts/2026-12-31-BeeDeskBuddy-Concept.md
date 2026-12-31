---
title: "BeeDeskBuddy: An E-Ink Desk Companion (Concept)"
date: 2026-12-31 11:00:00 +0530
categories: [Homelab, Project]
tags: [esp32-s3, e-ink, desk-companion, rotary-encoder, ld2410, gesture-sensor, bluetooth, platformio, simulator, concept, diy]
comments: true
toc: true
media_subpath: /assets/img/BeeDeskBuddy/
description: A concept for a small e-ink bee that sits on the desk, controls the music, watches the PC and reminds me to drink water. With a simulator you can play with.
image:
  path: mockup-concept.webp
  alt: Computer drawing of the BeeDeskBuddy concept, a yellow case with an e-ink screen and a knob, showing four of its pages
---

I want a small companion on my desk: an e-ink screen with a cute face, and one good knob. It should control the music, show how the PC is doing, and tell me to drink water before I forget.

> **This is a concept.** I have not built it yet. The pictures are computer drawings, the board does not exist, and the code has only run in simulation. Parts and pins can still change.
{: .prompt-warning }

## Try it

This is the project's own display code, running in your browser. Turn the knob, touch the screen, wave at it, or switch the PC off.

{% include buddy-sim.html %}

The PC in the simulator is made up, so nothing here touches your computer. The songs, the weather and the load are samples.

Some things to try:

- Hold the knob to open the menu, then turn it and press to pick a page.
- Open the **System** page and move the **CPU** slider.
- Press **Sitting here** to leave the desk, then come back.
- Press **Skip 45 min**, then wave to be reminded later.
- Drag **Light** all the way down and wait 10 seconds.
- Press **PC is on** to switch the PC off and see the idle clock.

## What it would do

| Page | What it shows | What the knob does |
| --- | --- | --- |
| Buddy | A face with moods, the clock, the weather, work time and water | Volume |
| Media | Title, artist and seek bar | Volume, seek or change the track |
| System | CPU, RAM, GPU, temperatures, fan speed and a 5 minute graph | Volume. A press shows the next graph |
| Weather | Now and the next three days | Volume. A press refreshes it |
| Focus | Stopwatch, work time and glasses of water | Volume. A press starts or pauses the stopwatch |
| Computer | Lock, sleep, log out, restart, shut down, Bluetooth, Wi-Fi and devices | Choose and confirm |
| Settings | Theme, character, sound and reminders | Choose and change |

![Four pages of the concept: media, system, weather and focus](pages.webp){: width="1736" height="1032" }
_Media, system, weather and focus, with sample data_

Shutting down or logging out always asks first, and **Cancel** is the one already chosen.

![Four more pages: PC control, the shut down question, Bluetooth devices and settings](control.webp){: width="1736" height="1032" }
_PC control, the question before shutting down, Bluetooth devices and settings_

When the PC is locked, asleep or off, only a big clock and a sleepy face stay on the screen. There are three characters and four themes.

![The cat, the robot, the bee in the dark theme, and the water reminder](characters.webp){: width="1736" height="1032" }
_The cat, the robot, the dark theme and the water reminder_

## How it fits together

Press a button above the diagram to light up a path. Click a box to see what it does.

{% include block-diagram.html name="beedeskbuddy" %}

A small program on the PC, for Linux or Windows, collects everything and sends it over USB or Bluetooth. The ESP32-S3 draws the pages and sends back what I do with the knob. The weather comes through the PC too, so the buddy itself needs no Wi-Fi.

## Why e-ink

I looked at a round display with a knob built in first, but it was too expensive for this. A separate rotary encoder and a flat screen do the same job.

E-ink reads like paper, doesn't glow at me all evening, and keeps its picture without power. It has two costs:

- **It is slow.** This panel needs about 0.3 s for a small change, so there are no smooth animations. The graph redraws every 5 seconds.
- **It wears.** The seller recommends 180 seconds between updates. A live graph is far more often than that, so the buddy goes back to its face after 10 minutes, and only the part that changed is redrawn.

The panel I chose is the 3.7 inch [Good Display GDEY037T03-T02](https://buy-lcd.com/products/gdey037t03-t02), 416×240 with touch. It was out of stock when I checked on 30 December 2026, so I may need another one.

## Noticing me

Three optional sensors make it feel less like a gadget:

| Sensor | What it notices | What the buddy does |
| --- | --- | --- |
| LD2410C radar | Someone at the desk, even sitting still | Says welcome back. Naps and holds the reminders when I leave. Can lock the PC |
| PAJ7620U2 gesture sensor | A wave or a swipe, 5 to 15 cm away | Waves back, snoozes a reminder, changes the track |
| BH1750 light sensor | How bright the room is | Turns the screen dark at night. Can dim the monitor |

![The bee asleep with nobody there, welcoming me back, waving, and in a dark room](sensors.webp){: width="1736" height="1032" }
_Nobody there, welcome back, a wave, and a dark room_

The radar needs a place without metal in front of it. The gesture sensor needs a small window in the case.

## Where it stands

- **Done in simulation:** all the pages, the moods, the reminders, and the reactions to the three sensors.
- **Written, but never run on real parts:** the code for the screen, touch, knob, buzzer, sensors, USB and Bluetooth. It compiles for the ESP32-S3.
- **Written for the PC:** the Linux side controlled a test music player. The Windows side has not been tried on a real desktop.
- **Not started:** the schematic, the PCB and the case.

I did the design and the code with Claude, an AI assistant.

## Next steps

1. Put the ESP32-S3, the screen and the knob on a breadboard.
2. Try the sensors one at a time.
3. Draw the schematic and the PCB.
4. Design the case around the real parts.

Later I may add a microphone and a speaker so I can talk to it, a small battery so the clock survives a power cut, and an air quality sensor.

What would you want on yours? Tell me in the comments.
