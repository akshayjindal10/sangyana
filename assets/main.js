// Sangyana — small progressive enhancements. The site works without JS.

// 1. Photos: if an image file isn't there yet, show a styled placeholder.
document.querySelectorAll(".photo img").forEach((img) => {
  const markMissing = () => img.closest(".photo").classList.add("missing");
  if (img.complete && img.naturalWidth === 0) markMissing();
  img.addEventListener("error", markMissing);
});

// 2. Header turns solid after the hero.
const header = document.querySelector(".site-header");
const onScroll = () => header && header.classList.toggle("solid", window.scrollY > window.innerHeight * 0.6);
onScroll();
window.addEventListener("scroll", onScroll, { passive: true });

// 3. Gentle reveal on scroll.
const revealer = new IntersectionObserver(
  (entries) => entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("in"); revealer.unobserve(e.target); }
  }),
  { threshold: 0.12 }
);
document.querySelectorAll(".reveal").forEach((el) => revealer.observe(el));

// 3b. Home hero: the sound of waves, on by default. Browsers refuse to play sound
//     until the visitor clicks, taps or presses a key, so it starts at the first one.
//     It fades away as you scroll past the hero and returns when you scroll back up.
//     The waves are made here (soft noise that swells and draws back), so there is
//     no audio file to download. The video itself always stays muted.
const heroVideo = document.getElementById("hero-video");
const soundBtn = document.querySelector(".sound-toggle");
if (heroVideo && soundBtn) {
  const label = soundBtn.querySelector(".sound-label");
  const hero = heroVideo.closest(".hero");
  const Ctx = window.AudioContext || window.webkitAudioContext;
  let wanted = true, ctx = null, gain = null;
  try { wanted = sessionStorage.getItem("waves") !== "off"; } catch {}

  const makeWaves = () => {
    const rate = 24000, secs = 36, fade = rate * 2, n = rate * secs;
    const waves = [[0, .8, .35], [10.5, 1, .65], [21, .7, .45], [29, .9, .55]]; // start, size, left-to-right
    const buf = ctx.createBuffer(2, n, rate);
    for (let ch = 0; ch < 2; ch++) {
      const swell = new Float32Array(n);
      for (const [t0, size, pan] of waves) {
        const side = size * Math.sqrt(ch ? pan : 1 - pan) * 1.3;
        for (let i = 0; i < n; i++) {
          const t = (i / rate - t0 + secs) % secs;      // gathers slowly, then draws back up the sand
          const rise = t < 4 ? .5 - .5 * Math.cos(Math.PI * t / 4) : Math.exp(-(((t - 4) / 4.2) ** 1.3));
          swell[i] += side * rise;
        }
      }
      const raw = new Float32Array(n + fade), out = buf.getChannelData(ch);
      let p0 = 0, p1 = 0, p2 = 0, a1 = 0, a2 = 0, low = 0;
      for (let i = 0; i < n + fade; i++) {
        const s = Math.min(1, swell[i % n]), white = Math.random() * 2 - 1;
        p0 = .99765 * p0 + white * .099046;             // pink noise: softer than white
        p1 = .963 * p1 + white * .2965164;
        p2 = .57 * p2 + white * 1.0526913;
        const pink = (p0 + p1 + p2 + white * .1848) * .12;
        const k = .045 + .2 * s * s;                    // the wave opens up as it breaks
        a1 += (pink - a1) * k; a2 += (a1 - a2) * k;
        low += (a2 - low) * .002;                       // take out the boomy rumble
        raw[i] = (a2 - low) * (.22 + 1.5 * s);
      }
      for (let i = 0; i < n; i++) {                     // blend the ends so the loop is seamless
        const k = i < fade ? i / fade : 1;
        out[i] = raw[i] * Math.sqrt(k) + (k < 1 ? raw[n + i] * Math.sqrt(1 - k) : 0);
      }
    }
    return buf;
  };

  // 1 at the top of the page, 0 once the hero has scrolled 80% out of view.
  const scrollVolume = () => {
    const v = 1 - window.scrollY / ((hero.offsetHeight || innerHeight) * 0.8);
    return Math.max(0, Math.min(1, v)) ** 1.6;
  };
  const playing = () => !!ctx && ctx.state === "running";
  const applyVolume = (ramp = 0.25) => {
    if (gain) gain.gain.setTargetAtTime(wanted && !document.hidden ? 0.6 * scrollVolume() : 0, ctx.currentTime, ramp / 3);
  };
  const paint = () => {
    const on = wanted && playing();
    label.textContent = on ? "Sound on" : wanted ? "Tap for waves" : "Sound off";
    soundBtn.setAttribute("aria-pressed", String(on));
    soundBtn.setAttribute("aria-label", on ? "Turn wave sound off" : "Turn wave sound on");
  };
  const start = async () => {
    if (!Ctx) return;
    if (!ctx) {
      ctx = new Ctx();
      gain = ctx.createGain();
      gain.gain.value = 0;
      gain.connect(ctx.destination);
      const src = ctx.createBufferSource();
      src.buffer = makeWaves();
      src.loop = true;
      src.connect(gain);
      src.start();
      ctx.onstatechange = () => { paint(); applyVolume(1.5); };
    }
    if (ctx.state !== "running") await ctx.resume().catch(() => {});
    paint();
    applyVolume(1.5);
  };

  soundBtn.addEventListener("click", () => {
    wanted = !(wanted && playing());
    try { sessionStorage.setItem("waves", wanted ? "on" : "off"); } catch {}
    if (wanted) start();
    else { applyVolume(0.8); paint(); }
  });

  // First click, tap or key anywhere on the page lets the waves in.
  const firstTouch = ["click", "touchend", "keydown"];
  const onFirst = (e) => {
    if (e.target.closest?.(".sound-toggle")) return; // the button looks after itself
    if (wanted && !playing()) start();
    if (playing()) firstTouch.forEach((t) => removeEventListener(t, onFirst));
  };
  firstTouch.forEach((t) => addEventListener(t, onFirst, { passive: true }));
  document.addEventListener("visibilitychange", () => applyVolume(0.6));
  paint();

  let ticking = false;
  window.addEventListener("scroll", () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { applyVolume(); ticking = false; });
  }, { passive: true });

  // Pause the video when the hero is fully off-screen (saves battery); resume on return.
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting) heroVideo.play().catch(() => {});
    else heroVideo.pause();
  }).observe(hero);
}

// 3c. Silent clips inside the story play only while they are on screen.
const clips = [...document.querySelectorAll(".gallery video")];
if (clips.length) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) clips.forEach((v) => (v.controls = true));
  else {
    const seen = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) e.target.play().catch(() => {});
      else e.target.pause();
    }), { threshold: 0.25 });
    clips.forEach((v) => seen.observe(v));
  }
}

// 4. Journey page: draw the route day by day and light up the towns.
const days = [...document.querySelectorAll(".chapter[data-day]")];
const legend = document.querySelector(".map-legend");
if (days.length) {
  const stops = [...document.querySelectorAll(".island .stop")];
  const legs = [...document.querySelectorAll(".island .leg")];
  const setDay = (n) => {
    const day = days.find((d) => +d.dataset.day === n);
    const now = new Set(day.dataset.stops.split(" "));
    const seen = new Set();
    days.filter((d) => +d.dataset.day < n).forEach((d) => d.dataset.stops.split(" ").forEach((s) => seen.add(s)));
    stops.forEach((s) => {
      s.classList.toggle("active", now.has(s.dataset.stop));
      s.classList.toggle("done", !now.has(s.dataset.stop) && seen.has(s.dataset.stop));
    });
    legs.forEach((l) => {
      const d = +l.dataset.day;
      l.classList.toggle("drawn", d <= n);
      l.classList.toggle("current", d === n);
    });
    if (legend) {
      legend.innerHTML = `<strong>Day ${n}</strong> · ${day.querySelector(".place-line").firstChild.textContent.trim()}`;
    }
  };
  const watcher = new IntersectionObserver(
    (entries) => entries.forEach((e) => e.isIntersecting && setDay(+e.target.dataset.day)),
    { rootMargin: "-40% 0px -55% 0px" }
  );
  days.forEach((d) => watcher.observe(d));
  const jump = (s) => {
    const first = days.find((d) => d.dataset.stops.split(" ").includes(s.dataset.stop));
    first?.scrollIntoView({ behavior: "smooth" });
  };
  stops.forEach((s) => {
    s.addEventListener("click", () => jump(s));
    s.addEventListener("keydown", (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), jump(s)));
  });
}

// 5. Galleries: full-screen viewer and a gentle drift on the offset photos.
const shots = [...document.querySelectorAll(".gallery .shot")].filter((s) => s.querySelector("img"));
if (shots.length) {
  const lb = document.createElement("div");
  lb.className = "lightbox";
  lb.setAttribute("role", "dialog");
  lb.setAttribute("aria-modal", "true");
  lb.innerHTML = '<img alt=""><div class="lb-cap"></div><button class="lb-close" aria-label="Close">✕</button><button class="lb-prev" aria-label="Previous photo">←</button><button class="lb-next" aria-label="Next photo">→</button>';
  document.body.appendChild(lb);
  const img = lb.querySelector("img"), cap = lb.querySelector(".lb-cap");
  let at = 0, opener = null;
  const show = (i) => {
    at = (i + shots.length) % shots.length;
    const s = shots[at], src = s.querySelector("img");
    img.src = src.currentSrc || src.src;
    img.alt = src.alt;
    cap.innerHTML = s.querySelector("figcaption").innerHTML;
  };
  const open = (i) => { opener = document.activeElement; show(i); lb.classList.add("open"); document.body.style.overflow = "hidden"; lb.querySelector(".lb-close").focus(); };
  const close = () => { lb.classList.remove("open"); document.body.style.overflow = ""; opener?.focus?.(); };
  shots.forEach((s, i) => {
    const ph = s.querySelector(".photo");
    ph.tabIndex = 0;
    ph.setAttribute("role", "button");
    ph.setAttribute("aria-label", "View photo: " + s.querySelector("img").alt);
    ph.addEventListener("click", () => open(i));
    ph.addEventListener("keydown", (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), open(i)));
  });
  lb.querySelector(".lb-close").addEventListener("click", close);
  lb.querySelector(".lb-prev").addEventListener("click", () => show(at - 1));
  lb.querySelector(".lb-next").addEventListener("click", () => show(at + 1));
  lb.addEventListener("click", (e) => e.target === lb && close());
  document.addEventListener("keydown", (e) => {
    if (!lb.classList.contains("open")) return;
    if (e.key === "Escape") close();
    if (e.key === "ArrowLeft") show(at - 1);
    if (e.key === "ArrowRight") show(at + 1);
  });

  const drifters = [...document.querySelectorAll("[data-drift]")];
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (drifters.length && !calm) {
    let ticking = false;
    const drift = () => {
      ticking = false;
      if (innerWidth < 960) return;
      const mid = innerHeight / 2;
      drifters.forEach((d) => {
        const r = d.getBoundingClientRect();
        if (r.bottom < -200 || r.top > innerHeight + 200) return;
        const off = (r.top + r.height / 2 - mid) * -0.06;
        d.style.transform = `translateY(${off.toFixed(1)}px)`;
      });
    };
    addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(drift); } }, { passive: true });
    drift();
  }
}
