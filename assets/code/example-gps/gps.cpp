#include "gps.h"

void Gps::begin(uint32_t baud) {
  port_.begin(baud, SERIAL_8N1, rx_, tx_);
}

void Gps::update() {
  while (port_.available()) {
    char c = port_.read();
    if (c == '\n') {
      parse(line_);
      line_ = "";
    } else if (c != '\r') {
      line_ += c;
    }
  }
}

// ddmm.mmmm -> degrees
static double toDegrees(const String &v, const String &hemi) {
  double raw = v.toDouble();
  int deg = int(raw / 100);
  double d = deg + (raw - deg * 100) / 60.0;
  return (hemi == "S" || hemi == "W") ? -d : d;
}

void Gps::parse(const String &line) {
  if (!line.startsWith("$GNGGA")) return;

  String f[15];
  int n = 0, start = 0;
  for (int i = 0; i <= (int)line.length() && n < 15; i++) {
    if (i == (int)line.length() || line[i] == ',') {
      f[n++] = line.substring(start, i);
      start = i + 1;
    }
  }

  fix_ = f[6].toInt() > 0;
  if (fix_) {
    lat_ = toDegrees(f[2], f[3]);
    lon_ = toDegrees(f[4], f[5]);
  }
  sats_ = f[7].toInt();
}
