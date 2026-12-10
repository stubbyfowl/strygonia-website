import { ExampleTimeline } from "@/components/ExampleTimeline";
import { OrderCTA } from "@/components/Sales";
import { EXAMPLES, type Example } from "@/constants/examples";
import { Button } from "@/components/ui/button";
import { scrollToId } from "@/lib/useSmoothScroll";

const BODY = "var(--ark-body)";
const DISPLAY = "var(--ark-display)";

/* How BlackBox works, shown rather than told: real kinds of failure, the leads you'd clip on,
   the recording you'd rewind, and what it told you. */

function HookupList({ example }: { example: Example }) {
  return (
    <ul className="grid sm:grid-cols-2 gap-x-8 gap-y-2.5">
      {example.hookup.map((h) => (
        <li key={h.lead} className="flex items-start gap-2.5" style={{ fontFamily: BODY, fontSize: "0.95rem", color: "var(--ark-ink-dim)", lineHeight: 1.5 }}>
          <span
            aria-hidden
            className="mt-1.5 inline-block w-2.5 h-2.5 rounded-full flex-shrink-0"
            style={{ background: h.color, boxShadow: h.color === "#3f3f46" ? "0 0 0 1px #71717a" : undefined }}
          />
          <span>
            <span style={{ fontFamily: "var(--ark-mono)", fontSize: "0.85rem", fontWeight: 600, color: "var(--ark-ink)" }}>{h.lead}</span>
            {h.lead === "PWR THRU" ? ": " : " to "}
            {h.to}
          </span>
        </li>
      ))}
    </ul>
  );
}

function ExampleSection({ example, index, onOrder }: { example: Example; index: number; onOrder: () => void }) {
  return (
    <section id={example.id} className="scroll-mt-24 py-20 lg:py-24" style={{ borderTop: "1px solid var(--ark-line-soft)" }}>
      <p style={{ fontFamily: BODY, fontSize: "0.9rem", fontWeight: 600, color: "var(--ark-signal)" }}>Example {index + 1}</p>
      <h2 className="ark-heading mt-3 max-w-4xl">“{example.title}”</h2>
      <p className="mt-5 max-w-3xl" style={{ fontFamily: BODY, fontSize: "1.05rem", color: "var(--ark-ink-dim)", lineHeight: 1.75 }}>{example.board}</p>

      <h3 className="mt-10 mb-4" style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: "1.45rem", color: "var(--ark-ink)" }}>Hook it up</h3>
      <HookupList example={example} />

      <h3 className="mt-10 mb-2" style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: "1.45rem", color: "var(--ark-ink)" }}>What BlackBox recorded</h3>
      <p className="mb-5 max-w-3xl" style={{ fontFamily: BODY, fontSize: "0.98rem", color: "var(--ark-ink-dim)", lineHeight: 1.7 }}>
        BlackBox records until it happens. This is the recording you'd open afterwards. Press play, drag the line, or jump to a moment.
      </p>
      <ExampleTimeline example={example} />

      <div className="mt-10 grid md:grid-cols-2 gap-6">
        <div className="rounded-xl p-6" style={{ border: "1px solid var(--ark-line)" }}>
          <p style={{ fontFamily: BODY, fontSize: "0.85rem", fontWeight: 600, color: "var(--ark-muted)" }}>What it told you</p>
          <p className="mt-2" style={{ fontFamily: BODY, fontSize: "1.05rem", color: "var(--ark-ink)", lineHeight: 1.65 }}>{example.verdict}</p>
        </div>
        <div className="rounded-xl p-6" style={{ border: "1px solid rgba(96,165,250,0.35)", background: "rgba(37,99,235,0.08)" }}>
          <p style={{ fontFamily: BODY, fontSize: "0.85rem", fontWeight: 600, color: "#93c5fd" }}>The fix</p>
          <p className="mt-2" style={{ fontFamily: BODY, fontSize: "1.05rem", color: "var(--ark-ink)", lineHeight: 1.65 }}>{example.fix}</p>
        </div>
      </div>
      <OrderCTA onOrder={onOrder} className="mt-10" />
    </section>
  );
}

/* Homepage teaser: each failure in one line, and what BlackBox found. Opens that recording. */
export function ExamplesTeaser({ onExample, onAll, onOrder, onContact }: { onExample: (id: string) => void; onAll: () => void; onOrder: () => void; onContact: () => void }) {
  return (
    <section id="examples" className="relative py-24 lg:py-28 px-6" style={{ background: "var(--ark-bg)", borderTop: "1px solid var(--ark-line-soft)" }}>
      <div className="max-w-6xl mx-auto">
        <h2 className="ark-heading max-w-3xl">See it catch real bugs.</h2>
        <p className="mt-5 max-w-2xl" style={{ fontFamily: BODY, fontSize: "1.08rem", color: "var(--ark-ink-dim)", lineHeight: 1.75 }}>
          Five common ways boards fail. Each one is a recording you can rewind yourself, with the fix at the end.
        </p>
        <ul className="mt-12 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {EXAMPLES.map((ex) => (
            <li key={ex.id}>
              <a
                href={`/examples#${ex.id}`}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                  e.preventDefault();
                  onExample(ex.id);
                }}
                className="ark-focus group flex h-full flex-col rounded-xl p-6 transition-colors"
                style={{ border: "1px solid var(--ark-line)", background: "var(--ark-panel)" }}
              >
                <span style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: "1.35rem", lineHeight: 1.2, color: "var(--ark-ink)" }}>“{ex.title}”</span>
                <span className="mt-3 flex-1" style={{ fontFamily: BODY, fontSize: "0.95rem", color: "var(--ark-ink-dim)", lineHeight: 1.6 }}>{ex.found}</span>
                <span className="mt-5 inline-flex items-center gap-1.5" style={{ fontFamily: BODY, fontSize: "0.9rem", fontWeight: 600, color: "#93c5fd" }}>
                  Rewind it <span aria-hidden className="transition-transform group-hover:translate-x-1">→</span>
                </span>
              </a>
            </li>
          ))}
          <li>
            <button
              type="button"
              onClick={onContact}
              className="ark-focus group flex h-full w-full flex-col rounded-xl p-6 text-left"
              style={{ border: "1px dashed var(--ark-line)" }}
            >
              <span style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: "1.35rem", lineHeight: 1.2, color: "var(--ark-ink)" }}>Chasing something else?</span>
              <span className="mt-3 flex-1" style={{ fontFamily: BODY, fontSize: "0.95rem", color: "var(--ark-ink-dim)", lineHeight: 1.6 }}>Tell us what your board does. We'll say honestly whether BlackBox would catch it.</span>
              <span className="mt-5 inline-flex items-center gap-1.5" style={{ fontFamily: BODY, fontSize: "0.9rem", fontWeight: 600, color: "#93c5fd" }}>
                Ask us <span aria-hidden className="transition-transform group-hover:translate-x-1">→</span>
              </span>
            </button>
          </li>
        </ul>
        <OrderCTA onOrder={onOrder}>
          <Button variant="light" size="lg" onClick={onAll}>All examples</Button>
        </OrderCTA>
      </div>
    </section>
  );
}

export function ExamplesPage({ onOrder, onContact, onDownloads }: { onOrder: () => void; onContact: () => void; onDownloads: () => void }) {
  const jump = (id: string) => {
    scrollToId(id, 0);
    window.history.replaceState(null, "", "#" + id);
  };
  return (
    <main className="ark-screen relative min-h-screen px-6 pt-36 lg:pt-44 pb-24" style={{ background: "var(--ark-bg)" }}>
      <div className="max-w-6xl mx-auto">
        <h1 className="ark-title">See it catch real bugs.</h1>
        <p className="max-w-3xl" style={{ fontFamily: BODY, fontSize: "clamp(1.02rem, 1.4vw, 1.15rem)", color: "var(--ark-ink-dim)", lineHeight: 1.75 }}>
          Most people get what BlackBox records. How it helps clicks once you watch it catch something. Here are five common ways boards fail: which leads you'd clip on, the recording you'd open afterwards, and what it told you.
        </p>

        <nav aria-label="Examples" className="mt-10 mb-16 flex flex-wrap gap-2.5">
          {EXAMPLES.map((ex, i) => (
            <a
              key={ex.id}
              href={`#${ex.id}`}
              onClick={(e) => {
                e.preventDefault();
                jump(ex.id);
              }}
              className="ark-focus rounded-full px-4 py-2"
              style={{ fontFamily: BODY, fontSize: "0.9rem", color: "var(--ark-ink)", border: "1px solid var(--ark-line)", background: "var(--ark-panel)" }}
            >
              {i + 1}. {ex.short}
            </a>
          ))}
        </nav>

        {EXAMPLES.map((ex, i) => (
          <ExampleSection key={ex.id} example={ex} index={i} onOrder={onOrder} />
        ))}

        <section className="py-20" style={{ borderTop: "1px solid var(--ark-line-soft)" }}>
          <h2 className="ark-heading max-w-3xl">Rewind one in the real app.</h2>
          <p className="mt-5 max-w-2xl" style={{ fontFamily: BODY, fontSize: "1.05rem", color: "var(--ark-ink-dim)", lineHeight: 1.75 }}>
            The free BlackBox Desktop App comes with a demo recording: a Raspberry Pi weather station that browns out, much like example 2. Open it, choose Try the demo, and rewind it yourself. No hardware needed.
          </p>
          <OrderCTA onOrder={onOrder} className="mt-8">
            <Button variant="light" size="lg" onClick={onDownloads}>Get the free app</Button>
          </OrderCTA>
        </section>

        <section className="py-20" style={{ borderTop: "1px solid var(--ark-line-soft)" }}>
          <h2 className="ark-heading max-w-3xl">Chasing something else?</h2>
          <p className="mt-5 max-w-2xl" style={{ fontFamily: BODY, fontSize: "1.05rem", color: "var(--ark-ink-dim)", lineHeight: 1.75 }}>
            Tell us what your board is doing. We'll tell you honestly whether BlackBox would catch it, and which leads to clip where.
          </p>
          <OrderCTA onOrder={onOrder} className="mt-8">
            <Button variant="light" size="lg" onClick={onContact}>Ask about your board</Button>
          </OrderCTA>
        </section>
      </div>
    </main>
  );
}
