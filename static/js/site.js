/* Progressive enhancement only: every page is complete without this file. */
(() => {
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");

  /* header: solid once the page has moved */
  const header = $("[data-header]");
  const mark = document.createElement("div");
  mark.className = "scroll-mark";
  document.body.prepend(mark);
  new IntersectionObserver(([entry]) => header.classList.toggle("solid", !entry.isIntersecting)).observe(mark);

  /* mobile menu */
  const menu = $("[data-menu]");
  const setMenu = (open) => {
    menu.setAttribute("aria-expanded", open);
    header.classList.toggle("open", open);
  };
  menu.addEventListener("click", () => {
    const open = menu.getAttribute("aria-expanded") !== "true";
    setMenu(open);
    if (open) $(".nav a", header).focus(); // the links precede the button in the tab order
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && header.classList.contains("open")) {
      setMenu(false);
      menu.focus();
    }
  });
  document.addEventListener("click", (event) => {
    if (header.classList.contains("open") && !header.contains(event.target)) setMenu(false);
  });
  header.addEventListener("focusout", (event) => {
    if (event.relatedTarget && !header.contains(event.relatedTarget)) setMenu(false);
  });
  matchMedia("(min-width: 1120px)").addEventListener("change", () => setMenu(false));

  /* play dialog */
  const dialog = $("#play");
  $$("[data-play]").forEach((link) => link.addEventListener("click", (event) => {
    if (!dialog.showModal) return;
    event.preventDefault();
    setMenu(false);
    dialog.showModal();
  }));
  dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });

  /* a short message near the foot of the window; inside the dialog when that is open, so it is not covered */
  const toast = (text) => {
    $(".toast")?.remove();
    const box = document.createElement("div");
    box.className = "toast";
    box.setAttribute("role", "status");
    (dialog.open ? dialog : document.body).append(box);
    box.textContent = text;
    setTimeout(() => box.remove(), 2200);
  };

  /* copy buttons exist only where an address is configured */
  $$("[data-copy]").forEach((button) => button.addEventListener("click", async () => {
    const label = button.firstChild;
    try {
      await navigator.clipboard.writeText(button.dataset.copy);
      label.textContent = "copied";
      toast("address copied");
    } catch { // clipboard access refused: select the address and use the older method
      const code = button.parentElement.querySelector("code");
      getSelection().selectAllChildren(code);
      const copied = document.execCommand("copy");
      label.textContent = copied ? "copied" : "selected";
      toast(copied ? "address copied" : "address selected");
    }
    setTimeout(() => { label.textContent = "copy"; }, 2000);
  }));

  /* showcase */
  const carousel = $("[data-carousel]");
  if (carousel) {
    const track = $(".track", carousel);
    const slides = $$(".slide", track);
    const title = $("[data-show-title]");
    let current = -1;
    let moving = 0; // timer: non-zero while a requested move is in progress
    const offset = (slide) => slide.offsetLeft - (track.clientWidth - slide.offsetWidth) / 2;
    const select = (index) => {
      if (index === current) return;
      current = index;
      slides.forEach((slide, i) => slide.classList.toggle("active", i === index));
      title.textContent = slides[index].dataset.title;
    };
    const go = (index, smooth = true) => track.scrollTo({
      left: offset(slides[index]), behavior: smooth && !reduced.matches ? "smooth" : "instant",
    });
    const nearest = () => slides.reduce((best, slide, i) =>
      Math.abs(offset(slide) - track.scrollLeft) < Math.abs(offset(slides[best]) - track.scrollLeft) ? i : best, 0);
    let queued = false;
    track.addEventListener("scroll", () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        if (moving) settle(160);
        else select(nearest());
      });
    }, { passive: true });
    const settle = (delay) => {
      clearTimeout(moving);
      moving = setTimeout(() => { moving = 0; select(nearest()); }, delay);
    };
    const move = (step) => {
      select((current + step + slides.length) % slides.length);
      settle(1000); // released sooner once scrolling stops
      go(current);
    };
    $$("[data-step]", carousel).forEach((button) => button.addEventListener("click", () => move(+button.dataset.step)));
    track.addEventListener("keydown", (event) => {
      const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
      if (step) { event.preventDefault(); move(step); }
    });
    addEventListener("resize", () => go(current, false));
    carousel.classList.add("ready");
    $(".arrows", carousel).hidden = false;
    go(1, false);
    select(1);
  }

  /* headings arrive letter by letter, then return to plain text */
  if (!reduced.matches) {
    const reveal = new IntersectionObserver((entries) => entries.forEach(({ isIntersecting, target }) => {
      if (!isIntersecting) return;
      reveal.unobserve(target);
      const text = target.textContent;
      let n = 0;
      target.setAttribute("aria-label", text);
      target.replaceChildren(...text.split(/(\s+)/).map((part) => {
        if (!part.trim()) return part;
        const word = document.createElement("span");
        word.className = "word";
        word.setAttribute("aria-hidden", "true");
        for (const char of part) {
          const letter = document.createElement("i");
          letter.style.setProperty("--n", n++);
          letter.textContent = char;
          word.append(letter);
        }
        return word;
      }));
      setTimeout(() => { target.textContent = text; target.removeAttribute("aria-label"); }, n * 25 + 500);
    }));
    $$("main h1:not(.sr), main h2:not([data-show-title])").filter((h) => !h.children.length).forEach((h) => reveal.observe(h));
  }

  /* living artwork: petals and lanterns on the home page, sparks and gate light on the gateway page.
     Positions are fractions of the picture, for the wide and the tall version. */
  const SCENES = {
    petals: {
      wide: { lamps: [[.144, .894, .06], [.91, .594, .07]] },
      tall: { lamps: [[.074, .775, .09], [.833, .629, .09]] },
    },
    gate: {
      wide: { lamps: [[.748, .698, .035]], gate: [.855, .47, .05, .23] },
      tall: { lamps: [[.37, .721, .05], [.791, .69, .05]], gate: [.568, .571, .07, .125] },
    },
  };
  const hero = $("[data-scene]");
  if (hero && !reduced.matches) {
    const art = $(".art", hero);
    const canvas = document.createElement("canvas");
    const pen = canvas.getContext("2d");
    const kind = hero.dataset.scene;
    const wideView = matchMedia("(min-width: 1024px)");
    const random = (low, high) => low + Math.random() * (high - low);
    let width, height, place, bits, frame = 0, last = 0;
    canvas.setAttribute("aria-hidden", "true");
    hero.classList.add("scene");
    art.append(canvas);

    const petal = (anywhere) => ({
      x: random(0, 1.15), y: anywhere ? random(0, 1) : -.05, size: random(3, 8), turn: random(0, 6), spin: random(-1.5, 1.5),
      flip: random(0, 6), fall: random(.035, .08), drift: random(-.05, -.02), colour: ["#ffc4e4", "#f78fc6", "#ffdcef"][Math.floor(random(0, 3))],
    });
    const spark = (anywhere) => {
      const [x, y, w, h] = place.gate;
      const life = random(2.5, 5);
      return { x: x + random(-w, w), y: y + random(-h, h), size: random(2, 5), age: anywhere ? random(0, life) : 0, life,
        dx: random(-.03, .012), dy: random(-.07, -.015), colour: ["#ffb629", "#8fe9ff", "#fff3c4"][Math.floor(random(0, 3))] };
    };
    const make = kind === "gate" ? spark : petal;
    const resize = () => {
      const ratio = Math.min(devicePixelRatio, 1.5);
      width = art.clientWidth;
      height = art.clientHeight;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      pen.setTransform(ratio, 0, 0, ratio, 0, 0);
      place = SCENES[kind][wideView.matches ? "wide" : "tall"];
      bits = Array.from({ length: wideView.matches ? 30 : 16 }, () => make(true));
    };
    const glow = (x, y, radius, colour, strength) => {
      const light = pen.createRadialGradient(x, y, 0, x, y, radius);
      light.addColorStop(0, `rgb(${colour} / ${strength})`);
      light.addColorStop(1, `rgb(${colour} / 0)`);
      pen.fillStyle = light;
      pen.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    };
    const draw = (now) => {
      frame = requestAnimationFrame(draw);
      const step = Math.min((now - last) / 1000, .05);
      const t = now / 1000;
      last = now;
      pen.clearRect(0, 0, width, height);
      pen.globalCompositeOperation = "lighter";
      place.lamps.forEach(([x, y, r], i) => {
        const flicker = .3 + .1 * Math.sin(t * 2.3 + i * 2) + .07 * Math.sin(t * 7.1 + i) + .04 * Math.sin(t * 13.7);
        glow(x * width, y * height, r * width * 1.6, "255 160 60", flicker);
      });
      if (place.gate) glow(place.gate[0] * width, place.gate[1] * height, place.gate[3] * height * 2, "120 220 255", .16 + .09 * Math.sin(t * 1.2));
      pen.globalCompositeOperation = "source-over";
      bits.forEach((bit, i) => {
        if (kind === "gate") {
          bit.age += step;
          bit.x += bit.dx * step;
          bit.y += bit.dy * step;
          if (bit.age > bit.life) { bits[i] = spark(false); return; }
          pen.globalAlpha = Math.sin(Math.PI * bit.age / bit.life);
          pen.fillStyle = bit.colour;
          pen.fillRect(bit.x * width, bit.y * height, bit.size, bit.size);
          pen.globalAlpha = 1;
          return;
        }
        bit.y += bit.fall * step;
        bit.x += (bit.drift + .02 * Math.sin(t + bit.flip)) * step;
        if (bit.y > 1.05 || bit.x < -.05) { bits[i] = petal(false); return; }
        pen.save();
        pen.translate(bit.x * width, bit.y * height);
        pen.rotate(bit.turn + t * bit.spin);
        pen.scale(1, Math.max(.2, Math.abs(Math.cos(t * 1.4 + bit.flip))));
        pen.fillStyle = bit.colour;
        pen.fillRect(-bit.size / 2, -bit.size / 2, bit.size, bit.size);
        pen.restore();
      });
    };
    resize();
    new ResizeObserver(resize).observe(art);
    new IntersectionObserver(([entry]) => { // no work while the picture is out of view
      cancelAnimationFrame(frame);
      if (entry.isIntersecting) { last = performance.now(); frame = requestAnimationFrame(draw); }
    }).observe(hero);

    if (matchMedia("(hover: hover)").matches) {
      const shift = (x, y) => { art.style.setProperty("--px", `${x}%`); art.style.setProperty("--py", `${y}%`); };
      hero.addEventListener("pointermove", (event) => {
        const box = hero.getBoundingClientRect();
        shift((.5 - (event.clientX - box.left) / box.width) * 2, (.5 - (event.clientY - box.top) / box.height) * 2);
      });
      hero.addEventListener("pointerleave", () => shift(0, 0));
    }
  }

  /* changelog filter */
  const filters = $("[data-filters]");
  if (filters) {
    filters.hidden = false;
    const rows = $$("[data-category]");
    filters.addEventListener("click", (event) => {
      const button = event.target.closest("button");
      if (!button) return;
      $$("button", filters).forEach((b) => b.setAttribute("aria-pressed", b === button));
      const wanted = button.dataset.filter;
      rows.forEach((row) => { row.hidden = Boolean(wanted) && row.dataset.category !== wanted; });
      $("[data-none]").hidden = rows.some((row) => !row.hidden);
    });
  }

  /* server status: runs only when statusEndpoint is set in config/site.json.
     Missing or invalid values leave the "unavailable" text in place. */
  const endpoint = document.documentElement.dataset.status;
  const fields = $$("[data-live]");
  if (endpoint && fields.length) {
    fetch(endpoint, { signal: AbortSignal.timeout(8000) })
      .then((response) => { if (!response.ok) throw new Error(response.status); return response.json(); })
      .then((data) => fields.forEach((field) => {
        const value = field.dataset.live.split(".").reduce((node, key) => node?.[key], data);
        if (field.dataset.live === "online" && typeof value === "boolean") field.textContent = value ? "online" : "offline";
        else if (field.dataset.live === "updatedAt" && !Number.isNaN(Date.parse(value))) {
          field.textContent = new Date(value).toLocaleString("en-GB", { dateStyle: "long", timeStyle: "short" }).toLowerCase();
        } else if (Number.isFinite(value)) field.textContent = value.toLocaleString("en-GB");
      }))
      .catch(() => {});
  }
})();
