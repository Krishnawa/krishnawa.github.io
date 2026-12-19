// Example: print the position from the GNSS module once a second.
// Replace these files with your own code.
#include "gps.h"

Gps gps(Serial1, /* rx */ 18, /* tx */ 17);

void setup() {
  Serial.begin(115200);
  gps.begin(115200);
}

void loop() {
  gps.update();

  static uint32_t last = 0;
  if (millis() - last >= 1000) {
    last = millis();
    if (gps.hasFix()) {
      Serial.printf("lat %.6f  lon %.6f  sats %d\n", gps.lat(), gps.lon(), gps.sats());
    } else {
      Serial.println("waiting for a fix...");
    }
  }
}
