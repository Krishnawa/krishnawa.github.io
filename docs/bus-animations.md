# Bus animations

Step-by-step animations of a data bus: the wires, the bits, the waveform and the conversation
between the MCU and the device. Used in the posts `_posts/2026-12-23-How-I2C-Works.md` and
`_posts/2026-12-23-How-SPI-Works.md`.

```liquid
{% include bus-animation.html name="i2c-ping" %}
```

Use it as many times as you like in one post.

## Every name

| Name | What it shows |
| --- | --- |
| `i2c-start-stop` | START, three bits, STOP |
| `i2c-ping` | Address 0x48 with two devices on the bus, answered with an ACK |
| `i2c-nack` | Address 0x49, where nobody answers |
| `i2c-scan` | A scanner that pings every address |
| `i2c-write` | Writing two bytes to a register |
| `i2c-read` | Reading two bytes, with the repeated START |
| `i2c-decode` | Slider: two TMP102 bytes to degrees |
| `i2c-pullup` | Sliders: pull-up and capacitance against the rise time limits |
| `spi-ring` | Two shift registers that swap a byte |
| `spi-modes` | The four clock modes |
| `spi-ping` | Reading a register with a known value |
| `spi-dead` | The same read with a broken MISO wire |
| `spi-write` | Writing one register |
| `spi-read` | Reading three bytes in one transfer |
| `spi-decode` | Slider: three MAX31856 bytes to degrees |

## The files

| File | What it does |
| --- | --- |
| `_includes/bus-animation.html` | Loads the CSS and JS and places one animation |
| `assets/js/bus-animation.js` | The player: draws everything and runs the buttons. The same for every protocol |
| `assets/js/bus-animation-i2c.js` | The I2C transfers, with their captions |
| `assets/js/bus-animation-spi.js` | The SPI transfers, with their captions |
| `assets/css/bus-animation.css` | Colours and sizes, light and dark mode from Chirpy's variables |

## Change it

- **A caption or a value:** edit the `text` or the number in `bus-animation-i2c.js` or
  `bus-animation-spi.js`. The waveform and the bits follow by themselves.
- **A new transfer:** copy one `B.scenarios['…']` block, give it a new name and change its steps.
- **A new protocol (CAN, RS485…):** make `assets/js/bus-animation-can.js` and start its names with
  `can-`. The include loads the file by that first word.
- `i2c-decode`, `i2c-pullup` and `spi-decode` have sliders with fixed ids, so use each of those once
  per page.
