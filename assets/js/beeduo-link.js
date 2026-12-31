// beeduo-link.js: the small extras of the BeeDuo-Link post. The device itself is in
// assets/js/beeduo-link/. See docs/beeduo-link.md.
{
  // After a click on the device, the arrow keys turn its knob.
  document.getElementById("device").addEventListener("click", () => {
    document.getElementById("knob").focus({ preventScroll: true });
  });

  // ---------- The CAN message you can change ----------
  // An engine sends its speed in steps of 0.125 rpm, as two bytes with the small one first.
  const rpm = document.getElementById("rpm");
  const hex = (number) => number.toString(16).toUpperCase().padStart(2, "0");

  function showMessage() {
    const steps = Math.round(rpm.value / 0.125);
    const low = steps % 256;
    const high = Math.floor(steps / 256);
    const bytes = [255, 255, 165, low, high, 255, 255, 255];
    document.getElementById("speed-text").textContent = rpm.value + " rpm";
    document.getElementById("bytes").innerHTML = bytes
      .map((byte, i) => `<span class="hex${i === 3 || i === 4 ? " used" : ""}">${hex(byte)}</span>`).join("");
    document.getElementById("sum").textContent =
      `${hex(high)} ${hex(low)} in hex is ${steps}. ${steps} × 0.125 = ${rpm.value} rpm.`;
  }
  rpm.addEventListener("input", showMessage);
  showMessage();

  // ---------- The 3D view ----------
  // three.js is 600 KB, so it is only downloaded when the reader gets close to the 3D view.
  const viewer = document.getElementById("exploded");
  const load = (file, then) => {
    const script = document.createElement("script");
    script.src = viewer.dataset.scripts + file;
    script.onload = then;
    script.onerror = () => { viewer.textContent = "The 3D view could not be loaded."; };
    document.head.append(script);
  };
  new IntersectionObserver((entries, observer) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    load("three.js", () => load("exploded.js"));
  }, { rootMargin: "800px" }).observe(viewer);
}
