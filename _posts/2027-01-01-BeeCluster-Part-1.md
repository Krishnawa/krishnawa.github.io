---
title: "BeeCluster, Part 1: A Smart Meter for My Xpulse 200 4V (Concept)"
date: 2027-01-01 14:30:00 +0530
categories: [Homelab, Motorcycle]
tags: [xpulse, motorcycle, instrument-cluster, raspberry-pi, cm4, stm32, transflective, pinout, simulator, concept, diy]
comments: true
toc: true
media_subpath: /assets/img/BeeCluster/
description: The plan for a home-made instrument cluster for the Hero Xpulse 200 4V, with maps, radar and a trail camera. With the parts I chose and the meter plug pinout so far.
image:
  path: cover.webp
  alt: Drawing of the BeeCluster concept, a 5 inch screen on a handlebar showing speed, gear, RPM, tyre pressure and fuel
---

I want to replace the stock meter on my Hero Xpulse 200 4V with one I design myself: a bigger colour screen with a map, a rear radar, a lean angle display and a camera for my off-road trails. I call it **BeeCluster**.

> **This is a concept.** I have not built any hardware, and I have not measured a single wire yet. The screens are a simulation with fake ride data. Parts and pins can still change.
{: .prompt-warning }

The bike already has a new [front]({% post_url 2026-12-29-Dakar-Xpulse-Part-1-Headlight %}) on the way and a new [tail light]({% post_url 2026-12-29-Dakar-Xpulse-Part-2-Tail-Light %}). The meter in the middle is the next thing to go.

## Try it

This is how the screen could look, at its planned size of 800×480 pixels. It runs in your browser.

{% include beecluster-sim.html %}

Some things to try:

- Use **◀** and **▶** to go through the seven screens.
- Press **Emergency brake** and watch the tail light.
- Press **Record the trail**, let it run, then press **End the ride**.
- Press **Day theme** for the version meant for sunlight.

## What I want from it

First, it has to do everything the stock meter does: speed, RPM, gear, fuel, trips, clock, ABS mode and all the warning lamps. Then the fun part starts:

| Feature | What it needs |
| --- | --- |
| Map and phone mirroring | The phone, over Wi-Fi and Bluetooth |
| Lean angle | A motion sensor (IMU) |
| Brake light that flashes in an emergency stop | The IMU, wheel speed and a link to my [Xtail board](https://github.com/Krishnawa/Xtail) |
| Blind spot warning | A rear radar |
| Trail video with speed, position and a mini map in the picture | A front camera, GPS and extra storage |
| Tyre pressure | Sensors on the wheels |
| Music control | The phone, and buttons on the handlebar |
| A log of every ride | GPS, and an app to look back at it |

![Four simulated screens: map, rear radar, lean angle and front camera](four-screens.webp){: width="1640" height="1000" }
_Map, rear radar, lean angle and front camera. The ride, the route and the position are made up_

Two things on my wish list won’t happen on this bike. **Adaptive cruise control** has nothing to control, because the Xpulse has no cruise control. **Cornering ABS** isn’t possible either. The cluster can show the lean angle, but it can’t change how the ABS brakes.

## A screen for the Indian sun

This was my first worry. A normal screen has to shine brighter than the sun, and on a bike at noon it usually loses.

A **transflective** screen works the other way. It reflects the sunlight back through the picture, so more sun makes it easier to read. At night it uses a backlight like any other screen.

I couldn’t find one in an Indian shop. The one I picked is from VIEWE, a Chinese maker:

| | [VIEWE UEED050WV-RB40-L001](https://viewedisplay.com/product/5-inch-800x480-transflective-tft-sunlight-readable-and-super-low-power-tft-lcd-module/) |
| --- | --- |
| Size | 5 inch, 800×480 |
| Outline | 120.7 × 75.8 × 2.73 mm |
| Working temperature | -30 to 85 °C |
| Interface | 24-bit RGB, 40 pins |
| Price | $30.59 before shipping and duty, seen on 31 December 2026 |

The colours may look duller than on a phone, so I’ll need a bright day theme. I also have to measure the space I have before I order anything.

## Two brains

One chip can’t do this job well. Linux is good at maps and video, but it takes several seconds to start. I don’t want to wait for that to see my neutral light. So there will be two:

- **Raspberry Pi CM4:** the clever one. It draws the screens and looks after the map, the camera and the phone.
- **A small STM32:** the quick one. It reads the bike’s wires, the buttons, the IMU and the radar. It should be ready almost at once, and keep working if Linux restarts.

Press a button above the diagram to light up a path. Click a box to see what it does.

{% include block-diagram.html name="beecluster" %}

One rule is fixed: the bike’s own brake and indicator wires stay connected directly to the tail light. If BeeCluster crashes, those lights must still work.

### How I ended up with the CM4

I first chose a Rockchip RK3568 module, the Radxa CM3J. It was cheaper and rated for heat. Then I went to buy it, and it was sold out.

The CM4 costs more, ₹13,904 for the 4 GB version with Wi-Fi in the shop I found. But it has much better documentation, and [LIVI](https://livi.f-io.dev/), an open-source app for Android Auto and CarPlay, lists it as supported. The software is the hardest part of this project, so that matters more to me than the price.

### Still open: how to connect the screen

The screen wants 24-bit RGB. The CM4 can give that directly, but it uses all 28 of its GPIO pins. I have two ways out:

| | HDMI to RGB chip | RGB directly, 18-bit |
| --- | --- | --- |
| How | The CM4 sends HDMI, and a TI [TFP401A-Q1](https://www.ti.com/product/TFP401A-Q1) turns it into RGB | The CM4 drives the screen itself, with fewer colours |
| Free GPIO pins on the CM4 | All 28 | 6 |
| Cost | One more chip, and a harder board | Nothing extra |

If the STM32 takes all the sensors, six pins may be enough. I’ll decide after testing on a development board.

## The meter plug pinout

This is the part I searched for the most, and I found no published pinout for the 200 4V. So here is what I have so far.

> **Don’t connect anything from this table.** It comes from photos and from a wiring diagram for an older Xpulse. Nothing has been measured. Green is ground and black is 12 V here, the opposite of what many people expect.
{: .prompt-danger }

The plug on the bike’s side is a 16-pin TE Connectivity **5-1419168-8**, with two rows of eight.

![The meter plug with the pin numbers of the front row, 16 on the left to 9 on the right](plug-wires.webp){: width="930" height="1500" }
_My plug, with the wires hanging down and the TE number facing me_

**How to count:** hold it as in the photo. The front row runs from **16 on the left to 9 on the right**. Then turn the plug round so that the latch faces you. The other row is now in front and runs from **1 on the left to 8 on the right**.

### Front row, pins 9 to 16

I compared my wires with a Hero wiring diagram for an older carburettor Xpulse. Seven of the eight match in colour and position.

| Pin | My wire | Function in the older diagram | Match |
| :-: | --- | --- | --- |
| 9 | Black | 12 V with the key on | Yes |
| 10 | Yellow/white | Fuel level | Yes |
| 11 | Grey | Flasher | Yes |
| 12 | Orange | Left indicator | Yes |
| 13 | Blue | High beam | Yes |
| 14 | Light blue | Right indicator | Yes |
| 15 | White/blue | ABS lamp, but pink/yellow there | **No** |
| 16 | Green | Ground | Yes |

### Back row, pins 1 to 8

This row is **not confirmed**. My photos show the wires, but not which hole each one goes into. I matched them by colour, using the older diagram and a small photo of another 200 4V that I found online.

| Pin | Function in the older diagram | Likely wire on my bike |
| :-: | --- | --- |
| 1 | Not used | None |
| 2 | Clutch switch | Green, the second one |
| 3 | Battery, always on | Red |
| 4 | Speed | **Open** |
| 5 | RPM | **Open** |
| 6 | Side stand | Pink or violet |
| 7 | Neutral | Light green with a dark red stripe |
| 8 | Not used. Maybe the engine warning lamp on the 4V | Light green/white |

Two wires are left for pins 4 and 5: a second white/blue and a second black. They are probably speed and RPM, but I don’t know which is which. My bike could also send both over a data link instead.

![Drawing of the plug from the open end, with the function of each pin and the open ones marked](plug-pins.webp){: width="1400" height="617" }
_The same plug from the open end, without the wires in the way_

### The meter may also be the flasher

The older diagram has no separate flasher relay. The grey wire goes from the meter straight to the indicator switch. So the meter itself probably makes the indicators blink.

If my bike works the same way, the indicators will stop when I remove the stock meter, and BeeCluster has to do that job too. The test is easy. Park the bike, switch the key off and unplug the meter. Then switch the key on and try the indicators.

### ABS needs care

On the 200 4V you choose the ABS mode with the buttons on the meter. So the meter doesn’t only listen, it also **sends** something to the bike. I have to understand that before the stock meter comes off.

## The phone app

I also have a first version of an Android app. It is meant to control the cluster, set its clock and download each ride, with the route, the height and the speed at every point.

![Three screens of the phone app: cluster control, the list of rides and one ride with video and map](phone-app.webp){: width="1400" height="940" }
_Cluster control, the list of rides, and one ride. The roads are real places in Karnataka, but the rides are made up. Map data © OpenStreetMap contributors_

So far it has only run on a simulated Android phone and in a browser, against a pretend cluster.

## Where it stands

- **Done in simulation:** the seven screens and the phone app.
- **Started:** the real screen software, in Qt Quick. Only the main ride screen exists, and it has only run on a PC.
- **Half done:** the pinout.
- **Not started:** the schematic, the PCB and the case.

I’m doing the research, the design and the code with Claude, an AI assistant. I make the decisions, and I’m the one who has to find pin 4.

## Next steps

1. Write down the colour of every wire in the plug, then measure each pin.
2. Do the indicator test.
3. Measure the space for the screen.
4. Get a CM4 running on a development board, with a phone map on the screen.
5. Buy one screen and look at it in the midday sun.
6. Only then, draw the schematic.

Do you have the wiring diagram for the **Xpulse 200 4V**, or have you measured this plug? Tell me in the comments. Pins 4, 5, 8 and 15 are the ones I need most.
