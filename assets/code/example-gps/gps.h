#pragma once
#include <Arduino.h>

// Reads NMEA sentences ($GNGGA) from a GNSS module on a UART.
class Gps {
 public:
  Gps(HardwareSerial &port, int rx, int tx) : port_(port), rx_(rx), tx_(tx) {}

  void begin(uint32_t baud);
  void update();  // call often from loop()

  bool hasFix() const { return fix_; }
  double lat() const { return lat_; }
  double lon() const { return lon_; }
  int sats() const { return sats_; }

 private:
  void parse(const String &line);

  HardwareSerial &port_;
  int rx_, tx_;
  String line_;
  bool fix_ = false;
  double lat_ = 0, lon_ = 0;
  int sats_ = 0;
};
