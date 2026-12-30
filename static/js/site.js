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

  /* a canvas over a picture, drawn only while the picture is on screen. draw(pen, at, unit, step, t):
     'at' turns a position in the picture (0..1) into canvas pixels, allowing for the edges object-fit crops away. */
  const overlay = (art, draw) => {
    const canvas = document.createElement("canvas");
    const pen = canvas.getContext("2d");
    const img = $("img", art);
    let frame = 0, last = 0, at, unit, width, height;
    canvas.className = "overlay";
    canvas.setAttribute("aria-hidden", "true");
    art.append(canvas);
    const fit = () => {
      const ratio = Math.min(devicePixelRatio, 1.5);
      width = art.clientWidth;
      height = art.clientHeight;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      pen.setTransform(ratio, 0, 0, ratio, 0, 0);
      const w = img.naturalWidth || +img.getAttribute("width"), h = img.naturalHeight || +img.getAttribute("height");
      const scale = Math.max(width / w, height / h);
      unit = w * scale;
      at = (x, y) => [(width - w * scale) / 2 + x * w * scale, (height - h * scale) / 2 + y * h * scale];
    };
    const tick = (now) => {
      frame = requestAnimationFrame(tick);
      const step = Math.min((now - last) / 1000, .05);
      last = now;
      pen.clearRect(0, 0, width, height);
      draw(pen, at, unit, step, now / 1000);
      pen.globalAlpha = 1;
    };
    fit();
    img.addEventListener("load", fit);
    new ResizeObserver(fit).observe(art);
    new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry.isIntersecting) { last = performance.now(); frame = requestAnimationFrame(tick); }
    }).observe(art);
  };
  const between = (low, high) => low + Math.random() * (high - low);
  const square = (pen, [x, y], size, colour, alpha) => {
    pen.globalAlpha = Math.max(0, Math.min(1, alpha));
    pen.fillStyle = colour;
    pen.fillRect(x - size / 2, y - size / 2, size, size);
  };

  /* moving pictures. Positions are fractions of the 16:9 picture named in content/artwork.json. */
  const MOTIONS = {
    snow() {
      const flakes = Array.from({ length: 90 }, () => {
        const near = Math.random() ** 3; // mostly small and distant
        return { x: Math.random(), y: Math.random(), size: .0016 + near * .006, fall: .05 + near * .13, sway: between(0, 6) };
      });
      return (pen, at, unit, step, t) => flakes.forEach((f) => {
        f.y += f.fall * step;
        f.x -= f.fall * .18 * step;
        if (f.y > 1.02) { f.y = -.02; f.x = between(0, 1.15); }
        square(pen, at(f.x + Math.sin(t * .8 + f.sway) * .006, f.y), f.size * unit, "#fff", .92);
      });
    },
    smoke() {
      const puffs = Array.from({ length: 9 }, (_, i) => ({ age: i / 9, lean: between(-1, 1) }));
      return (pen, at, unit, step, t) => puffs.forEach((p) => {
        p.age += step / 7;
        if (p.age > 1) { p.age -= 1; p.lean = between(-1, 1); }
        const x = .7535 + p.age * .02 + (p.lean * .008 + Math.sin(t * .7 + p.lean * 9) * .003) * p.age;
        const y = .19 - p.age * .22;
        const size = (.011 + p.age * .017) * unit;
        const alpha = Math.min(1, p.age * 9) * (1 - p.age * .45);
        square(pen, at(x + .004, y + .006), size * .86, "#e6d9c8", alpha);
        square(pen, at(x, y), size * .86, "#fffaf0", alpha);
      });
    },
    embers() {
      const ember = () => ({ age: 0, life: between(1.6, 3.6), lean: between(-1, 1), size: between(.0016, .0036), sway: between(0, 6) });
      const embers = Array.from({ length: 34 }, () => ({ ...ember(), age: between(0, 2) }));
      return (pen, at, unit, step, t) => embers.forEach((s, i) => {
        s.age += step;
        if (s.age > s.life) { embers[i] = ember(); return; }
        const up = s.age / s.life;
        square(pen, at(.523 + s.lean * (.012 + .05 * up) + Math.sin(t * 1.6 + s.sway) * .006 * up, .86 - up * .5), s.size * unit, up < .4 ? "#ffd76a" : "#ff9a3c", Math.sin(Math.PI * up));
      });
    },
    trail() {
      const spark = () => ({ along: Math.random() ** 1.4, age: 0, life: between(.5, 1.6), size: between(.0018, .0048),
        dx: between(-.012, .004), dy: between(.004, .035), colour: ["#fff", "#fff1b8", "#ffd76a"][Math.floor(between(0, 3))] });
      const twinkle = () => {
        const [x, y, r, colours] = Math.random() < .6 ? [.38, .115, .062, ["#fff", "#ffe95c", "#ff8df2"]] : [.796, .035, .05, ["#fff", "#a9f4ff"]];
        const angle = between(0, 6.283), reach = r * Math.sqrt(Math.random());
        return { x: x + Math.cos(angle) * reach, y: y + Math.sin(angle) * reach * 16 / 9, age: 0, life: between(.4, 1.3), size: between(.002, .005), colour: colours[Math.floor(between(0, colours.length))] };
      };
      const sparks = Array.from({ length: 46 }, () => ({ ...spark(), age: between(0, 1) }));
      const lights = Array.from({ length: 34 }, () => ({ ...twinkle(), age: between(0, 1) }));
      return (pen, at, unit, step) => {
        sparks.forEach((s, i) => {
          s.age += step;
          if (s.age > s.life) { sparks[i] = spark(); return; }
          const x = .496 - s.along * .245, y = .226 + s.along * .2 + s.along ** 2 * .03; // from the boots down to the far end
          square(pen, at(x + s.dx * s.age, y + s.dy * s.age), s.size * unit, s.colour, Math.sin(Math.PI * s.age / s.life));
        });
        lights.forEach((s, i) => {
          s.age += step;
          if (s.age > s.life) { lights[i] = twinkle(); return; }
          square(pen, at(s.x, s.y), s.size * unit, s.colour, Math.sin(Math.PI * s.age / s.life));
        });
      };
    },
  };
  if (!reduced.matches) $$("[data-motion]").forEach((art) => overlay(art, MOTIONS[art.dataset.motion]()));

  /* wrong address: dust rushes upwards past the falling player, and the depth keeps counting */
  const depth = $("[data-depth]");
  if (depth && !reduced.matches) {
    const dust = Array.from({ length: 46 }, () => ({ x: Math.random(), y: Math.random(), size: between(.0015, .005), rise: between(.25, .9) }));
    let y = -64;
    depth.hidden = false;
    overlay($(".void-art"), (pen, at, unit, step) => {
      y -= 38 * step;
      depth.textContent = `y: ${Math.round(y).toLocaleString("en-GB")}`;
      dust.forEach((d) => {
        d.y -= d.rise * step;
        if (d.y < -.05) { d.y = 1.05; d.x = Math.random(); }
        const [px, py] = at(d.x, d.y);
        pen.globalAlpha = .75;
        pen.fillStyle = "#ffe6f2";
        pen.fillRect(px, py, d.size * unit, d.size * unit * (1 + d.rise * 3));
      });
    });
  }

  /* fireworks over the whole window, or over the hero once every fox has been found */
  const COLOURS = [["#fff", "#ffe95c", "#ff8df2"], ["#fff", "#a9f4ff", "#5b9dff"], ["#fff", "#ffb629", "#ff6a3d"], ["#fff", "#b8ff9a", "#4fd17c"]];
  const burst = (x, y, size) => {
    const palette = COLOURS[Math.floor(between(0, COLOURS.length))];
    return Array.from({ length: 80 }, () => {
      const angle = between(0, 6.283), speed = size * Math.sqrt(Math.random());
      return { x, y, dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed, age: 0, life: between(.9, 1.8), size: between(3, 8), colour: palette[Math.floor(between(0, palette.length))] };
    });
  };
  const drift = (pen, bits, step, scale = 1) => bits.filter((b) => {
    b.age += step;
    b.dx *= 1 - 1.6 * step;
    b.dy = b.dy * (1 - 1.6 * step) + 60 * scale * step;
    b.x += b.dx * step;
    b.y += b.dy * step;
    if (b.age < b.life) square(pen, [b.x, b.y], b.size * scale, b.colour, 1.4 * (1 - b.age / b.life));
    return b.age < b.life;
  });
  const fireworks = () => {
    if (reduced.matches || $(".fireworks")) return;
    const canvas = document.createElement("canvas");
    const pen = canvas.getContext("2d");
    canvas.className = "fireworks";
    canvas.setAttribute("aria-hidden", "true");
    canvas.width = innerWidth;
    canvas.height = innerHeight;
    document.body.append(canvas);
    let bits = [], shots = 9, wait = 0, last = performance.now();
    const tick = (now) => {
      const step = Math.min((now - last) / 1000, .05);
      last = now;
      wait -= step;
      if (shots && wait <= 0) {
        shots--;
        wait = between(.35, .6);
        bits.push(...burst(between(.12, .88) * innerWidth, between(.12, .55) * innerHeight, Math.min(innerWidth, 900) * .5));
      }
      pen.clearRect(0, 0, canvas.width, canvas.height);
      bits = drift(pen, bits, step);
      if (shots || bits.length) requestAnimationFrame(tick);
      else canvas.remove();
    };
    requestAnimationFrame(tick);
  };

  /* hidden foxes: one on each page, standing on the element named here.
     Found ones are remembered in this browser only. Nothing is sent anywhere. */
  const FOXES = {
    home: [".footer", 72, "walk"],
    news: [".page-title h1", 50, "peek"],
    gateway: [".flow", 84, "peek"],
    changelog: [".footer", 14, "peek"],
    world: ["#farlands .art", 88, "walk"],
    statistics: [".panel", 82, "walk"],
    careers: [".page-title h1", 50, "walk"],
    store: [".store-lead", 9, "walk"],
  };
  const images = new URL("../images/", document.currentScript?.src || $("script[src*='site.js']").src);
  const total = Object.keys(FOXES).length;
  const readFoxes = () => {
    try { return new Set(JSON.parse(localStorage.getItem("farlands.foxes") || "[]").filter((name) => name in FOXES)); } catch { return new Set(); }
  };
  const here = $(".nav a[aria-current]")?.textContent.trim();
  const found = readFoxes();
  const complete = () => found.size === total;
  if (here in FOXES && (complete() || !found.has(here))) {
    const [selector, across, pose] = FOXES[here];
    const anchor = $(selector);
    if (anchor) {
      const perch = document.createElement("div");
      const fox = document.createElement("button");
      perch.className = "perch";
      fox.className = `fox fox-${pose}`;
      fox.type = "button";
      fox.style.left = `${across}%`;
      fox.setAttribute("aria-label", "a hidden fox");
      const image = new Image();
      image.src = new URL(`fox-${pose}.webp`, images);
      image.alt = "";
      fox.append(image);
      perch.append(fox);
      anchor.before(perch);
      fox.addEventListener("click", () => {
        const again = complete();
        found.add(here);
        try { localStorage.setItem("farlands.foxes", JSON.stringify([...found])); } catch { /* not remembered */ }
        toast(complete() ? `all ${total} foxes found` : `fox found: ${found.size} of ${total}`);
        if (complete()) fireworks();
        if (again) return;
        fox.disabled = true;
        fox.classList.add("found");
      });
    }
  }
  if (complete() && here === "home" && !reduced.matches) { // a quiet reward: the hero keeps its own fireworks
    let bits = [], wait = 1.5;
    overlay($(".hero-art"), (pen, at, unit, step) => {
      wait -= step;
      if (wait <= 0) {
        wait = between(1.6, 3.4);
        bits.push(...burst(...at(between(.12, .88), between(.1, .34)), unit * .12));
      }
      bits = drift(pen, bits, step, .7);
    });
  }

  /* the walk to the far lands: a coordinate that rises with the page and reaches the real edge at its foot,
     where its two sides break into columns for a moment. The strips are temporary copies; the page itself is untouched. */
  const EDGE = 12550821;
  if (!reduced.matches && here in FOXES) {
    const walk = document.createElement("div");
    walk.className = "walk";
    walk.setAttribute("aria-hidden", "true");
    document.body.append(walk);
    let armed = true, waiting = false;

    const tear = () => {
      const view = document.createElement("div");
      const small = innerWidth < 700;
      const sides = small ? 2 : 3; // columns on each side
      const width = small ? 28 : Math.round(innerWidth * .05);
      const parts = $$("main > *, .footer").filter((part) => {
        const box = part.getBoundingClientRect();
        return box.height && box.bottom > 0 && box.top < innerHeight;
      });
      view.className = "tear";
      view.setAttribute("aria-hidden", "true");
      view.inert = true;
      const page = document.createElement("div");
      page.className = "tear-page";
      parts.forEach((part) => {
        const box = part.getBoundingClientRect();
        const copy = part.cloneNode(true);
        [copy, ...$$("[id]", copy)].forEach((node) => node.removeAttribute("id"));
        $$("canvas, .perch", copy).forEach((node) => node.remove());
        copy.style.cssText = `position:absolute;margin:0;left:${box.left}px;top:${box.top}px;width:${box.width}px;height:${box.height}px`;
        page.append(copy);
      });
      const cloud = new Image();
      cloud.src = new URL("../placeholders/clouds-day.svg", images);
      cloud.alt = "";
      const height = (deep) => Math.round(between(.12, .3 + deep * .35) * innerHeight / 16) * 16;
      for (let i = 0; i < sides * 2; i++) { // the outer columns only: the middle of the page stays still
        const fromEdge = i % sides;
        const left = i < sides ? fromEdge * width : innerWidth - (fromEdge + 1) * width;
        const slot = document.createElement("div");
        const strip = document.createElement("div");
        const inner = page.cloneNode(true);
        const sky = cloud.cloneNode();
        slot.className = "slot-sky";
        slot.style.cssText = `left:${left}px;width:${width}px`;
        strip.className = "strip";
        const deep = 1 - fromEdge / sides; // deepest at the very edge
        strip.style.cssText = `--a:${height(deep)}px;--b:${height(deep)}px;--pull:${between(1.1, 2).toFixed(1)}`;
        inner.style.left = sky.style.left = `${-left}px`;
        strip.append(inner);
        slot.append(sky, strip);
        view.append(slot);
      }
      document.body.append(view);
      const track = $(".track");
      if (track) $$(".track", view).forEach((copy) => { copy.style.scrollBehavior = "auto"; copy.scrollLeft = track.scrollLeft; });
      setTimeout(() => view.remove(), 2200);
      toast(`x: ${EDGE.toLocaleString("en-GB")}. the far lands`);
    };

    const update = () => {
      waiting = false;
      const room = document.documentElement.scrollHeight - innerHeight;
      const part = room > 80 ? Math.min(1, Math.max(0, scrollY / (room - 2))) : 0;
      walk.textContent = `x: ${Math.round(part * EDGE).toLocaleString("en-GB")}`;
      walk.classList.toggle("shown", scrollY > 40 && room > 80);
      if (part < .5) armed = true;
      if (part === 1 && armed && !dialog.open) { armed = false; tear(); }
    };
    addEventListener("scroll", () => {
      if (!waiting) { waiting = true; requestAnimationFrame(update); }
    }, { passive: true });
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
