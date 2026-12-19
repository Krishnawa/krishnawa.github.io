---
title: Code blocks example
date: 2026-12-19 10:00:00 +0530
categories: [Notes]
tags: [example]
---

A folder with three files, so there are tabs under the code:

{% include code.html folder="assets/code/example-gps" title="GPS test firmware" %}

The same folder, but only two files, in the order given:

{% include code.html folder="assets/code/example-gps" files="gps.h, gps.cpp" %}

One file, so no tabs:

{% include code.html file="assets/code/example-gps/gps.h" %}
