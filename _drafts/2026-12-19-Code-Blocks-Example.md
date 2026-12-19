---
title: Code blocks example
date: 2026-12-19 10:00:00 +0530
categories: [Notes]
tags: [example]
---

One code block. It gets a download button by itself:

```cpp
void setup() {
  pinMode(LED_BUILTIN, OUTPUT);
}

void loop() {
  digitalWrite(LED_BUILTIN, !digitalRead(LED_BUILTIN));
  delay(500);
}
```
{: file="blink.ino" }

Several files with tabs under the code:

<div class="code-tabs" markdown="1">

```cpp
#include "gps.h"

Gps gps(Serial1, 18, 17);

void setup() {
  Serial.begin(115200);
  gps.begin(115200);
}

void loop() {
  gps.update();
}
```
{: file="main.ino" }

```cpp
#pragma once
#include <Arduino.h>

class Gps {
 public:
  Gps(HardwareSerial &port, int rx, int tx);
  void begin(uint32_t baud);
  void update();
};
```
{: file="gps.h" }

```cpp
#include "gps.h"

Gps::Gps(HardwareSerial &port, int rx, int tx) : port_(port), rx_(rx), tx_(tx) {}

void Gps::begin(uint32_t baud) {
  port_.begin(baud, SERIAL_8N1, rx_, tx_);
}
```
{: file="gps.cpp" }

</div>
