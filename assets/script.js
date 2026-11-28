/* UNDERFOOT — scroll-driven scenes + forms. No dependencies. */
(() => {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = t => t * t * (3 - 2 * t);
  const win = (p, a, b) => clamp((p - a) / (b - a));

  /* ---------- mobile nav ---------- */
  const toggle = document.querySelector(".menu-toggle");
  const links = document.querySelector(".nav-links");
  if (toggle && links) {
    toggle.addEventListener("click", () => {
      const open = links.classList.toggle("open");
      toggle.setAttribute("aria-expanded", String(open));
    });
  }

  /* ---------- reveal on enter ---------- */
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
  }), { threshold: 0.18 });
  document.querySelectorAll(".reveal, .tile").forEach(el => io.observe(el));

  /* ---------- statement: words light up as you scroll ---------- */
  const big = document.querySelector(".statement .big");
  let words = [];
  if (big) {
    big.innerHTML = big.textContent.trim().split(/\s+/).map(w => `<span>${w}</span>`).join(" ");
    words = [...big.querySelectorAll("span")];
  }

  /* ---------- scenes ---------- */
  const progressOf = el => {
    const r = el.getBoundingClientRect();
    const span = el.offsetHeight - window.innerHeight;
    return span > 0 ? clamp(-r.top / span) : 0;
  };

  const heroImg = document.querySelector(".hero-visual img");
  const pressure = document.querySelector(".pressure");
  const process = document.querySelector(".process");
  const explodes = [...document.querySelectorAll(".explode")];

  // pressure scene setup
  let heats = [], phases = [], cop, copLen = 0, copHead, readPhase, readCount;
  if (pressure) {
    heats = [...pressure.querySelectorAll(".heat")];
    phases = [...pressure.querySelectorAll(".phase-list li")];
    cop = pressure.querySelector(".cop");
    copHead = pressure.querySelector(".cop-head");
    if (cop) { copLen = cop.getTotalLength(); cop.style.strokeDasharray = `${copLen}`; }
    readPhase = pressure.querySelector("[data-read='phase']");
    readCount = pressure.querySelector("[data-read='count']");
  }
  const PHASES = ["Heel strike", "Midstance", "Forefoot loading", "Toe-off"];

  function frame() {
    const vh = window.innerHeight;

    if (heroImg && !reduce) {
      const y = clamp(window.scrollY / vh, 0, 1.2);
      heroImg.style.transform = `translateY(${y * 70}px) rotate(${-6 + y * 10}deg) scale(${1 - y * 0.08})`;
    }

    if (big && words.length) {
      const r = big.getBoundingClientRect();
      const p = clamp((vh * 0.85 - r.top) / (r.height + vh * 0.35));
      const n = Math.round(p * words.length);
      words.forEach((w, i) => w.classList.toggle("on", i < n));
    }

    if (pressure) {
      const p = progressOf(pressure);
      let active = 0;
      heats.forEach(h => {
        const a = +h.dataset.a, b = +h.dataset.b;
        const t = win(p, a, b);
        const v = Math.sin(Math.PI * t);
        h.style.opacity = (v * 0.9).toFixed(3);
        h.setAttribute("r", (8 + v * 10).toFixed(1));
        if (v > 0.25) active++;
      });
      const ph = p < 0.3 ? 0 : p < 0.55 ? 1 : p < 0.8 ? 2 : 3;
      phases.forEach((li, i) => li.classList.toggle("on", i === ph));
      if (cop) {
        const t = ease(win(p, 0.06, 0.92));
        cop.style.strokeDashoffset = `${copLen * (1 - t)}`;
        const pt = cop.getPointAtLength(copLen * t);
        copHead.setAttribute("cx", pt.x); copHead.setAttribute("cy", pt.y);
        copHead.style.opacity = t > 0.001 ? 1 : 0;
      }
      if (readPhase) readPhase.textContent = PHASES[ph];
      if (readCount) readCount.textContent = `${active} / 7`;
    }

    if (process) {
      const p = progressOf(process);
      const stage = p < 0.34 ? 0 : p < 0.67 ? 1 : 2;
      process.querySelectorAll(".process-stage figure").forEach((f, i) => f.classList.toggle("on", i === stage));
      process.querySelectorAll(".process-steps div").forEach((d, i) => d.classList.toggle("on", i <= stage));
      process.querySelector(".process-steps").style.setProperty("--p", clamp(p * 1.06).toFixed(3));
    }

    explodes.forEach(sec => {
      const p = ease(win(progressOf(sec), 0.12, 0.7));
      const layers = [...sec.querySelectorAll(".stack img")];
      const gap = sec.querySelector(".stack").offsetHeight * (+sec.dataset.gap || 0.22);
      const mid = (layers.length - 1) / 2;
      layers.forEach((img, i) => {
        img.style.transform = `translateY(${((mid - i) * gap * p).toFixed(1)}px)`;
      });
      sec.querySelectorAll(".callout").forEach(c => c.classList.toggle("on", p > (+c.dataset.at || 0.6)));
    });
  }

  let ticking = false;
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { frame(); ticking = false; }); } };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  frame();

  /* ---------- forms (Formspree, async) ---------- */
  document.querySelectorAll("form[data-formspree]").forEach(form => {
    const status = form.querySelector(".form-status");
    form.addEventListener("submit", async e => {
      e.preventDefault();
      const btn = form.querySelector("[type=submit]");
      const label = btn.innerHTML;
      btn.disabled = true; btn.textContent = "Sending…";
      status.textContent = ""; status.classList.remove("err");
      try {
        const res = await fetch(form.action, { method: "POST", body: new FormData(form), headers: { Accept: "application/json" } });
        if (!res.ok) throw new Error();
        form.reset();
        status.textContent = form.dataset.thanks || "Thank you — you're on the list.";
      } catch (_) {
        status.textContent = "Something went wrong. Please try again, or email underfoot-co@proton.me.";
        status.classList.add("err");
      } finally {
        btn.disabled = false; btn.innerHTML = label;
      }
    });
  });
})();
