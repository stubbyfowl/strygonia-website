import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

const BODY = "var(--ark-body)";
const MONO = "var(--ark-mono)";
const FAULT = "#f87171";
const TRACE = "#60a5fa";

function visitedPath() {
  let path = window.location.pathname;
  try { path = decodeURIComponent(path); } catch {}
  return path.length > 42 ? `${path.slice(0, 41)}…` : path;
}

/* A 404 told as a BlackBox recording: the visit is the signal, the missing page is the fault. */
export function NotFoundPage({ onHome, onBlackBox }: { onHome: () => void; onBlackBox: () => void }) {
  const path = visitedPath();
  const log: [time: string, line: string, color: string][] = [
    ["00:00.000", `GET ${path}`, "var(--ark-ink)"],
    ["00:00.002", "Looking for that page", "var(--ark-muted)"],
    ["00:00.003", "ERROR 404: page not found", FAULT],
    ["00:00.003", "BlackBox caught the error", TRACE],
  ];

  return (
    <main>
      <section className="ark-dark relative overflow-hidden px-6 pt-36 lg:pt-44 pb-28" style={{ background: "var(--ark-bg)" }}>
        <div className="max-w-6xl mx-auto grid lg:grid-cols-[0.95fr_1.05fr] gap-16 items-center">
          <div>
            <h1 className="ark-title">Page not found.</h1>
            <p style={{ fontFamily: BODY, fontSize: "1.3rem", color: "var(--ark-signal)", lineHeight: 1.35, margin: "1.2rem 0" }}>BlackBox caught the error.</p>
            <p style={{ fontFamily: BODY, fontSize: "1.05rem", color: "var(--ark-ink-dim)", lineHeight: 1.8, maxWidth: "32rem" }}>
              There's nothing at this address. Here's the recording, so you can see exactly where it went wrong. The fix is one click away.
            </p>
            <div className="flex flex-wrap gap-3 mt-8">
              <Button size="lg" onClick={onHome}>Back to the homepage <ArrowRight size={17} /></Button>
              <Button variant="light" size="lg" onClick={onBlackBox}>See BlackBox</Button>
            </div>
          </div>

          {/* The board that recorded it, sitting on its own capture. */}
          <div className="relative mt-10 lg:mt-0">
            <img
              src="/hero/blackbox-angle-1000.webp"
              alt=""
              width={1000}
              height={753}
              className="absolute z-10 -top-14 -right-4 sm:-top-20 sm:-right-8 w-[44%] h-auto pointer-events-none"
              style={{ rotate: "-6deg", filter: "drop-shadow(0 24px 30px rgba(0,0,0,0.6))" }}
            />
            <figure
              className="ark-checkout relative overflow-hidden rounded-2xl"
              aria-label={`A BlackBox recording: the request for ${path} ends in a 404 error, and BlackBox flags it.`}
              style={{ background: "linear-gradient(180deg, rgba(255,255,255,0.05), rgba(255,255,255,0.02))", border: "1px solid var(--ark-line)" }}
            >
              <div className="relative">
              <svg viewBox="0 0 600 210" className="block w-full h-auto" aria-hidden>
                {[50, 95, 140, 185].map((y) => <line key={y} x1="0" x2="600" y1={y} y2={y} stroke="rgba(255,255,255,0.05)" />)}
                {[100, 200, 300, 400, 500].map((x) => <line key={x} x1={x} x2={x} y1="20" y2="200" stroke="rgba(255,255,255,0.04)" />)}
                <path
                  className="ark-trace"
                  pathLength={1}
                  strokeDasharray={1}
                  d="M0 70 L120 70 L128 66 L136 72 L230 70 L300 70 L308 62 L318 176 L326 168 L334 176 L600 176"
                  fill="none"
                  stroke={TRACE}
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />
                <line className="ark-fault-in" x1="314" x2="314" y1="20" y2="200" stroke={FAULT} strokeWidth="1.5" strokeDasharray="5 5" />
              </svg>
              {/* Labels are text over the trace, so they stay readable however small the trace gets. */}
              <span className="absolute left-5 top-3" style={{ fontFamily: BODY, fontSize: "0.8rem", color: "var(--ark-muted)" }}>Page request</span>
              <span
                className="ark-fault-in absolute top-3 rounded-md px-2 py-0.5"
                style={{ left: "calc(52.3% + 10px)", fontFamily: BODY, fontSize: "0.85rem", fontWeight: 700, color: FAULT, background: "rgba(248,113,113,0.16)", border: `1px solid ${FAULT}` }}
              >
                404
              </span>
              </div>
              <div className="px-5 pb-5 pt-1 grid gap-1.5" style={{ fontFamily: MONO, fontSize: "0.82rem" }}>
                {log.map(([time, line, color], i) => (
                  <div key={i} className="ark-fault-in flex gap-4 min-w-0" style={{ animationDelay: `${1.3 + i * 0.25}s` }}>
                    <span style={{ color: "var(--ark-faint)", flexShrink: 0 }}>{time}</span>
                    <span className="truncate" style={{ color, fontWeight: i >= 2 ? 600 : 400 }}>{line}</span>
                  </div>
                ))}
              </div>
            </figure>
          </div>
        </div>
      </section>
    </main>
  );
}
