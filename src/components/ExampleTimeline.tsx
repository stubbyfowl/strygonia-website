import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import type { AnalogLane, DigitalLane, Example } from "@/constants/examples";

/* One example's recording, the way the BlackBox app shows it: every lead on one clock, a
   playhead you drag (or play), the serial log up to that moment, and one sentence saying
   what's happening. Built to be read by someone who has never used a scope. */

const BODY = "var(--ark-body)";
const MONO = "var(--ark-mono)";
const W = 1000;
const ANALOG_H = 64;
const DIGITAL_H = 26;
const SAMPLES = 1500;

const fmtTime = (t: number, duration: number) => `${t.toFixed(duration > 10 ? 1 : duration > 2 ? 2 : 3)} s`;

function fmtValue(lane: AnalogLane, v: number) {
  if (lane.unit === "V") return `${v.toFixed(2)} V`;
  if (v >= 1) return `${v.toFixed(2)} A`;
  const ma = v * 1000;
  return ma < 0.25 ? "under 0.25 mA" : `${ma.toFixed(ma < 10 ? 1 : 0)} mA`;
}

function analogPath(lane: AnalogLane, duration: number) {
  const pts: string[] = [];
  for (let i = 0; i <= SAMPLES; i++) {
    const t = (i / SAMPLES) * duration;
    const v = Math.min(lane.max, Math.max(lane.min, lane.at(t)));
    const y = ANALOG_H - 4 - ((v - lane.min) / (lane.max - lane.min)) * (ANALOG_H - 8);
    pts.push(`${i ? "L" : "M"}${((i / SAMPLES) * W).toFixed(1)} ${y.toFixed(1)}`);
  }
  return pts.join(" ");
}

const levelAt = (lane: DigitalLane, t: number) => lane.segments.find((s) => t >= s.from && t <= s.to)?.level ?? 0;

function Digital({ lane, duration }: { lane: DigitalLane; duration: number }) {
  const hi = 5;
  const lo = DIGITAL_H - 5;
  const x = (t: number) => (t / duration) * W;
  let d = "";
  const busy: { x: number; w: number }[] = [];
  for (const s of lane.segments) {
    if (s.level === "busy") {
      // Too fast to draw edge by edge at this zoom: a block, never thinner than 4 units.
      busy.push({ x: x(s.from), w: Math.max(4, x(s.to) - x(s.from)) });
      continue;
    }
    const y = s.level ? hi : lo;
    d += `${d ? "L" : "M"}${x(s.from).toFixed(1)} ${y} L${x(s.to).toFixed(1)} ${y} `;
  }
  return (
    <svg viewBox={`0 0 ${W} ${DIGITAL_H}`} preserveAspectRatio="none" className="block w-full" style={{ height: DIGITAL_H }} aria-hidden>
      <path d={d} fill="none" stroke={lane.color} strokeWidth={2} vectorEffect="non-scaling-stroke" />
      {busy.map((b, i) => (
        <rect key={i} x={b.x} y={hi} width={b.w} height={lo - hi} fill={lane.color} opacity={0.7} />
      ))}
    </svg>
  );
}

export function ExampleTimeline({ example }: { example: Example }) {
  const { duration, lanes, serial, beats } = example;
  const [t, setT] = useState(example.start);
  const [playing, setPlaying] = useState(false);
  const raf = useRef<number | null>(null);
  const paths = useMemo(() => lanes.map((l) => (l.kind === "analog" ? analogPath(l, duration) : "")), [lanes, duration]);

  const stop = () => {
    if (raf.current) cancelAnimationFrame(raf.current);
    raf.current = null;
    setPlaying(false);
  };
  const play = () => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setT(duration);
      return;
    }
    stop();
    setPlaying(true);
    const from = t >= duration * 0.98 ? 0 : t;
    const ms = 7000 * ((duration - from) / duration);
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / ms);
      setT(from + (duration - from) * p);
      if (p < 1) raf.current = requestAnimationFrame(tick);
      else stop();
    };
    raf.current = requestAnimationFrame(tick);
  };
  useEffect(() => () => {
    if (raf.current) cancelAnimationFrame(raf.current);
  }, []);

  const beat = beats.reduce((cur, b) => (t >= b.t ? b : cur), beats[0]);
  const shown = serial.filter((l) => l.t <= t).slice(-4);
  const pos = (t / duration) * 100;

  return (
    <div className="rounded-xl overflow-hidden" style={{ background: "var(--ark-bg-2)", border: "1px solid var(--ark-line)" }}>
      {/* What's happening at the playhead, in one sentence. */}
      <div className="px-5 py-4 flex flex-wrap items-start justify-between gap-3" style={{ borderBottom: "1px solid var(--ark-line-soft)" }}>
        <div aria-live="polite" className="min-w-0 flex-1">
          <p style={{ fontFamily: BODY, fontWeight: 700, fontSize: "1.05rem", color: beat.flag ? "#f87171" : "var(--ark-ink)" }}>{beat.title}</p>
          <p className="mt-1" style={{ fontFamily: BODY, fontSize: "0.95rem", color: "var(--ark-ink-dim)", lineHeight: 1.6 }}>{beat.caption}</p>
        </div>
        <button
          type="button"
          onClick={playing ? stop : play}
          className="ark-focus inline-flex items-center gap-2 rounded-full px-4 py-2 flex-shrink-0"
          style={{ fontFamily: BODY, fontSize: "0.88rem", fontWeight: 600, background: "var(--ark-signal)", color: "#fff" }}
        >
          {playing ? <Pause size={15} /> : <Play size={15} />} {playing ? "Pause" : t >= duration * 0.98 ? "Replay" : "Play"}
        </button>
      </div>

      {/* The lanes: one per lead, all on the same clock. */}
      <div className="grid grid-cols-[6.5rem_1fr] sm:grid-cols-[9.5rem_1fr] gap-x-3 px-5 pt-4">
        <div>
          {lanes.map((lane) => (
            <div key={lane.name} className="flex flex-col justify-center" style={{ height: lane.kind === "analog" ? ANALOG_H : DIGITAL_H, marginBottom: 8 }}>
              <span className="inline-flex items-center gap-1.5" style={{ fontFamily: BODY, fontSize: "0.82rem", fontWeight: 600, color: "var(--ark-ink)" }}>
                <span aria-hidden className="inline-block w-2 h-2 rounded-full flex-shrink-0" style={{ background: lane.color, boxShadow: lane.color === "#3f3f46" ? "0 0 0 1px #71717a" : undefined }} />
                {lane.name}
              </span>
              <span className="ark-num" style={{ fontFamily: MONO, fontSize: "0.74rem", color: "var(--ark-ink-dim)" }}>
                {lane.kind === "analog" ? fmtValue(lane, lane.at(t)) : { 1: "high", 0: "low", busy: "active" }[levelAt(lane, t)]}
              </span>
            </div>
          ))}
        </div>
        <div className="relative">
          {lanes.map((lane, i) => (
            <div key={lane.name} style={{ marginBottom: 8, borderBottom: "1px solid var(--ark-line-soft)" }}>
              {lane.kind === "analog" ? (
                <svg viewBox={`0 0 ${W} ${ANALOG_H}`} preserveAspectRatio="none" className="block w-full" style={{ height: ANALOG_H }} aria-hidden>
                  <path d={paths[i]} fill="none" stroke={lane.color} strokeWidth={1.8} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                </svg>
              ) : (
                <Digital lane={lane} duration={duration} />
              )}
            </div>
          ))}
          {/* Flagged moments, and the playhead. */}
          {beats.filter((b) => b.flag).map((b) => (
            <div key={b.t} aria-hidden className="absolute top-0 bottom-0 border-l border-dashed pointer-events-none" style={{ left: `${(b.t / duration) * 100}%`, borderColor: "rgba(248,113,113,0.5)" }} />
          ))}
          <div aria-hidden className="absolute top-0 bottom-0 pointer-events-none" style={{ left: `${pos}%`, width: 2, marginLeft: -1, background: "#fff", boxShadow: "0 0 10px rgba(255,255,255,0.5)" }} />
        </div>
      </div>

      {/* Scrubber, aligned with the lanes. */}
      <div className="grid grid-cols-[6.5rem_1fr] sm:grid-cols-[9.5rem_1fr] gap-x-3 items-center px-5 pb-2">
        <span className="ark-num" style={{ fontFamily: MONO, fontSize: "0.78rem", color: "var(--ark-ink-dim)" }}>{fmtTime(t, duration)}</span>
        <input
          type="range"
          min={0}
          max={duration}
          step={duration / 2000}
          value={t}
          onChange={(e) => {
            stop();
            setT(Number(e.target.value));
          }}
          aria-label="Rewind through the recording"
          aria-valuetext={`${fmtTime(t, duration)}: ${beat.title}`}
          className="ark-range w-full"
        />
      </div>

      {/* Jump to the moments that matter. */}
      <div className="flex flex-wrap gap-2 px-5 pb-4">
        {beats.map((b) => {
          const active = b === beat;
          return (
            <button
              key={b.t}
              type="button"
              onClick={() => {
                stop();
                setT(b.t);
              }}
              aria-pressed={active}
              className="ark-focus rounded-full px-3 py-1.5"
              style={{
                fontFamily: BODY,
                fontSize: "0.8rem",
                fontWeight: 600,
                color: active ? "#fff" : b.flag ? "#fca5a5" : "var(--ark-ink-dim)",
                background: active ? (b.flag ? "rgba(220,38,38,0.35)" : "rgba(37,99,235,0.35)") : "transparent",
                border: `1px solid ${b.flag ? "rgba(248,113,113,0.45)" : "var(--ark-line)"}`,
              }}
            >
              {b.title}
            </button>
          );
        })}
      </div>

      {/* The serial log, up to the playhead. */}
      <div className="px-5 py-4" style={{ borderTop: "1px solid var(--ark-line-soft)", background: "rgba(0,0,0,0.25)" }}>
        <p style={{ fontFamily: BODY, fontSize: "0.75rem", fontWeight: 600, color: "var(--ark-muted)", marginBottom: "0.4rem" }}>Serial log (the TX lead)</p>
        <div className="ark-num" style={{ fontFamily: MONO, fontSize: "0.8rem", lineHeight: 1.7, minHeight: "6.8em" }}>
          {shown.length === 0 && <span style={{ color: "var(--ark-faint)" }}>Nothing printed yet.</span>}
          {shown.map((l) => (
            <div key={l.t} className="truncate" style={{ color: l.flag ? "#f87171" : "var(--ark-ink-dim)" }}>
              <span style={{ color: "var(--ark-faint)" }}>{fmtTime(l.t, duration).padStart(7, " ")}  </span>
              {l.text}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
