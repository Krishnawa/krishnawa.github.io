---
title: "Dakar-Style Xpulse 200 4V, Part 1: The Headlight"
date: 2026-12-29 18:30:00 +0530
categories: [Homelab, Motorcycle]
tags: [xpulse, dakar, motorcycle, headlight, windshield, welding, steel, diy]
comments: true
toc: true
media_subpath: /assets/img/Dakar_Xpulse/front/
description: Planning a Dakar-style front for the Hero Xpulse 200 4V, with a tall windshield, three LED lamps and a home-made steel frame. With an interactive 3D model, the mistakes and the final parts list.
image:
  path: cover.webp
  alt: 3D model of the new front on the Xpulse fork
---

I’m giving my Hero Xpulse 200 4V a Dakar-inspired front: a tall clear windshield, one wide LED lamp and two small round ones, all on a steel frame that I’m making at home.

> **Update, 30 December:** I’ve started [cutting the steel](#cutting-the-steel) and made the [meter cable longer](#making-the-meter-cable-longer). Nothing is welded yet. You can turn the design around yourself in the [interactive 3D model](#the-final-frame), and [download the design files](#download-the-design-files).
{: .prompt-info }

<!-- PHOTO TO ADD: the bike today, full side view -->

## What I wanted

I like the look of Dakar rally bikes: a tall, narrow screen with the lights and the instruments stacked behind it. I wanted that on my Xpulse without cutting the bike.

I had four rules:

- **It turns with the handlebar.** Everything mounts on the fork, not on the tank or the chassis.
- **The lamps can be adjusted after fitting.** All three must tilt.
- **Metal holds everything heavy.** If a plastic part breaks on a trail, no lamp or meter should fall off.
- **I can build it at home,** with parts from a normal hardware shop.

These are the parts I started with: one wide LED lamp, two small round lamps, a clear windshield, and the bike’s own meter and indicators.

![The wide LED lamp and the two small round lamps on my workbench](03-lamps.webp){: width="1400" height="1307" }

I did the design work with Claude, an AI assistant. I sent photos and measurements, and it made the 3D models, drawings and strength calculations. I made the decisions, and I’m the one with the grinder.

## Taking the front apart

With the stock headlight and covers off, you can see the problem: a big bunch of wires, plugs and cables that the headlight normally hides.

![The Xpulse with its headlight and covers removed, showing the wiring between the forks](01-stripped-front.webp){: width="1400" height="1307" }

I held the windshield in front of it to check the look. I liked it straight away.

![Holding the clear windshield in front of the forks](02-windshield-held-up.webp){: width="1400" height="1376" }

The good news was on the forks. Each side already has a metal tab with two bolt holes, where the stock headlight was mounted. So the new frame can use those four points, with no drilling on the bike.

![The metal tab on the fork, with its two bolt holes](04-fork-tabs.webp){: width="1227" height="1400" }

### A measuring mistake to avoid

I first measured **180 mm** across the two tabs. Later I put the old headlight back on, measured again and got **190 mm**. The tabs have some play, and they move inwards when nothing is holding them.

So measure with the original part fitted. A 10 mm error would have ruined the whole frame.

### The first idea

This was the first sketch: a welded frame, the windshield in front, the lamps behind it, and a black cover to hide the wires.

![First idea drawing, front and side view, with the parts marked](05-first-idea.webp){: width="1500" height="1061" }

## The designs I threw away

I thought the first drawing would be the last one. It wasn’t. Here is what changed, and why.

| Design | Why I dropped it |
| --- | --- |
| Welded round tube | It looked great, but round tube is hard to cut, join and weld for a beginner |
| Bolted 5 mm steel plate | No welding, but about 3 kg, and it needed bends I couldn’t make at home |
| Mostly 3D printed | Light, but one cracked print could drop all three lamps |
| Bolted aluminium | The lightest at about 1.3 kg, but with a lot of drilling and bolts |
| **Welded square steel tube** | **The one I’m building, about 2 kg** |

### The stainless steel mistake

I went to the shop for steel tube and came home with shiny 19 mm and 11 mm pipe. It was stainless steel. I had told the shop that I was a beginner, and they said it could be welded.

That is true, but it needs a different wire, the smoke is more harmful, and thin tube burns through easily. I couldn’t return it. That was about ₹970 gone.

If you are also new to this, ask for **plain black mild steel (MS)**. Don’t buy shiny tube, and don’t buy GI. GI has a zinc coating, and welding it makes poisonous smoke.

### Three styles I looked at

I also had three body styles drawn over the aluminium frame: Tower, Hawk and Blade. I picked Hawk, then stopped all the 3D printing work so that I could finish the metal frame first. Hawk is saved for later.

![Three styles, Tower, Hawk and Blade, by day and at night](06-three-looks.webp){: width="1424" height="1500" }

## The final frame

The final design is a simple ladder: two straight square tubes with flat bars across them. Every cut is straight, and nothing needs bending.

Here is the whole front in 3D. Press the button, then drag to turn it.

{% include front-3d.html %}

- **View:** look from any side, or show only the steel frame.
- **Parts:** hide or show each part. Tap a part in the model to see its name and size.
- **Move:** turn the handlebar, tilt the lamps, or slide all the parts apart.
- **Measure:** tap two points to get the distance in mm.

> The bike around the frame is a rough model made from photos. Use it for looking, not for cutting.
{: .prompt-warning }

The numbers in this picture match the table and the 3D model:

![The steel frame with every part numbered](07-steel-frame-parts.webp){: width="1000" height="900" }

| No. | Part | Material | Quantity |
| --- | --- | --- | --- |
| 1 | Long tube, 372 mm | Square tube 16 x 16 mm, 1.6 mm wall | 2 |
| 2 | Bars for headlight, meter and GPS, 190 mm | Flat bar 25 x 5 mm | 3 |
| 3 | Bar for the small lamps, 190 mm | Flat bar 25 x 3 mm | 1 |
| 4 | Lower fork strap, two pieces welded together per side | Flat bar 25 x 5 mm | 4 |
| 5 | Upper fork strap, also holds the indicator | Flat bar 25 x 5 mm | 2 |
| 6 | Meter tabs | Flat bar 25 x 5 mm | 2 |
| 7 | Headlight tabs | Flat bar 25 x 5 mm | 2 |
| 8 | Small lamp tabs | Flat bar 25 x 3 mm | 4 |
| 9 | Windshield arms | Square tube 16 x 16 mm | 2 |
| 10 | Windshield plates | Flat bar 25 x 3 mm | 2 |

Flat bar is what shops here call patti. If the shop only has 15 x 15 mm tube, that works too, as long as the frame stays 190 mm from outside to outside.

The calculation for hard bumps and strong wind together puts the frame at about half of what the steel can take. That is only a computer check. It does not cover a crash, months of vibration, or my welding.

### Bolts

The windshield sits on rubber washers so that it doesn’t crack. The fork bolts get big washers and a drop of blue thread locker.

![The frame and windshield pulled apart, showing each bolt, washer and spacer](08-bolts-exploded.webp){: width="1300" height="1000" }

**Watch out for the fork bolts.** They must be **M6, not 1/4 inch**. The two look almost the same, but a 1/4 inch bolt will damage the thread in the fork. Take an old bolt to the shop, and check that the same nut turns easily on both.

> These are the sizes for my bike and my lamps. Measure yours before you cut anything.
{: .prompt-warning }

## How I plan to weld it

I’m new to welding, so practice comes first. My machine uses 0.8 mm E71T-GS wire, which is gasless.

![The gasless welding wire in my machine](09-welding-wire.webp){: width="1400" height="1307" }

1. **Test on paper.** Print the fork straps at full size, cut them out and check that all four holes match the bike.
2. **Practise on scrap.** Weld waste pieces, then try to break them with a hammer. The real parts wait until the steel bends and the weld holds.
3. **Tack the ladder.** Lay the two tubes on a flat board, add the bars, and join them with small dots only.
4. **Check that it’s square.** Measure corner to corner both ways. The two numbers must match within 1 mm.
5. **Mark the straps on the bike.** Hold the frame in place, mark the positions, and turn the handlebar fully both ways. Then take everything off, because you should never weld on the bike.
6. **Add the tabs and arms.** Try the meter, the lamps and the windshield, one by one.
7. **Weld fully.** Do 10 to 15 mm at a time, then move to the opposite side so that the frame doesn’t twist.
8. **Primer, paint and fit.**

Before the first real ride, a good mechanic will look at every joint. After that I’ll ride slowly and check all the bolts again.

## Cutting the steel

This is my workshop: an old table outside, an angle grinder, a small welding machine and the printed plan.

![My workbench, with the welding machine, the angle grinder, the square tubes and the printed plan](11-workbench.webp){: width="1200" height="1350" }

These are the pieces I’ve cut so far. The two long tubes are not in this photo, and not every hole is drilled yet.

![The cut steel pieces laid out, some of them already drilled](10-cut-steel-parts.webp){: width="1078" height="1400" }

> Don’t copy the two small angled tabs on the right. Their holes came out too close to the edge, and one breaks through it. I’ll check them against the plan before I weld anything.
{: .prompt-warning }

## Making the meter cable longer

The meter moves to a new place on the frame, so I extended its cable. I added a length of wire between the plug and the bike’s own wiring, with a sleeve over each joint.

![The meter plug, with a black sleeve over each wire joint](12-meter-cable-joints.webp){: width="1110" height="1400" }

The new wires run inside a clear tube. This is the other end, where they join the bike’s wiring.

![The added wires inside a clear tube, joined to the bike’s wiring](13-meter-cable-sleeve.webp){: width="1200" height="1223" }

Then I wrapped the whole length in blue tape.

![The longer meter cable, wrapped in blue tape](14-meter-cable-wrapped.webp){: width="1050" height="1400" }

> The colours of my new wires don’t match the bike’s wires. If you do the same, label both ends, and check every wire with a multimeter before you plug in the meter.
{: .prompt-tip }

<!-- PHOTO TO ADD: practice welds -->

<!-- PHOTO TO ADD: the bare frame on the fork -->

<!-- PHOTO TO ADD: finished front, day and night -->

## Download the design files

| File | What it is |
| --- | --- |
| [Full plan (PDF, 6.5 MB)](https://github.com/Krishnawa/Xtail/raw/main/mechanical/front-frame/pdf/front-frame-plan.pdf) | Every bolt, cut and weld with a picture, and the real-size patterns |
| [Real-size patterns (PDF)](https://github.com/Krishnawa/Xtail/raw/main/mechanical/front-frame/pdf/real-size-patterns.pdf) | Two A4 pages to print at 100% and glue on the steel |
| [Welding guide (PDF)](https://github.com/Krishnawa/Xtail/raw/main/mechanical/front-frame/pdf/welding-guide.pdf) | First steps with gasless wire |
| [3D model (STEP)](https://github.com/Krishnawa/Xtail/raw/main/mechanical/front-frame/cad/front-frame.step) | Opens in any CAD program |
| [3D model (STL)](https://github.com/Krishnawa/Xtail/raw/main/mechanical/front-frame/cad/front-frame.stl) | For viewing only. Don’t 3D print this frame for the bike |
| [Flat parts (DXF)](https://github.com/Krishnawa/Xtail/tree/main/mechanical/front-frame/cad/dxf) | One file for each part, for laser cutting |

You can also [download everything as one ZIP](https://github.com/Krishnawa/Xtail/archive/refs/heads/main.zip), with the tail tidy, the board and the code. The parts list and the sizes to check first are in the [guide on GitHub](https://github.com/Krishnawa/Xtail/tree/main/mechanical#front-frame).

Everything is open source. The design files use the [CERN-OHL-P licence](https://github.com/Krishnawa/Xtail/blob/main/LICENSE) and the code uses [MIT](https://github.com/Krishnawa/Xtail/blob/main/firmware/LICENSE). You can build, change and even sell your own version. Just keep my name and the licence with it.

> The frame is not welded or road tested yet, and a few sizes are guesses from photos. Measure your own bike, and let a good mechanic check the frame before you ride. You build it at your own risk.
{: .prompt-danger }

## What I learned so far

- Measure with the original part fitted.
- Buy material that suits your skill, not only the look you want.
- Keep to one common bolt size where you can.
- Test in paper first. Paper is cheap.

Next is the back of the bike: a hand-cut PVC tail tidy, and one LED strip that does the tail light, brake light and indicators. Read it in [Part 2: the tail light]({% post_url 2026-12-29-Dakar-Xpulse-Part-2-Tail-Light %}).
