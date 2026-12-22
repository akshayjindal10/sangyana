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

// 3b. Home hero video: starts silent (browsers require it). "Sound on" lets the
//     sound of the water in; it fades away as you scroll down past the hero,
//     and comes back if you scroll up again.
const heroVideo = document.getElementById("hero-video");
const soundBtn = document.querySelector(".sound-toggle");
if (heroVideo && soundBtn) {
  const label = soundBtn.querySelector(".sound-label");
  const hero = heroVideo.closest(".hero");
  let soundOn = false;
  let audioCtx = null, gain = null;

  // Web Audio gives a smooth volume on every browser (iPhones ignore video.volume).
  const setupAudio = () => {
    if (audioCtx) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audioCtx = new Ctx();
    gain = audioCtx.createGain();
    gain.gain.value = 0;
    audioCtx.createMediaElementSource(heroVideo).connect(gain).connect(audioCtx.destination);
  };

  // 1 at the top of the page, 0 once the hero has scrolled 80% out of view.
  const scrollVolume = () => {
    const h = hero.offsetHeight || window.innerHeight;
    const v = 1 - window.scrollY / (h * 0.8);
    return Math.max(0, Math.min(1, v)) ** 1.6; // ease so the fade feels natural
  };

  const applyVolume = (ramp = 0.25) => {
    const target = soundOn ? scrollVolume() : 0;
    if (gain) gain.gain.setTargetAtTime(target, audioCtx.currentTime, ramp / 3);
    else heroVideo.volume = target;
  };

  soundBtn.addEventListener("click", () => {
    soundOn = !soundOn;
    setupAudio();
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
    heroVideo.muted = false; // gain node controls what we actually hear
    heroVideo.play();
    applyVolume(0.8);        // gentle fade in or out on toggle
    label.textContent = soundOn ? "Sound on" : "Sound off";
    soundBtn.setAttribute("aria-pressed", String(soundOn));
    soundBtn.setAttribute("aria-label", soundOn ? "Turn sound off" : "Turn sound on");
  });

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
const shots = [...document.querySelectorAll(".gallery .shot")];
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
