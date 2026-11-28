/* UNDERFOOT — script.js
   Small progressive-enhancement interactions; the page content remains readable without JS.
*/
(() => {
  // Mobile navigation
  const menuButton = document.querySelector(".menu-toggle");
  const nav = document.querySelector("#primary-nav");
  if (menuButton && nav) {
    menuButton.addEventListener("click", () => {
      const open = menuButton.getAttribute("aria-expanded") === "true";
      menuButton.setAttribute("aria-expanded", String(!open));
      menuButton.setAttribute("aria-label", open ? "Open navigation" : "Close navigation");
      nav.classList.toggle("is-open", !open);
    });
    nav.querySelectorAll("a").forEach(link => link.addEventListener("click", () => {
      nav.classList.remove("is-open");
      menuButton.setAttribute("aria-expanded", "false");
      menuButton.setAttribute("aria-label", "Open navigation");
    }));
  }

  // Video: only create the YouTube iframe when the visitor presses play.
  const videoFrame = document.querySelector(".video-frame");
  if (videoFrame) {
    const rawUrl = videoFrame.dataset.videoUrl || "";
    const placeholder = videoFrame.querySelector(".video-placeholder");
    const getEmbedUrl = value => {
      if (!value || value.includes("[VIDEO_URL]")) return "";
      try {
        const url = new URL(value, window.location.href);
        let id = "";
        if (url.hostname.includes("youtu.be")) id = url.pathname.slice(1);
        else if (url.hostname.includes("youtube.com")) {
          if (url.pathname.startsWith("/embed/")) id = url.pathname.split("/")[2];
          else id = url.searchParams.get("v") || "";
        }
        return id ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0` : "";
      } catch (_) { return ""; }
    };
    const embedUrl = getEmbedUrl(rawUrl);
    if (placeholder && embedUrl) {
      const play = document.createElement("button");
      play.type = "button";
      play.className = "video-placeholder";
      play.setAttribute("aria-label", "Play Underfoot product video");
      play.innerHTML = '<span class="video-play" aria-hidden="true">▶</span><span class="video-placeholder-title">UNDERFOOT / PRODUCT OVERVIEW</span><span>Play product overview</span>';
      play.addEventListener("click", () => {
        const iframe = document.createElement("iframe");
        iframe.src = embedUrl;
        iframe.title = "Underfoot product overview";
        iframe.loading = "lazy";
        iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
        iframe.allowFullscreen = true;
        videoFrame.replaceChildren(iframe);
      }, { once: true });
      placeholder.replaceWith(play);
    }
  }

  // Signup interest selector
  const modeButtons = document.querySelectorAll(".mode-button");
  const interestInput = document.querySelector("#interest-type");
  const submitButton = document.querySelector(".form-submit");
  modeButtons.forEach(button => button.addEventListener("click", () => {
    modeButtons.forEach(item => {
      item.classList.toggle("is-active", item === button);
      item.setAttribute("aria-pressed", String(item === button));
    });
    if (interestInput) interestInput.value = button.dataset.interest;
    if (submitButton) {
      submitButton.innerHTML = button.dataset.interest.startsWith("Request")
        ? 'Request a demo <span aria-hidden="true">↗</span>'
        : 'Join the waitlist <span aria-hidden="true">↗</span>';
    }
  }));

  // Formspree submission: async so the visitor stays on the page.
  const form = document.querySelector("#interest-form");
  const status = document.querySelector("#form-status");
  if (form && status) {
    form.addEventListener("submit", async event => {
      event.preventDefault();
      const endpoint = form.getAttribute("action") || "";
      if (!endpoint || endpoint.includes("[FORMSPREE_URL]")) {
        status.textContent = "Form setup needed: add your Formspree endpoint to the form action.";
        status.classList.add("is-error");
        return;
      }
      const submit = form.querySelector('[type="submit"]');
      const original = submit.innerHTML;
      submit.disabled = true;
      submit.textContent = "Sending…";
      status.textContent = "";
      status.classList.remove("is-error");
      try {
        const response = await fetch(endpoint, {
          method: "POST",
          body: new FormData(form),
          headers: { Accept: "application/json" }
        });
        if (!response.ok) throw new Error("Submission failed");
        form.reset();
        if (interestInput) interestInput.value = "Pre-order [PRICE]";
        modeButtons.forEach((button, index) => {
          button.classList.toggle("is-active", index === 0);
          button.setAttribute("aria-pressed", String(index === 0));
        });
        submit.innerHTML = original;
        status.textContent = "Thank you — you're on our list. We'll be in touch.";
      } catch (_) {
        status.textContent = "Sorry, something went wrong. Please try again in a moment.";
        status.classList.add("is-error");
      } finally {
        submit.disabled = false;
        if (submit.textContent === "Sending…") submit.innerHTML = original;
      }
    });
  }
})();
