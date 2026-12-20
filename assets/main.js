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

// 3b. Home film: sound toggle.
const teaser = document.getElementById("teaser");
const soundBtn = document.querySelector(".sound-toggle");
if (teaser && soundBtn) {
  soundBtn.addEventListener("click", () => {
    teaser.muted = !teaser.muted;
    if (!teaser.muted) teaser.play();
    soundBtn.textContent = teaser.muted ? "Sound off" : "Sound on";
    soundBtn.setAttribute("aria-pressed", String(!teaser.muted));
    soundBtn.setAttribute("aria-label", teaser.muted ? "Turn sound on" : "Turn sound off");
  });
}

// 4. Journey page: highlight the current stop on the island map.
const chapters = [...document.querySelectorAll(".chapter[data-stop]")];
const legend = document.querySelector(".map-legend");
if (chapters.length) {
  const stops = [...document.querySelectorAll(".island .stop")];
  const setActive = (id) => {
    const idx = chapters.findIndex((c) => c.dataset.stop === id);
    stops.forEach((s) => {
      const i = chapters.findIndex((c) => c.dataset.stop === s.dataset.stop);
      s.classList.toggle("active", i === idx);
      s.classList.toggle("done", i < idx);
    });
    if (legend) {
      const c = chapters[idx];
      legend.innerHTML = `<strong>${c.querySelector("h2").textContent}</strong> · ${c.querySelector(".when").textContent}`;
    }
  };
  const watcher = new IntersectionObserver(
    (entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.dataset.stop)),
    { rootMargin: "-45% 0px -50% 0px" }
  );
  chapters.forEach((c) => watcher.observe(c));
  stops.forEach((s) => s.addEventListener("click", () => {
    document.getElementById(s.dataset.stop)?.scrollIntoView({ behavior: "smooth" });
  }));
}
