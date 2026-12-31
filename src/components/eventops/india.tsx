import { useEffect, useState, useRef } from "react";
import { Pause, Play, ArrowLeft, ArrowRight } from "lucide-react";
import { useHindi } from "./language";
const greetings = [
  ["hi", "नमस्ते"],
  ["ta", "வணக்கம்"],
  ["te", "నమస్కారం"],
  ["en", "Hello"],
  ["gu", "નમસ્તે"],
  ["pa", "ਸਤ ਸ੍ਰੀ ਅਕਾਲ"],
  ["bn", "নমস্কার"],
  ["mr", "नमस्कार"],
  ["kn", "ನಮಸ್ಕಾರ"],
  ["ml", "നമസ്കാരം"],
  ["or", "ନମସ୍କାର"],
  ["ur", "السلام علیکم"],
] as const;
export function useCycle(count: number, ms: number) {
  const [index, set] = useState(0),
    [paused, pause] = useState(false);
  useEffect(() => {
    const q = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (q?.matches) pause(true);
    const stop = () => {
      if (q?.matches) pause(true);
    };
    q?.addEventListener?.("change", stop);
    return () => q?.removeEventListener?.("change", stop);
  }, []);
  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => {
      if (!document.hidden) set((i) => (i + 1) % count);
    }, ms);
    return () => clearInterval(id);
  }, [paused, count, ms]);
  return {
    index,
    paused,
    pause,
    choose: (i: number) => {
      set(i);
      pause(true);
    },
  };
}
export function Greeting() {
  const c = useCycle(greetings.length, 3200),
    [lang, word] = greetings[c.index]!,
    hi = useHindi();
  return (
    <div className="i-hello">
      <span key={lang} lang={lang} dir="auto">
        {word}
      </span>
    </div>
  );
}
export const events = [
  [
    "utsav-conference.webp",
    "Annual Leadership Summit",
    "वार्षिक नेतृत्व सम्मेलन",
    "Ahmedabad",
    "अहमदाबाद",
    250000,
    64,
    19,
    18,
    "Confirm speaker travel",
    "वक्ता की यात्रा पक्की करें",
  ],
  [
    "utsav-navratri-garba.webp",
    "Navratri Mahotsav",
    "नवरात्रि महोत्सव",
    "Ahmedabad",
    "अहमदाबाद",
    800000,
    53,
    17,
    26,
    "Book garba ensemble",
    "गरबा मंडली बुक करें",
  ],
  [
    "india-wedding.jpg",
    "Royal Wedding",
    "शाही विवाह",
    "Jaipur",
    "जयपुर",
    1500000,
    72,
    21,
    14,
    "Confirm the baraat route",
    "बारात का रास्ता तय करें",
  ],
  [
    "india-concert.jpg",
    "Live in Mumbai",
    "मुंबई संगीत संध्या",
    "Mumbai",
    "मुंबई",
    1200000,
    45,
    12,
    20,
    "Schedule soundcheck",
    "साउंडचेक का समय तय करें",
  ],
  [
    "india-ganesh.jpg",
    "Ganesh Utsav",
    "गणेश उत्सव",
    "Pune",
    "पुणे",
    400000,
    58,
    15,
    12,
    "Confirm volunteer shifts",
    "सेवकों की शिफ्ट तय करें",
  ],
  [
    "utsav-exhibition.webp",
    "Technology Forum",
    "तकनीकी सम्मेलन",
    "Bengaluru",
    "बेंगलुरु",
    700000,
    81,
    22,
    31,
    "Assign booth locations",
    "स्टॉल की जगह तय करें",
  ],
  [
    "utsav-venue.webp",
    "Business Summit",
    "व्यापार सम्मेलन",
    "Delhi",
    "दिल्ली",
    900000,
    36,
    9,
    23,
    "Review guest list",
    "अतिथि सूची जाँचें",
  ],
] as const;
const gallery = [
  ["holi", "Holi", "होली", "Mathura", "मथुरा", "Water stations & cleanup", "पानी और सफ़ाई"],
  ["diwali", "Diwali", "दीवाली", "Jaipur", "जयपुर", "Lighting & catering", "रोशनी और खानपान"],
  ["ganesh", "Ganesh Chaturthi", "गणेश चतुर्थी", "Pune", "पुणे", "Volunteer shifts", "सेवकों की शिफ्ट"],
  ["concert", "Concert", "संगीत संध्या", "Mumbai", "मुंबई", "Soundcheck & staging", "आवाज़ और मंच"],
  ["wedding", "Wedding", "विवाह", "Udaipur", "उदयपुर", "Guests & vendors", "अतिथि और वेंडर"],
  ["durga", "Durga Puja", "दुर्गा पूजा", "Kolkata", "कोलकाता", "Pandal logistics", "पंडाल की व्यवस्था"],
  ["garba", "Navratri", "नवरात्रि", "Ahmedabad", "अहमदाबाद", "Stage & team schedules", "मंच और टीम"],
  ["onam", "Onam", "ओणम", "Kochi", "कोच्चि", "Flowers & dining", "फूल और भोजन"],
  ["bhangra", "Baisakhi", "बैसाखी", "Amritsar", "अमृतसर", "Artist bookings", "कलाकारों की बुकिंग"],
  [
    "campus",
    "College fest",
    "कॉलेज उत्सव",
    "Delhi",
    "दिल्ली",
    "Workshop registration",
    "कार्यशाला पंजीकरण",
  ],
  ["christmas", "Christmas", "क्रिसमस", "Panaji", "पणजी", "Decor & music", "सजावट और संगीत"],
  ["conference", "Conference", "सम्मेलन", "Bengaluru", "बेंगलुरु", "Venues & speakers", "स्थल और वक्ता"],
] as const;
export function Gallery() {
  const rail = useRef<HTMLDivElement>(null),
    hi = useHindi();
  const [paused, setPaused] = useState(false);
  const controls = useRef({
    paused: false,
    hover: false,
    touch: false,
    hold: 0,
    move: (_dir: number) => {},
  });
  useEffect(() => {
    const r = rail.current;
    if (!r) return;
    const state = controls.current;
    const motion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const preference = () => {
      state.paused = !!motion?.matches;
      setPaused(state.paused);
    };
    preference();
    motion?.addEventListener?.("change", preference);
    let period = 0,
      frame = 0,
      last = 0,
      carry = 0,
      visible = true;
    let tween: { start: number; from: number; by: number } | undefined;
    function measure() {
      const first = r!.children[0],
        next = r!.children[gallery.length];
      if (!first || !next) return;
      const size = next.getBoundingClientRect().left - first.getBoundingClientRect().left;
      if (size > 0 && size !== period) {
        r!.scrollLeft = period ? (r!.scrollLeft * size) / period : size;
        period = size;
        tween = undefined;
      }
    }
    measure();
    const resize = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    resize?.observe(r);
    const observe =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver(([entry]) => {
            visible = !!entry?.isIntersecting;
            if (visible) run();
          });
    observe?.observe(r);
    const interrupt = () => {
      tween = undefined;
      state.hold = performance.now() + 2000;
    };
    const down = () => {
      state.touch = true;
      interrupt();
    };
    const up = () => {
      if (state.touch) {
        state.touch = false;
        interrupt();
      }
    };
    r.addEventListener("pointerdown", down);
    r.addEventListener("wheel", interrupt);
    r.addEventListener("keydown", interrupt);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    state.move = (dir) => {
      if (!period) return;
      const by = (dir * period) / gallery.length;
      if (motion?.matches) {
        r.scrollLeft += by;
        return;
      }
      tween = { start: performance.now(), from: r.scrollLeft, by };
      state.hold = performance.now() + 1700;
    };
    function tick(now: number) {
      frame = 0;
      if (!visible || !r) return;
      const dt = Math.max(0, Math.min(50, now - last));
      last = now;
      if (period && tween) {
        const t = Math.max(0, Math.min(1, (now - tween.start) / 850));
        r.scrollLeft = tween.from + (tween.by * (1 - Math.cos(t * Math.PI))) / 2;
        if (t === 1) tween = undefined;
      } else if (period && !state.touch) {
        if (!state.paused && !state.hover && now > state.hold && document.activeElement !== r) {
          carry += dt * 0.027;
          if (carry >= 1) {
            r.scrollLeft += Math.floor(carry);
            carry %= 1;
          }
        }
        if (r.scrollLeft >= period * 1.75) r.scrollLeft -= period;
        else if (r.scrollLeft < period * 0.75) r.scrollLeft += period;
      }
      run();
    }
    function run() {
      if (!frame && visible && typeof requestAnimationFrame !== "undefined")
        frame = requestAnimationFrame(tick);
    }
    run();
    return () => {
      if (frame) cancelAnimationFrame(frame);
      observe?.disconnect();
      resize?.disconnect();
      motion?.removeEventListener?.("change", preference);
      r.removeEventListener("pointerdown", down);
      r.removeEventListener("wheel", interrupt);
      r.removeEventListener("keydown", interrupt);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, []);
  return (
    <section className="v2-section i-gallery">
      <div className="v2-container">
        <div className="i-row">
          <div>
            <p className="v2-eyebrow">{hi ? "नमूना आयोजन" : "Sample event plans"}</p>
            <h2>{hi ? "भारत के रंग।" : "Celebrate India."}</h2>
          </div>
          <div>

            {[-1, 1].map((n) => (
              <button
                type="button"
                key={n}
                aria-label={
                  n < 0 ? (hi ? "पीछे" : "Previous celebrations") : hi ? "आगे" : "More celebrations"
                }
                onClick={() => controls.current.move(n)}
              >
                {n < 0 ? <ArrowLeft /> : <ArrowRight />}
              </button>
            ))}
          </div>
        </div>
        <div
          ref={rail}
          onMouseEnter={() => {
            controls.current.hover = window.matchMedia?.("(hover:hover)")?.matches ?? false;
          }}
          onMouseLeave={() => {
            controls.current.hover = false;
          }}
          className="i-rail"
          role="region"
          aria-label={hi ? "भारत के आयोजन" : "Celebrations in India"}
          tabIndex={0}
        >
          {[...gallery, ...gallery, ...gallery].map(([key, en, h, city, c, desc, d], i) => (
            <figure key={key + i} aria-hidden={i < gallery.length || i >= gallery.length * 2}>
              <img
                loading="lazy"
                alt=""
                src={
                  key === "garba"
                    ? "/utsav-navratri-garba.webp"
                    : key === "conference"
                      ? "/utsav-conference.webp"
                      : "/india-" + key + ".jpg"
                }
              />
              <figcaption>
                <small>{hi ? c : city}</small>
                <h3>{hi ? h : en}</h3>
                <span>{hi ? d : desc}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
const stages = [
  [
    "संकल्प",
    "Brief",
    "Define the occasion and guest count.",
    "आयोजन का उद्देश्य और अतिथियों की संख्या तय करें।",
  ],
  ["योजना", "Plan", "Set a budget and choose a venue.", "बजट और स्थल तय करें।"],
  ["तैयारी", "Prepare", "Assign tasks and confirm suppliers.", "काम बाँटें और वेंडर पक्के करें।"],
  ["उत्सव", "Celebrate", "Track shifts and log live incidents.", "शिफ्ट और समस्याओं पर नज़र रखें।"],
  [
    "समीक्षा",
    "Review",
    "Reconcile expenses and review the event.",
    "खर्च मिलाएँ और आयोजन की समीक्षा करें।",
  ],
] as const;
export function Journey() {
  const hi = useHindi(),
    [i, set] = useState(0);
  return (
    <section className="v2-section i-stages">
      <div className="v2-container">
        <h2>{hi ? "संकल्प से उत्सव तक।" : "From the first idea to the final bill."}</h2>
        <div className="i-tabs">
          {stages.map(([h, en], n) => (
            <button type="button" key={h} aria-pressed={n === i} onClick={() => set(n)}>
              <b lang="hi">{h}</b>
              {!hi && en}
            </button>
          ))}
        </div>
        <p key={i} aria-live="polite">
          {stages[i]![hi ? 3 : 2]}
        </p>
      </div>
    </section>
  );
}
const labels = [
  ["Venue", "स्थल"],
  ["Catering", "खानपान"],
  ["Decor", "सजावट"],
  ["Photography", "फ़ोटो"],
  ["Entertainment", "मनोरंजन"],
  ["Travel", "यात्रा"],
] as const;
const base = [30, 25, 15, 10, 12, 8];
export const money = (n: number) => "₹" + n.toLocaleString("en-IN");
export function Budget() {
  const hi = useHindi(),
    [total, setTotal] = useState("1000000"),
    [parts, set] = useState(base);
  const amt = Number(total),
    sum = parts.reduce((a, b) => a + b, 0);
  let last = 0;
  const rows = parts.map((v, i) => {
    const start = last;
    last += v;
    return {
      amount: Math.round((amt * last) / 100) - Math.round((amt * start) / 100),
      color: "var(--slice" + i + ")",
      start,
      end: last,
    };
  });
  const chart = rows
    .map((r) => r.color + " " + r.start + "% " + r.end + "%")
    .concat("var(--v2-tint) " + sum + "% 100%")
    .join(",");
  return (
    <section className="v2-section v2-section-tint">
      <div className="v2-container i-budget">
        <div>
          <p className="v2-eyebrow">
            {hi ? "उदाहरण • सहेजा नहीं जाएगा" : "Try a sample budget · Not saved"}
          </p>
          <h2>{hi ? "खर्च की योजना बनाएँ।" : "Where will your budget go?"}</h2>
          <label>
            {hi ? "कुल बजट (₹)" : "Total budget (₹)"}
            <input
              inputMode="numeric"
              value={total}
              onChange={(e) => setTotal(e.target.value.replace(/[^0-9]/g, "").slice(0, 9))}
            />
          </label>
          <div className="i-ring" style={{ background: "conic-gradient(" + chart + ")" }}>
            <strong>{sum}%</strong>
          </div>
          <p role="status">
            {hi ? "शेष " : "Unallocated "}
            {money(amt - Math.round((amt * sum) / 100))}
          </p>
        </div>
        <div className="i-allocation">
          <p>
            {hi
              ? "किसी मद की राशि बढ़ाने के लिए पहले दूसरी मद घटाएँ।"
              : "Lower one category to free up funds for another."}
          </p>
          {labels.map((l, i) => (
            <label key={l[0]}>
              <i style={{ background: rows[i]!.color }} />
              {l[hi ? 1 : 0]}
              <span>
                {parts[i]}% · {money(rows[i]!.amount)}
              </span>
              <input
                type="range"
                min={0}
                max={100}
                value={parts[i]}
                style={{ accentColor: rows[i]!.color }}
                onChange={(e) =>
                  set(
                    parts.map((v, k) =>
                      k === i ? Math.min(Number(e.target.value), 100 - sum + v) : v,
                    ),
                  )
                }
              />
            </label>
          ))}
          <button
            type="button"
            className="v2-button v2-button-quiet"
            onClick={() => {
              set(base);
              setTotal("1000000");
            }}
          >
            {hi ? "फिर से शुरू करें" : "Reset example"}
          </button>
        </div>
      </div>
    </section>
  );
}
