---
title: "How SPI Works: Watch Every Bit and Write Your Own Library"
date: 2026-12-23 07:01:00 +0530
categories: [Hardware, Protocols]
tags: [spi, protocol, max31856, esp32, arduino, library, tutorial]
comments: true
toc: true
description: An animated, interactive guide to SPI. Watch an MCU and a thermocouple chip swap bytes bit by bit, understand the four clock modes, then build a complete library that you can adapt to any SPI device.
image:
  path: /assets/img/Protocols/spi-cover.png
  alt: The MCU and the chip send a byte to each other at the same time
---
In [How I2C works]({% post_url 2026-12-23-How-I2C-Works %}) we followed every bit between an MCU and a temperature sensor. Now we do the same with SPI. SPI is simpler on the wire, but it gives you less help when something is wrong.

Again the goal is a real library, and a method that you can use for **any** SPI device.

## How to use the animations

1. Press **▶ Play** to watch a transfer, or use **‹** and **›** to go one bit at a time.
2. Tap a line in **The conversation** to jump to that part.
3. Press **1×** to change the speed, or drag the slider to any position.

**Blue** is always the MCU and **orange** is always the device. When a wire changes colour, the other side has taken over.

## The setup

- **MCU:** any 3.3 V Arduino compatible board. I use ESP32 pin numbers here.
- **Device:** [MAX31856](https://www.analog.com/en/products/max31856.html), a thermocouple to digital converter. It is the same chip that measures the tip temperature in my [BEEIRON soldering station]({% post_url 2023-05-30-BEEIRON %}).
- **Our aim:** read the thermocouple temperature.

| MAX31856 pin | SPI name | Direction     | ESP32   |
|:-------------|:---------|:--------------|:--------|
| CS           | CS       | MCU to device | GPIO 5  |
| SCK          | SCLK     | MCU to device | GPIO 18 |
| SDI          | MOSI     | MCU to device | GPIO 23 |
| SDO          | MISO     | device to MCU | GPIO 19 |

Also connect 3.3 V and GND. The names confuse people, so remember it like this: MOSI is **M**CU **O**ut, MISO is **M**CU **I**n. A device's SDI ("data in") goes to MOSI, and its SDO ("data out") goes to MISO.

> The MAX31856 needs 3.0 V to 3.6 V. For a 5 V Arduino, use a breakout board with level shifters.
{: .prompt-warning }

## SPI basics

### I2C and SPI side by side

|                     | I2C                         | SPI                               |
|:--------------------|:----------------------------|:----------------------------------|
| Wires               | 2, shared by everybody      | 3 shared, plus 1 CS per device    |
| Choosing a device   | Address on the bus          | Its own CS wire                   |
| Direction           | One at a time               | Both at the same time             |
| ACK                 | After every byte            | None                              |
| Usual speed         | 100 or 400 kHz              | 1 MHz to tens of MHz              |
| Pull-ups            | Needed                      | Not needed for the data lines     |

### Every byte is an exchange

This is the most important idea in SPI. The MCU has a shift register, and the device has one too. The two data wires connect them in a ring. Press **Clock** eight times and watch.

{% include bus-animation.html name="spi-ring" %}

That explains two strange things in every SPI driver:

- To **read** a byte, you must **send** a byte. Usually it is a dummy `0x00`.
- When you **write** a byte, something also comes back. Usually you throw it away.

It is also why there is only one function for both:

```cpp
uint8_t received = SPI.transfer(toSend);
```

### Clock modes

Both sides must agree on when a bit is read. There are two settings, so there are four modes:

- **CPOL**: does the clock rest low (0) or high (1)?
- **CPHA**: is the bit read on the first clock edge (0) or on the second (1)?

{% include bus-animation.html name="spi-modes" %}

You never choose the mode. The datasheet chooses it. Sometimes it says "mode 1", sometimes it says "CPHA = 1", and sometimes you only get a timing diagram. Then ask: where does the clock rest, and on which edge is the data stable?

With the wrong mode you often get values that are **almost** right, for example shifted by one bit. If you expect `0x03` and get `0x01` or `0x06`, check the mode first.

## Step 1: Select the device

There is no address in SPI. Each device has its own **CS** (chip select) wire, and low means selected. Three devices need three CS pins, and they share the other wires.

CS does one more job. When it falls, the chip knows that a **new command** starts. When it rises, the command is over. So one CS pulse is one transfer, and you must not let it go high in the middle.

> With more than one device on the bus, set **all** CS pins high before you talk to any of them. A floating CS can select a second chip, and then both will drive MISO.
{: .prompt-warning }

## Step 2: "Ping" the device

SPI has no ACK, so there is no real ping. But we can read a register when we already know the answer. In the MAX31856 datasheet, register `0x01` has the power-up value `0x03`.

{% include bus-animation.html name="spi-ping" %}

And what if a wire is broken?

{% include bus-animation.html name="spi-dead" %}

`SPI.transfer()` never fails. It can't, because nobody tells it. This is the big difference from I2C, and it decides how we will write `begin()`.

## Step 3: Send data

The MAX31856 has 16 registers. Each is 8 bits wide, and these are the ones we need:

| Read   | Write  | Register      | What it does                                  |
|:-------|:-------|:--------------|:----------------------------------------------|
| `0x00` | `0x80` | CR0           | Start a measurement, open-wire detection      |
| `0x01` | `0x81` | CR1           | Thermocouple type, averaging                  |
| `0x0C` to `0x0E` | - | Temperature | The result, 3 bytes, read only            |
| `0x0F` | -      | Fault status  | What is wrong with the thermocouple           |

There is no R/W bit like in I2C, so the chip uses the **top bit of the register number**: 0 is read and 1 is write. Many SPI chips do this, but some do it the other way round, so check your datasheet.

Here we set the thermocouple to type N. That is code `0x04`.

{% include bus-animation.html name="spi-write" %}

```cpp
SPI.beginTransaction(SPISettings(1000000, MSBFIRST, SPI_MODE1));
digitalWrite(CS_PIN, LOW);
SPI.transfer(0x01 | 0x80);  // register 1, write
SPI.transfer(0x04);         // type N
digitalWrite(CS_PIN, HIGH);
SPI.endTransaction();
```

`beginTransaction()` sets the speed, bit order and mode for **this** device. Another device on the same wires may need different settings, so do it for every transfer.

## Step 4: Receive data

The temperature needs three bytes. We could do three transfers, but the chip can do better. If CS stays low, it moves to the next register by itself.

{% include bus-animation.html name="spi-read" %}

```cpp
uint8_t b[3];
SPI.beginTransaction(SPISettings(1000000, MSBFIRST, SPI_MODE1));
digitalWrite(CS_PIN, LOW);
SPI.transfer(0x0C);                      // register 0x0C, read
for (int i = 0; i < 3; i++) {
  b[i] = SPI.transfer(0x00);             // dummy out, data in
}
digitalWrite(CS_PIN, HIGH);
SPI.endTransaction();
```

This is not only faster. If you read the three bytes separately, a new measurement can arrive in between, and you will join the high byte of the old value with the low byte of the new one.

## Step 5: Turn bytes into degrees

The result is a 19-bit signed number at the top of 24 bits, and one step is 0.0078125 °C. There is no 19-bit type in C++. The trick is to put the bytes at the **top** of a 32-bit number, so the sign bit lands in the right place, and then shift everything down.

{% include bus-animation.html name="spi-decode" %}

This trick works for any odd size: 12, 18, 20 or 24 bits. Shift up until the sign bit is on top, cast to a signed type, then shift down.

## Build the library

The plan is the same as for I2C. Layer 1 talks to the bus and Layer 2 talks about the chip.

### Layer 1: read and write registers

```cpp
void MAX31856::readRegisters(uint8_t reg, uint8_t *data, uint8_t count) {
  _bus.beginTransaction(SETTINGS);
  digitalWrite(_cs, LOW);
  _bus.transfer(reg);                // top bit 0 = read
  for (uint8_t i = 0; i < count; i++) {
    data[i] = _bus.transfer(0x00);   // send a dummy, keep the answer
  }
  digitalWrite(_cs, HIGH);
  _bus.endTransaction();
}
```

Compare it with the I2C version. It returns `void`, because there is no error it could report. So the checking has to happen in Layer 2.

### Layer 2: begin()

We write two settings and read them back. This proves that all four wires work in both directions.

```cpp
  // Change only the type bits and keep the rest
  uint8_t cr1 = (readRegister(REG_CR1) & ~CR1_TYPE_MASK) | (uint8_t)type;
  writeRegister(REG_CR0, CR0_OPEN_CIRCUIT);
  writeRegister(REG_CR1, cr1);

  // SPI has no ACK, so reading back is our ping
  if (readRegister(REG_CR0) != CR0_OPEN_CIRCUIT) return fail(Error::NoAnswer);
  if (readRegister(REG_CR1) != cr1) return fail(Error::NoAnswer);
```

Why not only check for `0x03`, like in Step 2? Because that is only true right after power-up. If only the MCU restarts, the chip still has the old setting.

### Layer 2: measure

A measurement takes about 0.15 s. We start it by setting the one-shot bit, and the chip clears that bit when it is ready.

```cpp
  uint32_t started = millis();
  while (readRegister(REG_CR0) != CR0_OPEN_CIRCUIT) {  // the one-shot bit clears itself
    if (millis() - started > 400) return fail(Error::Timeout);
    delay(5);
  }
```

Look at the condition. It would be shorter to check only the one-shot bit. But if the MISO wire breaks and reads all zeros, that bit also looks finished, and the library would happily report **0 °C**. On a soldering iron, that means the heater stays on. So I compare the whole register with the value I expect.

### The complete library

Each file has its own tab and download button. Put them in one folder called `MAX31856_demo`, open the `.ino` file and upload.

<div class="code-tabs" markdown="1">

```cpp
#pragma once
#include <Arduino.h>
#include <SPI.h>

class MAX31856 {
public:
  enum class Type : uint8_t { B, E, J, K, N, R, S, T };  // same order as the datasheet

  enum class Error : uint8_t {
    None,       // everything worked
    NoAnswer,   // the read-back did not match: wiring, mode or power
    Timeout,    // the conversion never finished
    Fault       // the chip reports a thermocouple fault, see faults()
  };

  explicit MAX31856(uint8_t csPin, SPIClass &bus = SPI);

  bool begin(Type type = Type::K);
  bool readCelsius(float &celsius);  // measures once, takes about 0.2 s
  uint8_t faults() const { return _faults; }
  Error lastError() const { return _error; }

private:
  void readRegisters(uint8_t reg, uint8_t *data, uint8_t count);
  uint8_t readRegister(uint8_t reg);
  void writeRegister(uint8_t reg, uint8_t value);
  bool fail(Error e);

  uint8_t _cs;
  SPIClass &_bus;
  uint8_t _faults = 0;
  Error _error = Error::None;
};
```
{: file="MAX31856.h" }

```cpp
#include "MAX31856.h"

// Register map, straight from the datasheet
static const uint8_t REG_CR0         = 0x00;
static const uint8_t REG_CR1         = 0x01;
static const uint8_t REG_TEMPERATURE = 0x0C;  // 0x0C, 0x0D, 0x0E
static const uint8_t REG_FAULTS      = 0x0F;
static const uint8_t WRITE_BIT       = 0x80;

static const uint8_t CR0_ONE_SHOT     = 0x40;  // bit 6, clears itself when done
static const uint8_t CR0_OPEN_CIRCUIT = 0x10;  // detect a broken thermocouple wire
static const uint8_t CR1_TYPE_MASK    = 0x0F;

static const float DEGREES_PER_STEP = 0.0078125f;

// 1 MHz (the chip allows 5 MHz), highest bit first, mode 1
static const SPISettings SETTINGS(1000000, MSBFIRST, SPI_MODE1);

MAX31856::MAX31856(uint8_t csPin, SPIClass &bus)
  : _cs(csPin), _bus(bus) {}

bool MAX31856::fail(Error e) {
  _error = e;
  return false;
}

// ---------- Layer 1: talk to the bus ----------

void MAX31856::readRegisters(uint8_t reg, uint8_t *data, uint8_t count) {
  _bus.beginTransaction(SETTINGS);
  digitalWrite(_cs, LOW);
  _bus.transfer(reg);                // top bit 0 = read
  for (uint8_t i = 0; i < count; i++) {
    data[i] = _bus.transfer(0x00);   // send a dummy, keep the answer
  }
  digitalWrite(_cs, HIGH);
  _bus.endTransaction();
}

uint8_t MAX31856::readRegister(uint8_t reg) {
  uint8_t value;
  readRegisters(reg, &value, 1);
  return value;
}

void MAX31856::writeRegister(uint8_t reg, uint8_t value) {
  _bus.beginTransaction(SETTINGS);
  digitalWrite(_cs, LOW);
  _bus.transfer(reg | WRITE_BIT);    // top bit 1 = write
  _bus.transfer(value);
  digitalWrite(_cs, HIGH);
  _bus.endTransaction();
}

// ---------- Layer 2: what this chip can do ----------

bool MAX31856::begin(Type type) {
  pinMode(_cs, OUTPUT);
  digitalWrite(_cs, HIGH);           // not selected yet
  _bus.begin();

  // Change only the type bits and keep the rest
  uint8_t cr1 = (readRegister(REG_CR1) & ~CR1_TYPE_MASK) | (uint8_t)type;
  writeRegister(REG_CR0, CR0_OPEN_CIRCUIT);
  writeRegister(REG_CR1, cr1);

  // SPI has no ACK, so reading back is our ping
  if (readRegister(REG_CR0) != CR0_OPEN_CIRCUIT) return fail(Error::NoAnswer);
  if (readRegister(REG_CR1) != cr1) return fail(Error::NoAnswer);

  _error = Error::None;
  return true;
}

bool MAX31856::readCelsius(float &celsius) {
  writeRegister(REG_CR0, CR0_OPEN_CIRCUIT | CR0_ONE_SHOT);

  uint32_t started = millis();
  while (readRegister(REG_CR0) != CR0_OPEN_CIRCUIT) {  // the one-shot bit clears itself
    if (millis() - started > 400) return fail(Error::Timeout);
    delay(5);
  }

  uint8_t b[3];
  readRegisters(REG_TEMPERATURE, b, 3);
  _faults = readRegister(REG_FAULTS);
  if (_faults) return fail(Error::Fault);

  uint32_t joined = ((uint32_t)b[0] << 24) | ((uint32_t)b[1] << 16) | ((uint32_t)b[2] << 8);
  int32_t steps = (int32_t)joined >> 13;
  celsius = steps * DEGREES_PER_STEP;
  _error = Error::None;
  return true;
}
```
{: file="MAX31856.cpp" }

```cpp
#include <SPI.h>
#include "MAX31856.h"

const uint8_t CS_PIN = 5;
MAX31856 thermocouple(CS_PIN);

void setup() {
  Serial.begin(115200);
  while (!thermocouple.begin(MAX31856::Type::N)) {
    Serial.println("MAX31856 does not answer, check the wiring");
    delay(1000);
  }
  Serial.println("MAX31856 found");
}

void loop() {
  float celsius;
  if (thermocouple.readCelsius(celsius)) {
    Serial.print(celsius);
    Serial.println(" C");
  } else if (thermocouple.lastError() == MAX31856::Error::Fault) {
    Serial.print("Thermocouple fault, bits 0b");
    Serial.println(thermocouple.faults(), BIN);
  } else {
    Serial.println("No answer from the chip");
  }
  delay(1000);
}
```
{: file="MAX31856_demo.ino" }

</div>

Change `Type::N` to match your thermocouple. Most cheap ones are type K.

## No device? Test with one wire

Connect **MOSI directly to MISO**. Now the MCU talks to itself, and every byte you send must come back:

```cpp
SPI.beginTransaction(SPISettings(1000000, MSBFIRST, SPI_MODE1));
uint8_t back = SPI.transfer(0xA5);
SPI.endTransaction();
Serial.println(back == 0xA5 ? "SPI pins OK" : "Wrong pins or wiring");
```

This is a good first test on every new board. It proves your pins and your SPI setup before the device gets involved. It does not test CS or the mode.

## Now do it for your own device

Answer these questions from the datasheet first:

| # | Question                          | Where to look                | MAX31856 answer            |
|:--|:----------------------------------|:-----------------------------|:---------------------------|
| 1 | Which SPI mode?                   | "Serial interface", timing diagram | CPHA = 1, so mode 1 or 3 |
| 2 | What is the maximum clock?        | "AC characteristics"         | 5 MHz                      |
| 3 | Highest or lowest bit first?      | Timing diagram               | Highest (MSB)              |
| 4 | How do I say read or write?       | "Register map"               | Top bit, 1 = write         |
| 5 | Does it move to the next register by itself? | "Multiple byte" or "burst" | Yes, while CS is low |
| 6 | Which register has a known value? | "ID" or "default" column     | `0x01` is `0x03` at power-up |
| 7 | Where is the result, and in what format? | "Data format"         | `0x0C`, 19-bit signed, at the top |
| 8 | How long does a measurement take? | "Conversion time"            | Up to 155 ms (60 Hz) or 185 ms (50 Hz) |

Then write the code in this order, and test after every step:

1. **Loopback.** MOSI to MISO, to test your pins.
2. **Read a known register.** Don't continue until this number is right. Start slowly, at 1 MHz or less.
3. **Write and read back.** Now both directions work.
4. **`begin()`.** Put the check inside, plus any setup.
5. **The measurement.** First print the raw hex bytes, then convert them.

A starting point for most register-based SPI devices:

```cpp
#include <SPI.h>

class MyDevice {
public:
  explicit MyDevice(uint8_t csPin, SPIClass &bus = SPI) : _cs(csPin), _bus(bus) {}

  bool begin() {
    pinMode(_cs, OUTPUT);
    digitalWrite(_cs, HIGH);
    _bus.begin();
    uint8_t id;
    readRegisters(REG_ID, &id, 1);
    return id == EXPECTED_ID;
  }

  // Layer 2: add your own functions here

private:
  static const uint8_t REG_ID      = 0x00;  // TODO: from the datasheet
  static const uint8_t EXPECTED_ID = 0x00;  // TODO: not 0x00 or 0xFF, a dead bus reads those
  static const uint8_t READ_FLAG   = 0x00;  // TODO: many chips use 0x80 for read
  static const uint8_t WRITE_FLAG  = 0x80;  // TODO: and 0x00 for write

  SPISettings settings() { return SPISettings(1000000, MSBFIRST, SPI_MODE0); }  // TODO: mode

  void writeRegister(uint8_t reg, uint8_t value) {
    _bus.beginTransaction(settings());
    digitalWrite(_cs, LOW);
    _bus.transfer(reg | WRITE_FLAG);
    _bus.transfer(value);
    digitalWrite(_cs, HIGH);
    _bus.endTransaction();
  }

  void readRegisters(uint8_t reg, uint8_t *data, uint8_t count) {
    _bus.beginTransaction(settings());
    digitalWrite(_cs, LOW);
    _bus.transfer(reg | READ_FLAG);
    for (uint8_t i = 0; i < count; i++) data[i] = _bus.transfer(0x00);
    digitalWrite(_cs, HIGH);
    _bus.endTransaction();
  }

  uint8_t _cs;
  SPIClass &_bus;
};
```
{: file="MyDevice.h" }

## When it does not work

| What you see                        | Likely reason                                                   |
|:------------------------------------|:----------------------------------------------------------------|
| Always `0x00` or `0xFF`             | MISO not connected, no power, wrong CS pin, or MOSI and MISO swapped |
| Values shifted by one bit           | Wrong SPI mode                                                  |
| Right at 1 MHz, wrong at 8 MHz      | Clock too fast for the chip or for your wires                   |
| Works alone, fails with a second device | The other CS is not high, or you skipped `beginTransaction()` |
| Reads work, writes do nothing       | Wrong read/write bit, or that register is read-only             |
| First byte is always rubbish        | Normal. It came back while you were sending the register number |

## I2C or SPI?

- Few pins, slow sensors, many devices: **I2C**.
- Displays, SD cards, flash, fast ADCs: **SPI**.
- My [BEEWATCH]({% post_url 2025-02-13-BEEWATCH-MK2-Part1 %}) uses both: the MPU6050 motion sensor is on I2C and the round display is on SPI.
- If a chip offers both, start with I2C for the easy wiring, and change if you need speed.

## What it leaves out

The animations show one device with clean signals, and the timing is not to scale. Some displays use only one data wire, and flash chips can use two or four data wires at once (dual and quad SPI). The exchange works the same way, but the datasheet of the chip decides the details.

## Summary

- CS low, exchange bytes, CS high. That is one transfer.
- Every byte out brings one byte in, so reading needs dummy bytes.
- There is no ACK. Read back a value you know, or you know nothing.
- The mode, the read/write bit and the data format all come from the datasheet.

## References

- [MAX31856 datasheet](https://www.analog.com/media/en/technical-documentation/data-sheets/MAX31856.pdf), Analog Devices
- [Arduino SPI reference](https://docs.arduino.cc/language-reference/en/functions/communication/SPI/)
