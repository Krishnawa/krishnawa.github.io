---
title: "Dakar-Style Xpulse 200 4V, Part 2: The Tail Light"
date: 2026-12-29 18:31:00 +0530
categories: [Homelab, Motorcycle]
tags: [xpulse, dakar, motorcycle, tail-light, tail-tidy, attiny85, ws2812, neopixel, arduino, kicad, diy]
comments: true
toc: true
media_subpath: /assets/img/Dakar_Xpulse/tail/
description: A hand-cut PVC tail tidy for the Hero Xpulse 200 4V, and one strip of 35 LEDs that works as tail light, brake light and indicators. With the ATtiny85 board and the full code.
image:
  path: cover-finished.webp
  alt: The finished white tail tidy on the Xpulse with the LED light on
---

The back of my Hero Xpulse 200 4V gets a hand-cut PVC tail tidy and one strip of 35 LEDs that works as tail light, brake light and both indicators.

![The finished tail from behind, with the LED strip lit red](08-finished-from-behind.webp){: width="1107" height="1500" }

This is the second half of my Dakar-style build. The front is in [Part 1: the headlight]({% post_url 2026-12-29-Dakar-Xpulse-Part-1-Headlight %}).

> The tail tidy is painted and on the bike, and the LED strip is fitted and lit. I still have to test the lights before riding. You can [download the design files](#download-the-design-files).
{: .prompt-info }

## The tail tidy

I made it from a 6 inch PVC pipe, flattened into a sheet and cut by hand from my own template.

### Paper first

I started with a photo of a tail I liked and one real measurement: the two middle bolt holes are **105 mm** apart, centre to centre. Everything else was a guess from the photo. As in Part 1, Claude turned that into full-size drawings.

The template prints on A4 sheets that tape together. Each sheet has a 100 mm line on it. If that line doesn’t measure 100 mm, the printer has scaled the page and the template is wrong.

![The printed template taped onto cardboard, with the 100 mm check line and the 105 mm hole spacing](01-paper-template.webp){: width="1358" height="1400" }

I had two shapes to choose from: a slim tip, 116 mm wide, and a wide tip, 146 mm wide. I went with the wide one. It also lets more of the LEDs face straight back.

![The slim and wide tail shapes side by side](05-slim-or-wide.webp){: width="1406" height="1192" }

### Then cardboard

I cut it in cardboard and folded the sides down. That looked right, and the folds also make the tail stiffer.

![The cardboard tail tidy on the bike](02-cardboard-side.webp){: width="1400" height="1214" }

Then I found out why you test in cardboard. The holes didn’t line up. The template’s middle holes sat about 30 mm behind the holes on the bike.

![The template holes in red and the bike's holes in green, about 30 mm apart](03-holes-off.webp){: width="1225" height="600" }

I moved the middle bolts to line up with the chassis, and then the two side holes were off. Moving those **35 mm back** fixed the template. In cardboard, that mistake cost me nothing.

![Side view of the cardboard tail on the Xpulse](04-cardboard-profile.webp){: width="1400" height="892" }

### Then PVC

I didn’t buy a PVC sheet. I cut a 6 inch PVC pipe open, softened it over a wood fire and pushed it flat by hand. It took some muscle, but it gave me a sheet big enough for the whole tail.

> If you copy this, a heat gun is safer than a fire. Work outdoors, stay out of the smoke and never let the PVC burn, because burning PVC gives off toxic fumes. A ready-made sheet is the easy way.
{: .prompt-danger }

This is the process for the real part:

1. Trace the template and cut just outside the line with a fine-tooth hacksaw. **Never laser-cut PVC,** because it gives off toxic fumes.
2. File down to the line, then sand the edges with 120, 240 and 400 grit.
3. Drill a small pilot hole first, then the final size, so that the sheet doesn’t crack.
4. Warm only the bend line with a heat gun, fold it over a straight edge and hold it until it cools. Do this outdoors.
5. Use wide washers on all the bolts.
6. Finish with plastic primer, then thin coats of colour.

If you are adding a light, fit its mount before you paint. Glue holds better on bare PVC, and drilling later would damage the finish.

My own finish is simpler than step 6. Plastic primer wasn’t available, so I painted it glossy white without any.

![The painted white tail on the bike, seen from above](11-painted-tail.webp){: width="1400" height="1110" }

At the front, the tail follows the edge of the tray under the seat:

![The front edge of the white PVC tail around the tray under the seat](09-fitted-front-edge.webp){: width="1400" height="1224" }

## Wrapping 35 LEDs around the tail

The light is a WS2812 strip, where every LED can be controlled separately. Mine has 144 LEDs per metre, so 35 LEDs are about 243 mm long.

That is too long to sit in a straight line across the tip. So instead of using fewer LEDs, I decided to **bend the strip around the corners**. The ends face sideways, so the indicators can be seen from the side too.

![Drawing of the LED strip wrapped round the tip of the tail, from above and below](06-led-wrap.webp){: width="1406" height="1570" }

The strip sits inside a 17 x 8 mm flexible silicone profile, which spreads the light and protects the LEDs. My plan was to hold it with cable ties on a PVC lip under the tail.

### How I fitted it

The real mount is simpler than the drawing:

1. I cut a small strip of PVC and fixed it under the tail with **M-Seal**, an epoxy putty.
2. I stuck the silicone profile to that strip with **Fevi Kwik**, an instant glue.

![The lit LED strip under the edge of the tail, from the side](12-led-side.webp){: width="1400" height="1410" }

> Instant glue doesn’t hold well on silicone. If you copy this, add a few cable ties as a backup.
{: .prompt-tip }

## The board

The bike gives 12 V signals, and the chip works at 5 V. So I designed a small board for this, called Xtail. It is 78.5 x 38.5 mm.

![3D view of the Xtail board](07-board.webp){: width="1281" height="960" }

- **ATtiny85:** the small chip that runs the code.
- **Optocouplers:** they keep the bike’s 12 V away from the chip, one each for left, right and brake.
- **5 V regulator:** it powers the chip and the LEDs, up to 2 A.
- **Protection diodes:** they absorb voltage spikes.

| Bike wire | Board connector | ATtiny85 pin |
| --- | --- | --- |
| Left indicator, 12 V | J2 `L` | PB1 |
| Right indicator, 12 V | J2 `R` | PB2 |
| Brake light, 12 V | J2 `B` | PB3 |
| Data to the LED strip | J3 `D_O` | PB4 |

The optocouplers flip the signal: when the bike wire has 12 V, the chip reads LOW. The code expects that.

The schematic, the board and the production files are all in my [Xtail repository on GitHub](https://github.com/Krishnawa/Xtail).

On the bike, the board sits in a small clear plastic container. It goes in the tray under the seat, held down by the two rubber straps.

![The Xtail board in a clear plastic container, strapped into the tray under the seat](10-circuit-box.webp){: width="1400" height="1294" }

## What the lights do

{% include embed/video.html src='light-preview.mp4' poster='light-preview.webp' autoplay=true loop=true muted=true %}

_This preview comes from a simulation, not from the bike. I changed a few settings after making it._

| When | What you see |
| --- | --- |
| Ignition on | A 2.6 second show: light runs in from both ends, opens into a rainbow, then turns red |
| Riding | Dim red, about 12% brightness, with a shimmer at the ends |
| Indicator | An amber light with a fading tail moves from the centre out to the turn side |
| Brake | Red bursts out from the centre, dips briefly every half second, then stays solid after about 3 seconds |
| Brake pressed twice within 2 seconds | Eight fast warning flashes |
| Brake while turning | 14 LEDs keep indicating, and the other 21 are the brake light |

### It took a few tries

- **The indicator** first filled the strip from side to side. Then it became a moving light that crossed from end to end. Now it starts in the centre, so the amber is only on the side you are turning to.
- **The brake** had fast pulses like a Formula car for a while. On the real strip that looked like a strobe light, and it was annoying. Now it is a solid light with a short dip.
- **The tail light** was too bright, so I turned it down.

> Check your local rules before you use something like this on the road. Flashing brake lights and multicolour rear lights are not allowed everywhere. The rainbow can be switched off with one setting.
{: .prompt-warning }

## The code

The full sketch is about 570 lines. The interesting parts are explained first, and [the complete file](#the-full-code) is at the end of this post.

It needs the Adafruit NeoPixel library.

### Settings you can change

These are near the top of the file:

```cpp
#define NUM_LEDS       35
#define INDEX0_IS_LEFT 1      // set to 0 if left and right are swapped
#define TURN_LEDS      14     // LEDs per side kept for the indicator while braking
#define TAIL_R         32     // tail light brightness, 0 to 255
#define AMBER_R        255
#define AMBER_G        160    // lower = more orange, higher = more yellow
#define BRAKE_PATTERN  0      // 0 = short dip, 1 = F1 style, 2 = triple pulse
#define DOUBLE_TAP_MS  2000   // 0 = no warning flash
#define SHIMMER        66     // 0 = steady tail light
#define STARTUP_SHOW   1      // 0 = no rainbow
```

### Reading the bike’s signals

The code reads the pins directly. The `!` is there because the optocouplers flip the signal:

```cpp
#define IN_LOW(b)   (!(PINB & _BV(b)))   // active-low read, direct port access
```

### Matching the bike’s flasher

The indicator doesn’t use a fixed speed. The code measures the time between two blinks from the bike and fits one moving light into it:

```cpp
if (edgeL || edgeR) {
  const uint32_t period = now - lastEdge;
  if (period > HAZARD_SYNC_MS) lastEdge = now;
  if (period >= 250 && period <= 1100)
    sweepMs = constrain((uint16_t)period - (uint16_t)period / 16,
                        COMET_MIN_MS, COMET_MAX_MS);
}
```

### Making the fades look smooth

Our eyes notice small changes in dim light much more than in bright light. This one line corrects for that, so the fades look smoother:

```cpp
static inline uint8_t gam(uint8_t v) { return ((uint16_t)v * v + v) >> 8; }
```

### Braking while turning

When both happen together, the turn side keeps indicating and the rest of the strip becomes the brake light. This function decides which LEDs belong to the indicator:

```cpp
static bool inTurnZone(uint8_t p) {
  return ((sweepDir & DIR_LEFT)  && p < TURN_LEDS) ||
         ((sweepDir & DIR_RIGHT) && p >= NUM_LEDS - TURN_LEDS);
}
```

### Uploading it

1. In the Arduino IDE, install an ATtiny85 core such as ATtinyCore, and the Adafruit NeoPixel library.
2. Select **ATtiny85** and **8 MHz internal** clock.
3. Connect an ISP programmer to the 6-pin header J4.
4. Disconnect 12 V from the left and right inputs, because they share pins with the programmer.
5. Run **Burn Bootloader** once. This sets the chip’s clock.
6. Upload with **Upload Using Programmer**.

## When every LED stays white

Early on, my strip was fully white, all the time. Even the Adafruit example did the same.

The problem was the clock. A new ATtiny85 runs at 1 MHz, and the code expected 8 MHz. The signal was 8 times too slow, and the LEDs read that as white.

**Burn Bootloader** at 8 MHz fixed it. The code now also sets the clock by itself when it starts:

```cpp
clock_prescale_set(clock_div_1);
```

If you see the same thing, check the clock first. Don’t leave the strip white for long, because 35 LEDs can draw about 2 A that way, and that is the limit of the regulator.

## Download the design files

| File | What it is |
| --- | --- |
| [Tail tidy template (PDF)](https://github.com/Krishnawa/Xtail/raw/main/mechanical/tail-tidy/tail-tidy-template-A4.pdf) | Three A4 sheets at real size, to print at 100% |
| [Tail tidy template (DXF)](https://github.com/Krishnawa/Xtail/raw/main/mechanical/tail-tidy/tail-tidy-template.dxf) | The same shape for CAD |
| [LED strip drawing (PDF)](https://github.com/Krishnawa/Xtail/raw/main/mechanical/tail-tidy/led-light-fit-A4.pdf) | How the strip goes round the tip |
| [Board: Gerbers (ZIP)](https://github.com/Krishnawa/Xtail/releases/download/v1.0/Xtail_RevA_2026-12-24_v1.0-Gerbers.zip) | To order the board |
| [Board: schematic (PDF)](https://github.com/Krishnawa/Xtail/releases/download/v1.0/Xtail_RevA_2026-12-24_v1.0-Schematic.pdf) | The circuit |
| [Board: parts list (CSV)](https://github.com/Krishnawa/Xtail/releases/download/v1.0/Xtail-BOM.csv) | Everything to solder on it |
| [Code (Arduino sketch)](https://github.com/Krishnawa/Xtail/raw/main/firmware/Xtail/Xtail.ino) | The same code as at the end of this post |

You can also [download everything as one ZIP](https://github.com/Krishnawa/Xtail/archive/refs/heads/main.zip), with the front frame and the KiCad project. There is a [guide on GitHub](https://github.com/Krishnawa/Xtail/tree/main/mechanical#tail-tidy) too.

Everything is open source. The design files use the [CERN-OHL-P licence](https://github.com/Krishnawa/Xtail/blob/main/LICENSE) and the code uses [MIT](https://github.com/Krishnawa/Xtail/blob/main/firmware/LICENSE). You can build, change and even sell your own version. Just keep my name and the licence with it.

> Test the template in cardboard first. Only the 105 mm hole spacing was measured, and the middle holes on the template are still about 30 mm too far back for my bike. Mark the holes from your own bike.
{: .prompt-warning }

## What is left to do

- Upload the latest code and check it on the real strip, by day and at night. The basic lights work on the real board, but the newest effects have only run in simulation.
- Test the brake and both indicators before riding.

<!-- PHOTO TO ADD: brake and indicator at night -->

## What I learned so far

- Cardboard is the best tool in the workshop.
- Try light effects on the real strip. What looks cool on a screen can be annoying on the road.
- When the electronics act strange, check the simple settings first.

The front half of the build is in [Part 1: the headlight]({% post_url 2026-12-29-Dakar-Xpulse-Part-1-Headlight %}). If you are doing something similar on your Xpulse, tell me in the comments.

## The full code

{% include github-code.html url="https://github.com/Krishnawa/Xtail/tree/main/firmware/Xtail" files="Xtail.ino" %}
