/* The Examples page: real kinds of failure, what BlackBox records, and what it tells you.
   Each recording is illustrative, built from BlackBox's documented behaviour (dips over 10 %
   are flagged, serial lines with error words are flagged, heartbeats time out after 2 s, current
   resolves to 0.25 mA) and the real messages those boards print. Times are seconds. */

export type AnalogLane = { kind: "analog"; name: string; lead: string; color: string; unit: "V" | "A"; min: number; max: number; at: (t: number) => number };
export type DigitalLane = { kind: "digital"; name: string; lead: string; color: string; segments: { from: number; to: number; level: 0 | 1 | "busy" }[] };
export type Lane = AnalogLane | DigitalLane;
export type SerialLine = { t: number; text: string; flag?: boolean };
export type Beat = { t: number; title: string; caption: string; flag?: boolean };
export type Hookup = { lead: string; color: string; to: string };

export type Example = {
  id: string;
  short: string;
  found: string;
  title: string;
  board: string;
  hookup: Hookup[];
  duration: number;
  start: number;
  lanes: Lane[];
  serial: SerialLine[];
  beats: Beat[];
  verdict: string;
  fix: string;
};

/* The harness colours, as printed on the leads. */
export const LEAD = {
  RAIL1: "#ef4444",
  RAIL2: "#f97316",
  TX: "#22c55e",
  G1: "#8b5cf6",
  G2: "#a3a3a3",
  G3: "#c08457",
  G4: "#ec4899",
  GND: "#3f3f46",
  POWER: "#60a5fa",
} as const;

/* Piecewise-linear through [t, value] points. */
const line = (pts: [number, number][]) => (t: number) => {
  if (t <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    const [t1, v1] = pts[i];
    if (t <= t1) {
      const [t0, v0] = pts[i - 1];
      return v0 + ((v1 - v0) * (t - t0)) / (t1 - t0);
    }
  }
  return pts[pts.length - 1][1];
};
const ripple = (amp: number, f: number) => (t: number) => amp * (Math.sin(t * f * 6.283) * 0.6 + Math.sin(t * f * 2.7 * 6.283 + 1.3) * 0.4);
/* Square bursts of `amp` between from and to. */
const bursts = (from: number, to: number, period: number, duty: number, amp: number) => (t: number) =>
  t >= from && t < to && ((t - from) % period) / period < duty ? amp : 0;
const sum = (...fs: ((t: number) => number)[]) => (t: number) => fs.reduce((s, f) => s + f(t), 0);

const GROUND: Hookup = { lead: "GND", color: LEAD.GND, to: "a ground pin" };

export const EXAMPLES: Example[] = [
  {
    id: "esp32-wifi",
    found: "The 3.3 V rail browns out every time the radio transmits.",
    short: "ESP32 resets on Wi-Fi",
    title: "My ESP32 resets every time it connects to Wi-Fi.",
    board: "An ESP32 dev board that reads a sensor, then joins Wi-Fi to send it. It never gets as far as sending.",
    hookup: [
      { lead: "RAIL1", color: LEAD.RAIL1, to: "the 3V3 pin" },
      { lead: "RAIL2", color: LEAD.RAIL2, to: "the 5V pin" },
      { lead: "TX", color: LEAD.TX, to: "TX0, the pin the ESP32 prints its log on" },
      GROUND,
      { lead: "PWR THRU", color: LEAD.POWER, to: "feed the board's 5 V through BlackBox, so it can measure current" },
    ],
    duration: 3,
    start: 0.6,
    lanes: [
      {
        kind: "analog", name: "3.3 V rail", lead: "RAIL1", color: LEAD.RAIL1, unit: "V", min: 2.2, max: 3.5,
        at: sum(line([[0, 3.3], [1.2, 3.3], [1.21, 3.12], [1.3, 3.02], [1.31, 2.41], [1.314, 3.28], [3, 3.3]]), bursts(1.2, 1.3, 0.012, 0.45, -0.2), ripple(0.006, 11)),
      },
      {
        kind: "analog", name: "5 V rail", lead: "RAIL2", color: LEAD.RAIL2, unit: "V", min: 4.4, max: 5.1,
        at: sum(line([[0, 4.96], [1.2, 4.96], [1.21, 4.8], [1.31, 4.62], [1.316, 4.97], [3, 4.97]]), bursts(1.2, 1.3, 0.012, 0.45, -0.1), ripple(0.008, 9)),
      },
      {
        kind: "analog", name: "Current", lead: "PWR THRU", color: LEAD.POWER, unit: "A", min: 0, max: 0.55,
        at: sum(line([[0, 0.08], [1.2, 0.08], [1.205, 0.22], [1.31, 0.22], [1.312, 0.03], [1.45, 0.03], [1.46, 0.09], [3, 0.09]]), bursts(1.2, 1.31, 0.012, 0.45, 0.24), ripple(0.004, 13)),
      },
    ],
    serial: [
      { t: 0.2, text: "sensor: 21.4 C" },
      { t: 1.18, text: "Connecting to WiFi..." },
      { t: 1.31, text: "Brownout detector was triggered", flag: true },
      { t: 1.45, text: "rst:0xf (BROWNOUT_RST),boot:0x13 (SPI_FAST_FLASH_BOOT)" },
      { t: 2.3, text: "sensor: 21.4 C" },
      { t: 2.95, text: "Connecting to WiFi..." },
    ],
    beats: [
      { t: 0.6, title: "Running fine", caption: "Idling at about 80 mA. Both rails are steady." },
      { t: 1.2, title: "Wi-Fi switches on", caption: "The radio starts transmitting, and the current jumps to over 400 mA in short bursts." },
      { t: 1.31, title: "3.3 V dips to 2.4 V", caption: "Each burst drags the 3.3 V rail down. At 2.4 V the ESP32's brownout detector trips. BlackBox flags the dip and the serial line.", flag: true },
      { t: 1.45, title: "It reboots", caption: "The log shows why: BROWNOUT_RST. Then it tries Wi-Fi again, and the loop repeats.", flag: true },
    ],
    verdict: "Not your code. The board's 3.3 V supply can't keep up with the Wi-Fi radio's current bursts, so the chip browns out and restarts.",
    fix: "Add a large capacitor (470 µF or more) across 3.3 V and ground near the ESP32, or use a regulator rated for at least 500 mA.",
  },
  {
    id: "pi-heater",
    found: "The heater starves the Pi's 5 V supply, and the SD card gives out.",
    short: "Raspberry Pi dies overnight",
    title: "My Raspberry Pi weather station dies overnight.",
    board: "A Raspberry Pi logs temperature and humidity. When it gets damp, it switches on a small heater that shares the Pi's power supply.",
    hookup: [
      { lead: "RAIL1", color: LEAD.RAIL1, to: "a 5V pin (pin 2)" },
      { lead: "TX", color: LEAD.TX, to: "GPIO14 (pin 8), with the serial console turned on" },
      { lead: "G1", color: LEAD.G1, to: "the GPIO that switches the heater" },
      GROUND,
      { lead: "PWR THRU", color: LEAD.POWER, to: "feed the Pi's 5 V supply through BlackBox" },
    ],
    duration: 21,
    start: 2,
    lanes: [
      {
        kind: "analog", name: "5 V rail", lead: "RAIL1", color: LEAD.RAIL1, unit: "V", min: 4.3, max: 5.2,
        at: sum(line([[0, 5.08], [4, 5.08], [4.04, 4.55], [19, 4.56], [19.04, 4.98], [21, 4.98]]), ripple(0.01, 3)),
      },
      {
        kind: "analog", name: "Current", lead: "PWR THRU", color: LEAD.POWER, unit: "A", min: 0, max: 3,
        at: sum(line([[0, 0.9], [4, 0.9], [4.03, 2.4], [9, 2.35], [19, 2.3], [19.03, 0.35], [21, 0.55]]), ripple(0.03, 2)),
      },
      { kind: "digital", name: "Heater on", lead: "G1", color: LEAD.G1, segments: [{ from: 0, to: 4, level: 0 }, { from: 4, to: 19, level: 1 }, { from: 19, to: 21, level: 0 }] },
    ],
    serial: [
      { t: 1, text: "weather: 4.1 C, humidity 93%" },
      { t: 3.9, text: "weather: humidity high, heater on" },
      { t: 4.04, text: "hwmon hwmon1: Undervoltage detected!" },
      { t: 6.5, text: "mmc0: timeout waiting for hardware interrupt." },
      { t: 8, text: "EXT4-fs error (device mmcblk0p2): reading directory lblock 0", flag: true },
      { t: 9, text: "Kernel panic - not syncing: Attempted to kill init!", flag: true },
      { t: 19.2, text: "Booting Linux on physical CPU 0x0000000000 [0x410fd083]" },
    ],
    beats: [
      { t: 2, title: "Running fine", caption: "The Pi draws about 0.9 A from a steady 5 V." },
      { t: 4, title: "The heater turns on", caption: "G1, the heater's control pin, goes high. The current jumps from 0.9 A to 2.4 A." },
      { t: 4.04, title: "5 V sags to 4.55 V", caption: "The supply can't hold 5 V under the extra load. BlackBox flags the dip, and Linux logs its own undervoltage warning.", flag: true },
      { t: 8, title: "The SD card fails", caption: "Running starved, the SD card stops answering. A filesystem error, then a kernel panic.", flag: true },
      { t: 19, title: "The watchdog reboots it", caption: "The watchdog restarts the Pi. The heater pin resets low, the current drops, and the cycle waits for the next damp night." },
    ],
    verdict: "The heater and the Pi share a power supply that can't feed both. The crash looks like a software or SD card problem, but it starts with the power.",
    fix: "Power the heater from its own supply, or use a 5 V supply rated for 3 A or more.",
  },
  {
    id: "robot-motors",
    found: "The motors' start-up surge pulls the Arduino's 5 V down for 6 ms.",
    short: "Robot resets when motors start",
    title: "My robot's Arduino resets every time the motors start.",
    board: "An Arduino drives two motors. The motors and the Arduino share one battery.",
    hookup: [
      { lead: "RAIL1", color: LEAD.RAIL1, to: "the Arduino's 5V pin" },
      { lead: "RAIL2", color: LEAD.RAIL2, to: "the battery's positive terminal" },
      { lead: "TX", color: LEAD.TX, to: "the Arduino's TX pin (pin 1)" },
      { lead: "G1", color: LEAD.G1, to: "the pin that enables the motor driver" },
      GROUND,
      { lead: "PWR THRU", color: LEAD.POWER, to: "run the battery through BlackBox" },
    ],
    duration: 3.2,
    start: 0.5,
    lanes: [
      {
        kind: "analog", name: "Arduino 5 V", lead: "RAIL1", color: LEAD.RAIL1, unit: "V", min: 2, max: 5.4,
        at: sum(line([[0, 5], [1, 5], [1.002, 2.6], [1.008, 2.6], [1.012, 4.8], [1.03, 5], [2.5, 5], [2.502, 2.6], [2.508, 2.6], [2.512, 4.8], [2.53, 5], [3.2, 5]]), ripple(0.008, 9)),
      },
      {
        kind: "analog", name: "Battery", lead: "RAIL2", color: LEAD.RAIL2, unit: "V", min: 4, max: 8,
        at: sum(line([[0, 7.6], [1, 7.6], [1.001, 4.9], [1.007, 5.2], [1.01, 7.5], [2.5, 7.6], [2.501, 4.9], [2.507, 5.2], [2.51, 7.5], [3.2, 7.6]]), ripple(0.02, 7)),
      },
      {
        kind: "analog", name: "Current", lead: "PWR THRU", color: LEAD.POWER, unit: "A", min: 0, max: 4.5,
        at: sum(line([[0, 0.15], [1, 0.15], [1.001, 4.1], [1.006, 3.9], [1.008, 0.08], [1.8, 0.08], [1.9, 0.15], [2.5, 0.15], [2.501, 4.1], [2.506, 3.9], [2.508, 0.08], [3.2, 0.1]]), ripple(0.01, 11)),
      },
      { kind: "digital", name: "Motors on", lead: "G1", color: LEAD.G1, segments: [{ from: 0, to: 1, level: 0 }, { from: 1, to: 1.008, level: 1 }, { from: 1.008, to: 2.5, level: 0 }, { from: 2.5, to: 2.508, level: 1 }, { from: 2.508, to: 3.2, level: 0 }] },
    ],
    serial: [
      { t: 0.2, text: "Robot ready" },
      { t: 0.95, text: "Drive forward" },
      { t: 1.9, text: "Robot ready" },
      { t: 2.45, text: "Drive forward" },
    ],
    beats: [
      { t: 0.5, title: "Waiting to drive", caption: "The Arduino idles on a steady 5 V. The battery reads 7.6 V." },
      { t: 1, title: "The motors start", caption: "G1 goes high and the motors pull 4 A at start-up. The battery sags to 4.9 V." },
      { t: 1.002, title: "5 V collapses for 6 ms", caption: "The Arduino's 5 V falls to 2.6 V for about 6 ms. Too fast for a multimeter, long enough to reset the chip. BlackBox flags it.", flag: true },
      { t: 1.9, title: "It starts over", caption: "\"Robot ready\" again: the Arduino rebooted, and its motor pin went low. At 2.5 s it tries to drive, and the same thing happens.", flag: true },
    ],
    verdict: "The motors' start-up surge drags the shared battery down, and the Arduino's 5 V goes with it for a few milliseconds.",
    fix: "Power the motors from their own battery, or add a large capacitor (1,000 µF or more) at the motor driver to cover the start-up surge.",
  },
  {
    id: "i2c-hang",
    found: "Power was fine. A sensor is holding the I2C bus.",
    short: "Board freezes, no error",
    title: "My board freezes after a few hours. No error, no reset, nothing.",
    board: "A sensor logger reads a temperature sensor over I2C, blinks an LED every loop, and prints a line. After about three hours it just stops.",
    hookup: [
      { lead: "RAIL1", color: LEAD.RAIL1, to: "the 3.3 V pin" },
      { lead: "TX", color: LEAD.TX, to: "the debug serial TX pin" },
      { lead: "G2", color: LEAD.G2, to: "the LED that blinks every loop (a heartbeat)" },
      { lead: "G3", color: LEAD.G3, to: "the I2C clock line, SCL" },
      { lead: "G4", color: LEAD.G4, to: "the I2C data line, SDA" },
      GROUND,
      { lead: "PWR THRU", color: LEAD.POWER, to: "power the board through BlackBox" },
    ],
    duration: 5,
    start: 1,
    lanes: [
      { kind: "analog", name: "3.3 V rail", lead: "RAIL1", color: LEAD.RAIL1, unit: "V", min: 3, max: 3.5, at: sum(() => 3.3, ripple(0.004, 7)) },
      {
        kind: "analog", name: "Current", lead: "PWR THRU", color: LEAD.POWER, unit: "A", min: 0, max: 0.08,
        at: sum(line([[0, 0.042], [2, 0.042], [2.003, 0.046], [5, 0.046]]), bursts(0, 2, 0.5, 0.01, 0.006), ripple(0.0006, 5)),
      },
      {
        kind: "digital", name: "Heartbeat", lead: "G2", color: LEAD.G2,
        segments: [{ from: 0, to: 0.5, level: 1 }, { from: 0.5, to: 1, level: 0 }, { from: 1, to: 1.5, level: 1 }, { from: 1.5, to: 2, level: 0 }, { from: 2, to: 5, level: 1 }],
      },
      {
        kind: "digital", name: "I2C clock", lead: "G3", color: LEAD.G3,
        segments: [{ from: 0, to: 0.004, level: "busy" }, { from: 0.004, to: 0.5, level: 1 }, { from: 0.5, to: 0.504, level: "busy" }, { from: 0.504, to: 1, level: 1 }, { from: 1, to: 1.004, level: "busy" }, { from: 1.004, to: 1.5, level: 1 }, { from: 1.5, to: 1.504, level: "busy" }, { from: 1.504, to: 2, level: 1 }, { from: 2, to: 2.0025, level: "busy" }, { from: 2.0025, to: 5, level: 1 }],
      },
      {
        kind: "digital", name: "I2C data", lead: "G4", color: LEAD.G4,
        segments: [{ from: 0, to: 0.004, level: "busy" }, { from: 0.004, to: 0.5, level: 1 }, { from: 0.5, to: 0.504, level: "busy" }, { from: 0.504, to: 1, level: 1 }, { from: 1, to: 1.004, level: "busy" }, { from: 1.004, to: 1.5, level: 1 }, { from: 1.5, to: 1.504, level: "busy" }, { from: 1.504, to: 2, level: 1 }, { from: 2, to: 2.0025, level: "busy" }, { from: 2.0025, to: 5, level: 0 }],
      },
    ],
    serial: [
      { t: 0.01, text: "t=10808s temp=21.3C" },
      { t: 0.51, text: "t=10808s temp=21.3C" },
      { t: 1.01, text: "t=10809s temp=21.4C" },
      { t: 1.51, text: "t=10809s temp=21.4C" },
    ],
    beats: [
      { t: 1, title: "Running fine", caption: "Every loop it blinks the heartbeat (G2), reads the sensor over I2C (G3 and G4) and prints a line." },
      { t: 2, title: "A sensor read never finishes", caption: "The clock stops and the data line stays low: the sensor is holding the I2C bus. No more lines, no more blinks." },
      { t: 4, title: "Heartbeat stopped", caption: "Two seconds without a blink, so BlackBox flags it. Power and current never moved: this is a software hang, not a power problem.", flag: true },
    ],
    verdict: "Power was fine the whole time. The firmware is stuck waiting on an I2C sensor that's holding the data line low.",
    fix: "Give the I2C read a timeout, and free the bus by toggling the clock line nine times when the data line is stuck low.",
  },
  {
    id: "battery-drain",
    found: "An error path leaves the sensor on, so the board never sleeps.",
    short: "Battery flat in days",
    title: "It should run for months on a battery. It's flat in under two weeks.",
    board: "A battery sensor node wakes every 10 seconds, switches its sensor on, takes a reading, switches it off and sleeps.",
    hookup: [
      { lead: "PWR THRU", color: LEAD.POWER, to: "run the battery through BlackBox, so it measures every milliamp" },
      { lead: "RAIL1", color: LEAD.RAIL1, to: "the battery's positive terminal" },
      { lead: "TX", color: LEAD.TX, to: "the debug serial TX pin" },
      { lead: "G1", color: LEAD.G1, to: "the pin that switches the sensor's power" },
      GROUND,
    ],
    duration: 30,
    start: 1,
    lanes: [
      {
        kind: "analog", name: "Current", lead: "PWR THRU", color: LEAD.POWER, unit: "A", min: 0, max: 0.05,
        at: line([[0, 0.0001], [2, 0.0001], [2.01, 0.04], [2.3, 0.04], [2.31, 0.0001], [12, 0.0001], [12.01, 0.04], [12.5, 0.04], [12.51, 0.0062], [22, 0.0062], [22.01, 0.046], [22.3, 0.046], [22.31, 0.0062], [30, 0.0062]]),
      },
      {
        kind: "analog", name: "Battery", lead: "RAIL1", color: LEAD.RAIL1, unit: "V", min: 3.6, max: 4.1,
        at: sum(line([[0, 3.95], [2, 3.95], [2.01, 3.93], [2.3, 3.93], [2.31, 3.95], [12, 3.95], [12.01, 3.93], [12.5, 3.93], [12.51, 3.945], [30, 3.944]]), ripple(0.002, 3)),
      },
      { kind: "digital", name: "Sensor power", lead: "G1", color: LEAD.G1, segments: [{ from: 0, to: 2, level: 0 }, { from: 2, to: 2.3, level: 1 }, { from: 2.3, to: 12, level: 0 }, { from: 12, to: 30, level: 1 }] },
    ],
    serial: [
      { t: 2.3, text: "read 21.4C, sleeping 10s" },
      { t: 12.5, text: "error: sensor timeout, sleeping 10s", flag: true },
      { t: 22.3, text: "read 21.6C, sleeping 10s" },
    ],
    beats: [
      { t: 1, title: "Asleep", caption: "Almost no current: below BlackBox's 0.25 mA resolution. Exactly what you want." },
      { t: 2, title: "A normal wake-up", caption: "It switches the sensor on (G1), reads it, switches it off and goes back to sleep." },
      { t: 12.5, title: "A failed read", caption: "The sensor times out. The error path goes back to sleep without switching the sensor off: G1 stays high.", flag: true },
      { t: 14, title: "It never really sleeps again", caption: "Between wake-ups it now draws 6.2 mA instead of almost nothing. A 2,000 mAh battery lasts about 13 days, not months.", flag: true },
    ],
    verdict: "One error path leaves the sensor powered, so after the first failed read the board never really sleeps.",
    fix: "Switch the sensor off on every way out of the read, including errors.",
  },
];
