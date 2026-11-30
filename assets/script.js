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

  /* ---------- scroll-scrubbed frame sequences (canvas.seq) ---------- */
  const seqs = [...document.querySelectorAll("canvas.seq")].map(cv => {
    const n = +cv.dataset.n, pat = cv.dataset.seq;
    const src = i => pat.replace("###", String(i + 1).padStart(3, "0"));
    const imgs = new Array(n), ctx = cv.getContext("2d");
    const sec = cv.closest(".scene");
    const s = { cv, n, imgs, ctx, sec, started: false, last: -1 };
    s.load = () => {
      if (s.started) return; s.started = true;
      // coarse-to-fine so scrubbing works before everything has arrived
      const order = [];
      for (const step of [16, 8, 4, 2, 1]) for (let i = 0; i < n; i += step) if (!order.includes(i)) order.push(i);
      if (!order.includes(n - 1)) order.splice(1, 0, n - 1);
      let k = 0;
      const next = () => {
        if (k >= order.length) return;
        const i = order[k++], im = new Image();
        im.decoding = "async"; im.src = src(i);
        im.onload = () => { imgs[i] = im; s.lastKey = null; onScroll(); next(); };
        im.onerror = next;
      };
      for (let c = 0; c < 4; c++) next();
    };
    const near = i => { for (let d = 0; d < n; d++) { if (imgs[i - d]) return i - d; if (imgs[i + d]) return i + d; } return -1; };
    s.cover = "fit" in cv.dataset;
    s.fit = () => {
      if (!s.cover) return;
      const phone = window.matchMedia("(max-width: 600px)").matches;
      const W = phone ? 1000 : 1120, H = phone ? 800 : 630;
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; s.lastKey = null; }
    };
    s.fit();
    window.addEventListener("resize", () => { s.fit(); onScroll(); });
    const blit = (im, alpha) => {
      ctx.globalAlpha = alpha;
      if (!s.cover) { ctx.drawImage(im, 0, 0, cv.width, cv.height); return; }
      const ir = im.naturalWidth / im.naturalHeight, cr = cv.width / cv.height;
      let sw = im.naturalWidth, sh = im.naturalHeight, sx = 0, sy = 0;
      if (ir > cr) { sw = sh * cr; sx = (im.naturalWidth - sw) / 2; } else { sh = sw / cr; sy = (im.naturalHeight - sh) / 2; }
      ctx.drawImage(im, sx, sy, sw, sh, 0, 0, cv.width, cv.height);
    };
    s.draw = p => {
      const f = clamp(s.map(clamp(p))) * (n - 1), i = Math.floor(f), a = f - i;
      const key = Math.round(f * 8);
      if (key === s.lastKey) return; s.lastKey = key;
      const j = imgs[i] ? i : near(i);
      if (j < 0) return;
      ctx.clearRect(0, 0, cv.width, cv.height);
      blit(imgs[j], 1);
      if (j === i && a > 0.04 && imgs[i + 1]) blit(imgs[i + 1], a);
      ctx.globalAlpha = 1;
      s.last = j;
    };
    // data-slow="a-b:w" gives frames a..b w times the scroll of the others
    s.map = p => p;
    if (cv.dataset.slow) {
      const [rg, w] = cv.dataset.slow.split(":"); const [a, b] = rg.split("-").map(x => +x - 1); const W = +w;
      const total = (n - 1) + (b - a) * (W - 1), cut1 = a / total, cut2 = (a + (b - a) * W) / total;
      s.map = p => p < cut1 ? p * total / (n - 1) : p < cut2 ? (a + (p * total - a) / W) / (n - 1) : (p * total - (b - a) * (W - 1)) / (n - 1);
    }
    if ("eager" in cv.dataset) s.load();
    return s;
  });
  if ("IntersectionObserver" in window) {
    const lio = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { const s = seqs.find(q => q.cv === e.target); if (s) s.load(); lio.unobserve(e.target); }
    }), { rootMargin: "150% 0px" });
    seqs.forEach(s => lio.observe(s.cv));
  } else seqs.forEach(s => s.load());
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

    seqs.forEach(s => { const r = progressOf(s.sec); s.draw(s.sec.classList.contains("hero") ? clamp(r / 0.85) : s.sec.classList.contains("process") ? clamp((r - 0.08) / 0.92) : r); });

    if (big && words.length) {
      const st = big.closest(".statement");
      const p = st.offsetHeight > vh * 1.2 ? win(progressOf(st), 0.04, 0.7) : clamp((vh * 0.85 - big.getBoundingClientRect().top) / (big.offsetHeight + vh * 0.35));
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
      const raw = progressOf(process), INTRO = 0.08;
      const intro = 1 - clamp(raw / INTRO); const iv = intro * intro * (3 - 2 * intro);
      process.querySelector(".scene-pin").style.setProperty("--intro", iv.toFixed(3));
      const pc = seqs.find(q => q.sec === process), n = pc.n, p = clamp((raw - INTRO) / (1 - INTRO)), fr = 1 + pc.map(p) * (n - 1);
      process.querySelectorAll(".pstep").forEach(d => d.classList.toggle("on", fr >= +d.dataset.from - 0.5 && fr < +d.dataset.to + 0.5));
      process.querySelector(".process-bar").style.setProperty("--p", p.toFixed(3));
    }

    explodes.forEach(sec => {
      const p = ease(win(progressOf(sec), 0.12, 0.7));
      const layers = [...sec.querySelectorAll(".stack img")];
      const gap = sec.querySelector(".stack").offsetHeight * Math.min(+sec.dataset.gap || 0.22, innerWidth < 900 ? 0.42 : 9);
      const mid = (layers.length - 1) / 2;
      layers.forEach((img, i) => {
        img.style.transform = `translateY(${((mid - i) * gap * p).toFixed(1)}px)`;
      });
      sec.querySelectorAll(".callout").forEach(c => {
        c.classList.toggle("on", p > (+c.dataset.at || 0.6));
        if (c.dataset.layer !== undefined) c.style.transform = `translateY(${((mid - +c.dataset.layer) * gap * p).toFixed(1)}px)`;
      });
    });
  }


  /* ---------- play / skip chips on every pinned animation ---------- */
  const navH = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--nav")) || 92;
  let player = null;
  const stopPlay = () => { if (player) { cancelAnimationFrame(player.raf); player.btn.classList.remove("playing"); player.btn.innerHTML = player.label; player = null; } };
  ["wheel", "touchstart", "keydown"].forEach(ev => window.addEventListener(ev, e => { if (player && !(e.target.closest && e.target.closest(".scene-ctrl"))) stopPlay(); }, { passive: true }));
  const pinned = [...document.querySelectorAll("section[data-play]")].map(sec => {
    const host = sec.querySelector(".hero-pin, .scene-pin") || sec.querySelector(":scope > .wrap");
    const box = document.createElement("div");
    box.className = "scene-ctrl" + (sec.matches(".hero, .pressure, .explode.dark") ? " on-dark" : "");
    box.innerHTML = '<button type="button" class="ctrl-play"><span aria-hidden="true">▶</span> Play</button><button type="button" class="ctrl-skip">Skip animation <span aria-hidden="true">↓</span></button>';
    host.appendChild(box);
    const endY = () => sec.offsetTop + sec.offsetHeight - window.innerHeight + 1;
    const play = box.querySelector(".ctrl-play"), skip = box.querySelector(".ctrl-skip");
    const label = play.innerHTML;
    skip.addEventListener("click", () => { stopPlay(); window.scrollTo({ top: sec.offsetTop + sec.offsetHeight - navH() + 2, behavior: "instant" }); });
    play.addEventListener("click", () => {
      if (player && player.btn === play) { stopPlay(); return; }
      stopPlay();
      const y0 = window.scrollY, y1 = endY(), dur = (+sec.dataset.play || 5) * 1000 * Math.max(0.15, (y1 - y0) / Math.max(1, y1 - sec.offsetTop));
      const t0 = performance.now();
      player = { btn: play, label, raf: 0 };
      play.classList.add("playing"); play.innerHTML = '<span aria-hidden="true">❚❚</span> Pause';
      const step = t => {
        const u = Math.min(1, (t - t0) / dur);
        window.scrollTo({ top: y0 + (y1 - y0) * u, behavior: "instant" });
        if (u < 1 && player) player.raf = requestAnimationFrame(step); else stopPlay();
      };
      player.raf = requestAnimationFrame(step);
    });
    return { sec, box };
  });
  /* ---------- "scroll" hints: on the scroll-driven scenes, and at the top of every page ---------- */
  const hintHTML = '<span class="mono">Scroll</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  const hints = [...document.querySelectorAll("section[data-hint]")].map(sec => {
    const host = sec.querySelector(".hero-pin, .scene-pin") || sec.querySelector(":scope > .wrap");
    const el = document.createElement("div");
    el.className = "scroll-hint" + (sec.matches(".hero, .pressure, .explode.dark") ? " on-dark" : "");
    el.setAttribute("aria-hidden", "true"); el.innerHTML = hintHTML;
    host.appendChild(el);
    return { sec, el };
  });
  let pageHint = null;
  if (!document.querySelector("section[data-hint]")) {
    pageHint = document.createElement("div");
    pageHint.className = "scroll-hint page"; pageHint.setAttribute("aria-hidden", "true"); pageHint.innerHTML = hintHTML;
    document.body.appendChild(pageHint);
  }
  const toTop = document.querySelector(".to-top");
  const dock = document.createElement("div");
  dock.className = "dock";
  const onBiz = /business\.html$/.test(location.pathname), onWait = /waitlist\.html$/.test(location.pathname);
  const dockHref = onBiz || onWait ? "#signup" : "waitlist.html";
  const dockLabel = onBiz ? "Request a demo" : onWait ? "Get on the list" : "Join the waitlist";
  dock.innerHTML = `<a class="dock-cta" href="${dockHref}">${dockLabel} <span aria-hidden="true">↗</span></a><a class="dock-top" href="#main" aria-label="Back to top"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg></a>`;
  document.body.appendChild(dock);
  function ctrls() {
    const top = navH() + 2;
    pinned.forEach(({ sec, box }) => {
      const r = sec.getBoundingClientRect();
      const p = progressOf(sec);
      box.classList.toggle("show", r.top <= top && r.bottom >= window.innerHeight - 2 && p < 0.96);
    });
    hints.forEach(({ sec, el }) => {
      const r = sec.getBoundingClientRect();
      el.classList.toggle("show", r.top <= top && r.bottom >= window.innerHeight - 2 && progressOf(sec) < 0.9);
    });
    if (pageHint) pageHint.classList.toggle("show", window.scrollY < 60 && document.documentElement.scrollHeight > window.innerHeight * 1.25);
    if (toTop) toTop.classList.toggle("show", window.scrollY > window.innerHeight * 1.2);
    const nearEnd = window.scrollY + window.innerHeight > document.documentElement.scrollHeight - 140;
    const proc = document.querySelector(".process");
    let inProc = false;
    if (proc) { const r = proc.getBoundingClientRect(); inProc = r.top < window.innerHeight * 0.5 && r.bottom > window.innerHeight * 0.6; }
    document.body.classList.toggle("in-process", inProc);
    const dockOn = window.scrollY > window.innerHeight * (document.querySelector(".hero.scene") ? 1.4 : 0.5) && !nearEnd && !inProc;
    dock.classList.toggle("show", dockOn);
    document.body.classList.toggle("dock-on", dockOn);
  }

  let ticking = false;
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { frame(); ctrls(); ticking = false; }); } };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  frame(); ctrls();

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

/* MVP video modal */
(() => {
  const dlg = document.querySelector(".vid-modal");
  if (!dlg || typeof dlg.showModal !== "function") return;
  const vid = dlg.querySelector("video");
  const close = () => { vid.pause(); dlg.close(); };
  document.querySelectorAll("[data-video]").forEach(b => b.addEventListener("click", () => {
    dlg.showModal(); document.documentElement.classList.add("vid-open");
    const p = vid.play(); if (p && p.catch) p.catch(() => {});
  }));
  dlg.querySelector(".vid-close").addEventListener("click", close);
  dlg.addEventListener("click", e => { if (e.target === dlg) close(); });
  dlg.addEventListener("close", () => { vid.pause(); document.documentElement.classList.remove("vid-open"); });
})();
