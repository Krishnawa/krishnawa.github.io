---
title: "How I2C Works: Watch Every Bit and Write Your Own Library"
date: 2026-12-23 07:00:00 +0530
categories: [Hardware, Protocols]
tags: [i2c, protocol, tmp102, esp32, arduino, library, tutorial]
comments: true
math: true
toc: true
description: An animated, interactive guide to I2C. Watch an MCU ping a temperature sensor, write to it and read it bit by bit, then build a complete library that you can adapt to any I2C device.
image:
  path: /assets/img/Protocols/i2c-cover.png
  alt: The MCU calls address 0x48 and the sensor answers with an ACK
---
When I was learning communication protocols, UART was easy. I2C was not, and writing a library for a custom I2C module was the hardest part. This is the post I wanted at that time.

We will connect one MCU to one temperature sensor, and follow every single bit between them. Then we will turn that into a real library. At the end you should be able to open the datasheet of **any** I2C device and write the code for it yourself.

You need to know basic Arduino C++. You don't need the hardware to follow along.

## How to use the animations

1. Press **▶ Play** to watch a transfer, or use **‹** and **›** to go one bit at a time.
2. Tap a line in **The conversation** to jump to that part.
3. Press **1×** to change the speed, or drag the slider to any position.

**Blue** is always the MCU and **orange** is always the device. When a wire changes colour, the other side has taken over.

## The setup

- **MCU:** any 3.3 V Arduino compatible board. I use ESP32 pin numbers here.
- **Device:** [TMP102](https://www.ti.com/product/TMP102), a small temperature sensor from TI.
- **Our aim:** read the temperature from the sensor.

| TMP102 pin | Connect to                 |
|:-----------|:---------------------------|
| V+         | 3.3 V                      |
| GND        | GND                        |
| SDA        | GPIO 21, with 4.7 kΩ to 3.3 V |
| SCL        | GPIO 22, with 4.7 kΩ to 3.3 V |
| ADD0       | GND                        |

> The TMP102 runs from 1.4 V to 3.6 V. Do not connect it directly to a 5 V Arduino. Many breakout boards already have the two pull-up resistors, so check before you add more.
{: .prompt-warning }

## I2C basics

I2C uses two wires, and all devices share them:

- **SCL** is the clock. The MCU makes it.
- **SDA** is the data. It goes in both directions, but only one side talks at a time.

The MCU starts every conversation. The device only answers. Old documents call them **master** and **slave**, and new ones say **controller** and **target**. So "slave address" and "target address" are the same thing.

### Nobody drives a line high

This is the most important idea in I2C. A chip on the bus can do only two things with a line:

- pull it **low**, or
- **let go** of it.

When everybody lets go, the pull-up resistor makes the line high. So a 1 on the bus means "nobody is pulling". Two chips can never fight with each other, and any device can answer simply by pulling the line low. The whole ACK system is built on this.

### START, bits and STOP

{% include bus-animation.html name="i2c-start-stop" %}

There are only three rules:

1. SDA falls while SCL is high: **START**.
2. SDA rises while SCL is high: **STOP**.
3. For normal bits, SDA changes only while SCL is **low**, and is read while SCL is **high**.

## Step 1: Find the address

Many devices share the same two wires, so each one has a 7-bit address. You get it from the datasheet. On the TMP102 the ADD0 pin selects it:

| ADD0 connected to | Address |
|:------------------|:--------|
| GND               | `0x48`  |
| V+                | `0x49`  |
| SDA               | `0x4A`  |
| SCL               | `0x4B`  |

So you can put four of these sensors on one bus.

> **The classic trap.** On the wire, the 7 address bits come first and the R/W bit comes last. So `0x48` becomes `0x90` for a write and `0x91` for a read. Some datasheets print `0x90` as "the address". Arduino wants the 7-bit one, so if you see an address like that, shift it right by one: `0x90 >> 1 = 0x48`.
{: .prompt-warning }

## Step 2: Ping the device

A ping means: send only the address, and see if somebody answers. There is a second device on the bus here, so you can see how it finds out that the message is not for it.

{% include bus-animation.html name="i2c-ping" %}

After every 8 bits there is a 9th clock. The sender lets go of SDA, and the receiver pulls it low to say "received". That is the **ACK**.

Now ping an address where nobody lives:

{% include bus-animation.html name="i2c-nack" %}

In Arduino code the full ping is only two lines:

```cpp
Wire.beginTransmission(0x48);
uint8_t result = Wire.endTransmission();  // 0 = ACK, 2 = nobody answered
```

`beginTransmission()` sends nothing by itself. It only remembers the address. `endTransmission()` does the real work, and its return value tells you what happened:

| Value | Meaning                              |
|:------|:-------------------------------------|
| 0     | Success, everything was ACKed        |
| 1     | Too much data for the buffer         |
| 2     | NACK on the address                  |
| 3     | NACK on a data byte                  |
| 4     | Some other error                     |
| 5     | Timeout                              |

### Scan the whole bus

If you don't know the address, ping all of them. That is all an "I2C scanner" does.

{% include bus-animation.html name="i2c-scan" %}

```cpp
#include <Wire.h>

void setup() {
  Serial.begin(115200);
  Wire.begin();
}

void loop() {
  Serial.println("Scanning...");
  for (uint8_t address = 0x08; address <= 0x77; address++) {
    Wire.beginTransmission(address);        // START, address + write
    uint8_t result = Wire.endTransmission();  // ACK or NACK, then STOP
    if (result == 0) {
      Serial.print("Found a device at 0x");
      if (address < 0x10) Serial.print('0');
      Serial.println(address, HEX);
    }
  }
  delay(3000);
}
```
{: file="scanner.ino" }

Always run this first with a new module. If the scanner can't see it, no library will.

## Step 3: Send data

Inside the sensor there are **registers**. Think of them as numbered boxes. The TMP102 has four, and each one is 16 bits wide:

| Number | Register      | What it does                       |
|:-------|:--------------|:-----------------------------------|
| `0x00` | Temperature   | Latest measurement (read only)     |
| `0x01` | Configuration | Sleep mode, speed and other settings |
| `0x02` | T_LOW         | Lower alert limit                  |
| `0x03` | T_HIGH        | Upper alert limit                  |

To write a register, send three things: **address, register number, value**. Here we put the sensor to sleep by setting the SD bit in the configuration register.

{% include bus-animation.html name="i2c-write" %}

The same thing in code:

```cpp
Wire.beginTransmission(0x48);
Wire.write(0x01);  // register number
Wire.write(0x61);  // high byte
Wire.write(0xA0);  // low byte
Wire.endTransmission();
```

## Step 4: Receive data

Reading confuses everybody at first, because it starts with a **write**. The sensor can't know which register you want until you tell it. So a read has two parts:

1. Write the register number.
2. Send START again, this time with the read bit, and collect the bytes.

{% include bus-animation.html name="i2c-read" %}

Look at two things again:

- **The ACK changes direction.** Whoever receives the byte sends the ACK. When the sensor sends data, the MCU answers.
- **The last NACK is not an error.** It is how the MCU says "I have enough".

```cpp
Wire.beginTransmission(0x48);
Wire.write(0x00);             // register number
Wire.endTransmission(false);  // false = no STOP, so the next START is a repeated START

Wire.requestFrom(0x48, 2);    // address + read, two bytes, NACK, STOP
uint8_t high = Wire.read();   // these two only take bytes out of a buffer
uint8_t low  = Wire.read();
```

## Step 5: Turn bytes into degrees

We have `0x1A` and `0x40`. The datasheet says the temperature is a 12-bit signed number, placed at the top of the 16 bits, and one step is 0.0625 °C. Move the slider, and try to go below zero.

{% include bus-animation.html name="i2c-decode" %}

The `int16_t` is important. Without it, -25 °C will come out as 231 °C, and you will only find that bug in winter.

## Build the library

Now you know every bit, so the library is only packing. I split it into two layers:

- **Layer 1 talks to the bus.** It knows START, registers and bytes. It knows nothing about temperature.
- **Layer 2 talks about the chip.** It knows temperature and sleep. It never touches `Wire` directly.

For a different chip, Layer 1 stays almost the same. You only rewrite Layer 2.

### Layer 1: read and write a register

These two functions are the animations from Step 3 and Step 4.

```cpp
bool TMP102::writeRegister(uint8_t reg, uint16_t value) {
  _bus.beginTransmission(_address);  // START, address + write
  _bus.write(reg);                   // which register
  _bus.write((uint8_t)(value >> 8)); // high byte first
  _bus.write((uint8_t)(value & 0xFF));
  return finish(_bus.endTransmission());  // sends it all, then STOP
}

bool TMP102::readRegister(uint8_t reg, uint16_t &value) {
  _bus.beginTransmission(_address);
  _bus.write(reg);
  if (!finish(_bus.endTransmission(false))) return false;  // false = no STOP

  // Repeated START, address + read, two bytes, NACK, STOP
  if (_bus.requestFrom(_address, (uint8_t)2) != 2) return fail(Error::ShortRead);

  uint8_t high = _bus.read();
  uint8_t low  = _bus.read();
  value = ((uint16_t)high << 8) | low;
  return true;
}
```

Every function returns `true` or `false`, and the value comes back through a reference. If a read function returned only the number, then a broken wire would look like a real temperature. `finish()` and `fail()` only save the reason, so you can ask for `lastError()` later.

### Layer 2: begin()

`begin()` has to answer two questions. Is somebody there? And is it the right chip?

```cpp
bool TMP102::begin() {
  if (!ping()) return false;

  uint16_t config;
  if (!readRegister(REG_CONFIG, config)) return false;
  if ((config & CONFIG_FIXED_MASK) != CONFIG_FIXED_VALUE) return fail(Error::WrongChip);
  return true;
}
```

Many chips have an ID register (often called `WHO_AM_I` or `CHIP_ID`) with a fixed number inside. The MPU6050 on my [BEEWATCH]({% post_url 2025-02-13-BEEWATCH-MK2-Part1 %}) is one: register `0x75` always reads `0x68`. If your chip has one, check that. The TMP102 has none, so I check the configuration bits that are always the same. It is not a proof, but it catches most wrong chips.

### Layer 2: change one setting

The configuration register holds many settings in 16 bits. If you write a fresh value, you destroy the others. So always do **read, modify, write**:

```cpp
bool TMP102::setShutdown(bool on) {
  uint16_t config;
  if (!readRegister(REG_CONFIG, config)) return false;  // read
  config &= ~CONFIG_ONE_SHOT;                           // do not start a conversion
  if (on) config |= CONFIG_SHUTDOWN;                    // modify
  else    config &= ~CONFIG_SHUTDOWN;
  return writeRegister(REG_CONFIG, config);             // write
}
```

`|=` sets a bit, and `&= ~` clears a bit. You will use these two in every driver.

### The complete library

Each file has its own tab and download button. Put them in one folder called `TMP102_demo`, open the `.ino` file and upload.

<div class="code-tabs" markdown="1">

```cpp
#pragma once
#include <Arduino.h>
#include <Wire.h>

class TMP102 {
public:
  enum class Error : uint8_t {
    None,       // everything worked
    NoAnswer,   // NACK on the address: wrong address, wiring or power
    BusError,   // NACK on data, timeout or another bus problem
    ShortRead,  // the sensor sent fewer bytes than we asked for
    WrongChip,  // something answered, but it does not look like a TMP102
    Timeout     // the one-shot conversion never finished
  };

  explicit TMP102(uint8_t address = 0x48, TwoWire &bus = Wire);

  bool begin();                      // ping + identity check
  bool readCelsius(float &celsius);  // latest measurement
  bool setShutdown(bool on);         // sleep and wake up
  bool readOneShot(float &celsius);  // measure once, then sleep again
  Error lastError() const { return _error; }

private:
  bool ping();
  bool readRegister(uint8_t reg, uint16_t &value);
  bool writeRegister(uint8_t reg, uint16_t value);
  bool finish(uint8_t wireResult);
  bool fail(Error e);

  uint8_t _address;
  TwoWire &_bus;
  Error _error = Error::None;
};
```
{: file="TMP102.h" }

```cpp
#include "TMP102.h"

// Register map, straight from the datasheet
static const uint8_t REG_TEMPERATURE = 0x00;
static const uint8_t REG_CONFIG      = 0x01;

// Bits of the 16-bit configuration register
static const uint16_t CONFIG_ONE_SHOT = 0x8000;  // OS, bit 15
static const uint16_t CONFIG_SHUTDOWN = 0x0100;  // SD, bit 8

// R1 and R0 always read 1, the lowest four bits always read 0
static const uint16_t CONFIG_FIXED_MASK  = 0x600F;
static const uint16_t CONFIG_FIXED_VALUE = 0x6000;

static const float DEGREES_PER_STEP = 0.0625f;

// Two register bytes to degrees
static float toCelsius(uint16_t value) {
  int16_t steps = (int16_t)value >> 4;
  return steps * DEGREES_PER_STEP;
}

TMP102::TMP102(uint8_t address, TwoWire &bus)
  : _address(address), _bus(bus) {}

// ---------- Layer 1: talk to the bus ----------

bool TMP102::fail(Error e) {
  _error = e;
  return false;
}

// Translate the return code of endTransmission()
bool TMP102::finish(uint8_t wireResult) {
  if (wireResult == 0) {
    _error = Error::None;
    return true;
  }
  return fail(wireResult == 2 ? Error::NoAnswer : Error::BusError);
}

bool TMP102::ping() {
  _bus.beginTransmission(_address);
  return finish(_bus.endTransmission());
}

bool TMP102::writeRegister(uint8_t reg, uint16_t value) {
  _bus.beginTransmission(_address);  // START, address + write
  _bus.write(reg);                   // which register
  _bus.write((uint8_t)(value >> 8)); // high byte first
  _bus.write((uint8_t)(value & 0xFF));
  return finish(_bus.endTransmission());  // sends it all, then STOP
}

bool TMP102::readRegister(uint8_t reg, uint16_t &value) {
  _bus.beginTransmission(_address);
  _bus.write(reg);
  if (!finish(_bus.endTransmission(false))) return false;  // false = no STOP

  // Repeated START, address + read, two bytes, NACK, STOP
  if (_bus.requestFrom(_address, (uint8_t)2) != 2) return fail(Error::ShortRead);

  uint8_t high = _bus.read();
  uint8_t low  = _bus.read();
  value = ((uint16_t)high << 8) | low;
  return true;
}

// ---------- Layer 2: what this chip can do ----------

bool TMP102::begin() {
  if (!ping()) return false;

  uint16_t config;
  if (!readRegister(REG_CONFIG, config)) return false;
  if ((config & CONFIG_FIXED_MASK) != CONFIG_FIXED_VALUE) return fail(Error::WrongChip);
  return true;
}

bool TMP102::readCelsius(float &celsius) {
  uint16_t value;
  if (!readRegister(REG_TEMPERATURE, value)) return false;
  celsius = toCelsius(value);
  return true;
}

bool TMP102::setShutdown(bool on) {
  uint16_t config;
  if (!readRegister(REG_CONFIG, config)) return false;  // read
  config &= ~CONFIG_ONE_SHOT;                           // do not start a conversion
  if (on) config |= CONFIG_SHUTDOWN;                    // modify
  else    config &= ~CONFIG_SHUTDOWN;
  return writeRegister(REG_CONFIG, config);             // write
}

bool TMP102::readOneShot(float &celsius) {
  uint16_t config;
  if (!setShutdown(true)) return false;
  if (!readRegister(REG_CONFIG, config)) return false;
  if (!writeRegister(REG_CONFIG, config | CONFIG_ONE_SHOT)) return false;

  uint32_t started = millis();
  do {
    delay(5);
    if (!readRegister(REG_CONFIG, config)) return false;
    if (config & CONFIG_ONE_SHOT) return readCelsius(celsius);  // OS reads 1 when ready
  } while (millis() - started < 100);
  return fail(Error::Timeout);
}
```
{: file="TMP102.cpp" }

```cpp
#include <Wire.h>
#include "TMP102.h"

TMP102 sensor(0x48);

void setup() {
  Serial.begin(115200);
  Wire.begin();
  Wire.setClock(100000);

  while (!sensor.begin()) {
    Serial.print("TMP102 not ready, error ");
    Serial.println((int)sensor.lastError());
    delay(1000);
  }
  Serial.println("TMP102 found");
}

void loop() {
  float celsius;
  if (sensor.readCelsius(celsius)) {
    Serial.print(celsius);
    Serial.println(" C");
  } else {
    Serial.print("Read failed, error ");
    Serial.println((int)sensor.lastError());
  }
  delay(1000);
}
```
{: file="TMP102_demo.ino" }

</div>

`readOneShot()` is for battery projects. The sensor sleeps, wakes up for one measurement, and sleeps again. It waits by asking the sensor "ready?" again and again, but always with a time limit. A loop that waits forever for a chip is a loop that will hang one day.

## No sensor? Make a fake one

I2C works between two MCUs too, so a second board can play the sensor. This is also exactly how you start when you design **your own I2C module**. Use a 3.3 V AVR board (like a 3.3 V Pro Mini), and connect SDA, SCL and GND.

```cpp
// Runs on a second board and pretends to be a TMP102 at 0x48
#include <Wire.h>

volatile uint8_t  pointer = 0;
volatile uint16_t registers[4] = {0x1A40, 0x60A0, 0x4B00, 0x5000};

// Called when the controller has written bytes to us
void onReceive(int count) {
  if (count < 1) return;               // a ping carries no data
  pointer = Wire.read() & 0x03;        // the first byte is the register number
  if (count >= 3 && pointer != 0) {    // register 0 is read-only
    uint8_t high = Wire.read();
    uint8_t low  = Wire.read();
    registers[pointer] = ((uint16_t)high << 8) | low;
  }
  while (Wire.available()) Wire.read();
}

// Called when the controller wants to read from us
void onRequest() {
  uint16_t value = registers[pointer];
  uint8_t out[2] = {(uint8_t)(value >> 8), (uint8_t)(value & 0xFF)};
  Wire.write(out, 2);
}

void setup() {
  Wire.begin(0x48);  // an address here means: be a target
  Wire.onReceive(onReceive);
  Wire.onRequest(onRequest);
}

void loop() {}
```
{: file="fake_tmp102.ino" }

The scanner will find it at `0x48` and the library will read 26.25 °C. Change `0x1A40` to `0xE700` and you should see -25 °C. Now you can test cases that are hard to make with a real sensor.

## Now do it for your own device

Open the datasheet and answer these questions before you write any code. If you can fill in this table, the library is mostly done.

| # | Question                          | Where to look              | TMP102 answer            |
|:--|:----------------------------------|:---------------------------|:-------------------------|
| 1 | What is the 7-bit address?        | "Serial bus address"       | `0x48` to `0x4B`         |
| 2 | How do I check it is the right chip? | "ID" or "WHO_AM_I" register | No ID, check fixed bits |
| 3 | How wide is one register?         | "Register map"             | 16 bits                  |
| 4 | Which byte comes first?           | "Read / write operation"   | High byte                |
| 5 | Must I switch something on first? | "Power-up", "modes"        | No, it measures by itself |
| 6 | Where is the result, and in what format? | "Data format"       | `0x00`, 12-bit signed, at the top |
| 7 | How much is one step?             | "Resolution" or "LSB"      | 0.0625 °C                |
| 8 | How long does a measurement take? | "Conversion time"          | About 26 ms, up to 35 ms |

Then write the code in this order, and test after every step:

1. **Scanner.** The address shows up.
2. **`readRegister()`.** Read one register that has a known value: the ID, or a power-up default. If you get the number from the datasheet, your reads work.
3. **`writeRegister()`.** Write a setting and read it back.
4. **`begin()`.** Put the check from step 2 inside, plus any setup.
5. **The measurement.** First print the raw hex value, then convert it.

Here is a starting point for the most common kind of device, with 8-bit registers:

```cpp
#include <Wire.h>

class MyDevice {
public:
  explicit MyDevice(uint8_t address, TwoWire &bus = Wire) : _address(address), _bus(bus) {}

  bool begin() {
    uint8_t id;
    return readRegisters(REG_ID, &id, 1) && id == EXPECTED_ID;
  }

  // Layer 2: add your own functions here

private:
  static const uint8_t REG_ID      = 0x00;  // TODO: from the datasheet
  static const uint8_t EXPECTED_ID = 0x00;  // TODO: from the datasheet

  bool writeRegister(uint8_t reg, uint8_t value) {
    _bus.beginTransmission(_address);
    _bus.write(reg);
    _bus.write(value);
    return _bus.endTransmission() == 0;
  }

  bool readRegisters(uint8_t reg, uint8_t *data, uint8_t count) {
    _bus.beginTransmission(_address);
    _bus.write(reg);
    if (_bus.endTransmission(false) != 0) return false;
    if (_bus.requestFrom(_address, count) != count) return false;
    for (uint8_t i = 0; i < count; i++) data[i] = _bus.read();
    return true;
  }

  uint8_t _address;
  TwoWire &_bus;
};
```
{: file="MyDevice.h" }

Not every chip behaves the same. These are the differences you will meet:

| The datasheet says                    | What to change                                            |
|:--------------------------------------|:----------------------------------------------------------|
| Low byte first (little endian)        | `(high << 8) \| low` stays, but read `low` first           |
| 16-bit register numbers (EEPROMs)     | Write two bytes for the register number                    |
| Auto-increment needs a flag           | Set that bit in the register number for multi-byte reads   |
| No registers, only commands           | Send the command, wait, then only `requestFrom()`          |
| A checksum (CRC) after the data       | Read it too, and return `false` if it is wrong             |

## When it does not work

| What you see                      | Likely reason                                                        |
|:----------------------------------|:---------------------------------------------------------------------|
| Scanner finds nothing             | SDA and SCL swapped, no power, no common GND, or no pull-ups          |
| Error 2 in the library, but the scanner finds it | Wrong address in the code, often the 8-bit one          |
| Scanner finds **every** address   | SDA is stuck low, so everything looks like an ACK                    |
| Always `0xFF`                     | Nobody is driving SDA during the read                                |
| Always the same register          | You forgot to write the register number first                        |
| Works on the desk, fails with long wires | Edges too slow: use a smaller pull-up or a slower clock         |
| Hangs after an MCU reset          | The device is still in the middle of a byte and holds SDA low. Give SCL 9 pulses, then a STOP |

### Pull-ups and speed

The resistor has to charge the capacitance of the wires, so the line rises slowly. If it is too slow, the bit is not high yet when somebody reads it. Play with both sliders:

{% include bus-animation.html name="i2c-pullup" %}

The rise time comes from the resistor $R_p$ and the bus capacitance $C_b$, and it must stay under the limit for your speed:

$$ t_r = 0.8473 \cdot R_p \cdot C_b $$

But don't go too small either. A standard I2C pin only has to sink 3 mA, and it must pull the line down to 0.4 V:

$$ R_{p(min)} = \frac{V_{DD} - 0.4\,V}{3\,mA} = \frac{3.3 - 0.4}{0.003} \approx 970\,\Omega $$

For short wires, 4.7 kΩ at 100 kHz is a good start.

### Clock stretching

Some devices need time to think. They are allowed to hold **SCL** low, and the MCU must wait. The TMP102 does not need this, but if a sensor fails only at high speed, look for "clock stretching" in its datasheet.

## What it leaves out

The animations show one MCU at 3.3 V with clean signals, and the timing is not to scale. Buses with several controllers, 10-bit addresses and the modes above 400 kHz follow the same ideas, but have extra rules. They are in the NXP specification below.

## Summary

- START, address + R/W, ACK, data, ACK, STOP. Everything in I2C is made from these pieces.
- An ACK is only somebody pulling SDA low in the 9th clock.
- A read is a write of the register number, then a repeated START.
- A library is two functions, `readRegister()` and `writeRegister()`, plus the datasheet.

Next: [How SPI works]({% post_url 2026-12-23-How-SPI-Works %}), where there are no addresses and no ACK at all.

## References

- [TMP102 datasheet](https://www.ti.com/lit/gpn/TMP102), Texas Instruments
- [UM10204, the I2C-bus specification](https://www.nxp.com/docs/en/user-guide/UM10204.pdf), NXP
- [I2C Bus Pullup Resistor Calculation](https://www.ti.com/lit/SLVA689), Texas Instruments
- [Arduino Wire reference](https://docs.arduino.cc/language-reference/en/functions/communication/wire/endTransmission/)
