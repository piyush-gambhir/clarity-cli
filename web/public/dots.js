/* global document, window, performance, getComputedStyle, matchMedia, requestAnimationFrame, cancelAnimationFrame, ResizeObserver, IntersectionObserver, Path2D */
// The drawing in a field of dots that breaks up into the page.
// build.mjs prints the finished picture as an SVG, which is all that shows without scripts or with
// reduced motion. Otherwise a canvas takes over: the dots assemble, then part around the pointer.

/** One unit is the gap between two dots; x is 0 mid-page. `height` is the drawing's own height. */
export function gridFor(height) {
  const top = 4;
  const fade = 15;
  const fadeFrom = height - 3;
  const rows = Array.from(
    { length: top + fadeFrom + fade },
    (_, index) => index - top,
  );
  /** The colour that dissolves into the page: dots that touch at first and shrink to nothing. */
  const cover = (row) =>
    row < fadeFrom ? 0 : 0.76 * (1 - (row - fadeFrom) / fade);
  /** The second shade, which swells from pinpricks at the top. */
  const field = (row) => {
    const grown = 0.05 + 0.3 * ((row + top) / (top + fadeFrom)) ** 1.3;
    return row < fadeFrom ? grown : Math.min(grown, cover(row) * 0.55);
  };
  return { top, fadeFrom, rows, cover, field };
}

export const RADIUS = 0.46;

/** Reads the dots back out of a layer's path. */
export function dotsOf(d) {
  const dots = [];
  let x = 0;
  let y = 0;
  for (const [, move, a, b] of d.matchAll(/([Mm])(-?\d+) (-?\d+)h0/g)) {
    x = move === "M" ? Number(a) : x + Number(a);
    if (move === "M") y = Number(b);
    dots.push([x, y]);
  }
  return dots;
}

const LAYERS = ["cover", "field", "paper", "ink", "pop"];
const DRAWN = ["paper", "ink", "pop"];
const ENTER_MS = 1100;
/** The finished picture fades in by itself after this long. Matches dots-in in site.css. */
const PATIENCE_MS = 1500;

function pack(list, wait) {
  return {
    x: Float32Array.from(list, ([x]) => x),
    y: Float32Array.from(list, ([, y]) => y),
    r: Float32Array.from(list, ([, , r]) => r),
    wait: Float32Array.from(list, ([x, y]) => wait(x, y)),
  };
}

export function animateDots(root) {
  const canvas = root.querySelector("canvas");
  const context = canvas.getContext("2d");
  const hero = root.closest("section");
  if (!context) return;

  const grid = gridFor(Number(root.dataset.height));
  const left = Number(root.dataset.left);
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const layerOf = (name) => root.querySelector(`[data-layer=${name}]`);
  const drawn = DRAWN.map((name) =>
    dotsOf(layerOf(name).getAttribute("d")).map(([x, y]) => [
      x + left,
      y,
      RADIUS,
    ]),
  );
  const taken = new Set(drawn.flat().map(([x, y]) => `${x},${y}`));
  const middle = grid.fadeFrom / 2;
  const layers = {};
  const pointer = { x: 0, y: 0, toX: 0, toY: 0, force: 0, toForce: 0 };
  const solid = getComputedStyle(root.querySelector("rect")).fill;
  const colors = Object.fromEntries(
    LAYERS.map((name) => [name, getComputedStyle(layerOf(name)).stroke]),
  );
  let ripples = [];
  let size = { width: 0, height: 0, gap: 1 };
  // Someone who already sees the finished picture does not watch it fall apart again.
  let entered =
    performance.now() > PATIENCE_MS ? -Infinity : performance.now();
  let last = 0;
  let frame = 0;
  let visible = false;

  const measure = () => {
    const gap = root.offsetHeight / grid.rows.length;
    const ratio = Math.min(2, window.devicePixelRatio);
    size = { width: root.offsetWidth, height: root.offsetHeight, gap };
    canvas.width = Math.round(size.width * ratio);
    canvas.height = Math.round(size.height * ratio);
    context.setTransform(
      gap * ratio,
      0,
      0,
      gap * ratio,
      canvas.width / 2,
      (grid.top + 0.5) * gap * ratio,
    );
    const reach = Math.ceil(size.width / gap / 2) + 1;
    const fill = (radiusOf, skipDrawn) => {
      const dots = [];
      for (const row of grid.rows) {
        const radius = radiusOf(row);
        if (radius <= 0.01) continue;
        for (let x = -reach; x <= reach; x++)
          if (!skipDrawn || !taken.has(`${x},${row}`))
            dots.push([x, row, radius]);
      }
      return dots;
    };
    const wave = (x, y) =>
      Math.min(
        1,
        Math.hypot(x, (y - middle) * 1.4) / Math.min(reach * 1.1, 70),
      );
    layers.cover = pack(fill(grid.cover, false), () => 0);
    layers.field = pack(fill(grid.field, true), wave);
    DRAWN.forEach((name, index) => {
      layers[name] = pack(
        drawn[index],
        (x, y) => 0.15 + wave(x, y) * 0.5 + ((x * 7 + y * 13) & 7) * 0.02,
      );
    });
  };

  const draw = (now) => {
    root.dataset.live = "";
    const step = Math.min(3, (now - last) / 16.67);
    last = now;
    const ease = 1 - 0.82 ** step;
    pointer.x += (pointer.toX - pointer.x) * ease;
    pointer.y += (pointer.toY - pointer.y) * ease;
    pointer.force += (pointer.toForce - pointer.force) * ease * 0.6;
    ripples = ripples.filter(({ at }) => now - at < 1300);
    const age = (now - entered) / ENTER_MS;

    context.clearRect(
      -size.width,
      -size.height,
      size.width * 2,
      size.height * 2,
    );
    context.fillStyle = solid;
    context.fillRect(
      -size.width,
      -grid.top - 1,
      size.width * 2,
      grid.top + grid.fadeFrom + 1,
    );

    const lit = new Path2D();
    for (const layer of LAYERS) {
      const { x, y, r, wait } = layers[layer];
      const onField = layer === "field";
      const path = new Path2D();
      for (let i = 0; i < x.length; i++) {
        let px = x[i];
        let py = y[i];
        let radius = r[i];
        let glow = 0;

        if (layer !== "cover") {
          if (age < 1.7) {
            const t = Math.max(0, Math.min(1, (age - wait[i]) / 0.7));
            if (t === 0) continue;
            const away = (1 - t) ** 3;
            radius *= onField ? t : Math.min(1, t * 1.6);
            if (!onField) {
              // The drawing arrives from a scatter around its own place.
              px += Math.sin(px * 12.9 + py * 78.2) * 26 * away;
              py += (Math.cos(px * 39.3 + py * 11.1) * 12 + 10) * away;
            }
          }
          if (pointer.force > 0.01) {
            const dx = px - pointer.x;
            const dy = py - pointer.y;
            const near = dx * dx + dy * dy;
            if (near < 169) {
              const distance = Math.sqrt(near) || 1;
              const pull = (1 - distance / 13) ** 2 * pointer.force;
              px += (dx / distance) * pull * 4.2;
              py += (dy / distance) * pull * 4.2;
              glow = pull * 1.7;
            }
          }
          for (const ripple of ripples) {
            const t = (now - ripple.at) / 1300;
            const dx = px - ripple.x;
            const dy = py - ripple.y;
            const distance = Math.sqrt(dx * dx + dy * dy) || 1;
            const edge = 1 - Math.abs(distance - t * 75) / 7;
            if (edge > 0) {
              const push = edge * edge * (1 - t) * 1.8;
              px += (dx / distance) * push;
              py += (dy / distance) * push;
              glow = Math.max(glow, push * 0.7);
            }
          }
          if (onField && glow > 0)
            radius = Math.min(0.5, radius * (1 + glow * 1.6));
        }
        const into =
          onField && glow > 0.32 && y[i] < grid.fadeFrom ? lit : path;
        into.moveTo(px + radius, py);
        into.arc(px, py, radius, 0, 6.2832);
      }
      context.fillStyle = colors[layer];
      context.fill(path);
      if (onField) {
        context.fillStyle = colors.pop;
        context.fill(lit);
      }
    }

    const moving =
      age < 1.7 ||
      ripples.length > 0 ||
      Math.abs(pointer.toForce - pointer.force) > 0.01 ||
      Math.hypot(pointer.toX - pointer.x, pointer.toY - pointer.y) > 0.02;
    frame = moving ? requestAnimationFrame(draw) : 0;
  };

  /** Draws until everything has settled, then costs nothing. */
  const wake = () => {
    if (frame || !visible || still.matches) return;
    last = performance.now();
    frame = requestAnimationFrame(draw);
  };
  const sleep = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };
  const place = (event) => {
    const box = root.getBoundingClientRect();
    return {
      x: (event.clientX - box.left - size.width / 2) / size.gap,
      y: (event.clientY - box.top) / size.gap - grid.top - 0.5,
    };
  };
  const settle = () => {
    sleep();
    if (still.matches) root.removeAttribute("data-live");
    wake();
  };
  const repaint = () => {
    measure();
    if (still.matches) return;
    sleep();
    draw(performance.now());
  };
  // Moving to a sharper screen changes the pixels but not the size.
  let screen = matchMedia("all");
  const resharpen = () => {
    screen.removeEventListener("change", resharpen);
    screen = matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    screen.addEventListener("change", resharpen);
    repaint();
  };

  measure();
  if (still.matches) entered = -Infinity;
  settle();
  resharpen();
  new ResizeObserver(repaint).observe(root);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) wake();
    else sleep();
  }).observe(root);
  still.addEventListener("change", settle);
  hero.addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerType !== "mouse") return;
      const { x, y } = place(event);
      if (pointer.force < 0.02) Object.assign(pointer, { x, y });
      Object.assign(pointer, { toX: x, toY: y, toForce: 1 });
      wake();
    },
    { passive: true },
  );
  hero.addEventListener("pointerleave", () => {
    pointer.toForce = 0;
    wake();
  });
  root.addEventListener(
    "pointerdown",
    (event) => {
      ripples.push({ ...place(event), at: performance.now() });
      wake();
    },
    { passive: true },
  );
}
