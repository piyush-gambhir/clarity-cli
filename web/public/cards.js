/* global window, performance, matchMedia, requestAnimationFrame, cancelAnimationFrame, ResizeObserver, IntersectionObserver */
// The cards: a fan when there is room, a pile when there is not. Pick one to copy, or throw it.

/** Resting places in the fan: x in stage widths from the middle, y in card heights. Matches site.css. */
const SPOTS = [
  [-0.392, 0.05],
  [-0.196, -0.045],
  [0, 0.045],
  [0.196, -0.04],
  [0.392, 0.05],
];

const rest = () => ({
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  spin: 0,
  vs: 0,
  held: false,
  /** Thrown off the pile, on its way to the bottom of it. */
  leaving: false,
  moved: false,
  pointer: 0,
  fromX: 0,
  fromY: 0,
  px: 0,
  py: 0,
  at: 0,
});

/** `pick(button)` runs when a card is chosen, never when it was only dragged. */
export function throwCards(stage, next, pick) {
  const items = [...stage.children];
  const buttons = items.map((item) => item.querySelector("button"));
  const narrow = matchMedia("(max-width: 71.99rem)");
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const look = { x: 0, y: 0, toX: 0, toY: 0 };
  let bodies = items.map(rest);
  /** Card numbers from the bottom of the pile to the top. */
  let order = items.map((_, index) => index).reverse();
  let quiet = false;
  let size = { w: 1, h: 1, card: 1 };
  let last = 0;
  let frame = 0;
  let visible = false;

  const reorder = (list) => {
    order = list;
    items.forEach((item, index) => {
      item.style.zIndex = order.indexOf(index) + 1;
      item.classList.toggle("fan-under", index !== order.at(-1));
    });
  };
  const others = (index) => order.filter((other) => other !== index);
  const raise = (index) => reorder([...others(index), index]);
  const sink = (index) => reorder([index, ...others(index)]);
  /** The top card that is not already on its way out. */
  const front = () => order.findLast((index) => !bodies[index].leaving);

  const draw = (now) => {
    const step = Math.min(3, (now - last) / 16.67);
    last = now;
    look.x += (look.toX - look.x) * 0.08 * step;
    look.y += (look.toY - look.y) * 0.08 * step;
    const pile = narrow.matches;
    let moving = Math.hypot(look.toX - look.x, look.toY - look.y) > 0.002;

    items.forEach((item, index) => {
      const body = bodies[index];
      const [spotX, spotY] = pile ? [0, 0] : SPOTS[index];

      if (!body.held) {
        body.x += body.vx * step;
        body.y += body.vy * step;
        if (body.leaving) {
          if (Math.abs(body.x) > (size.w + size.card) / 2) {
            body.leaving = false;
            body.vx = body.vy = 0;
            sink(index);
          }
        } else {
          const drag = 0.94 ** step;
          body.vx *= drag;
          body.vy *= drag;
          // A pile pulls its cards back. A fan only keeps them on the stage.
          const [maxX, maxY] = pile
            ? [0, 0]
            : [size.w / 2 - size.card * 0.4, size.h * 0.32];
          const x = spotX * size.w + body.x;
          const y = spotY * size.h + body.y;
          const inX = Math.max(-maxX, Math.min(maxX, x));
          const inY = Math.max(-maxY, Math.min(maxY, y));
          if (!pile && inX !== x && x * body.vx > 0) body.vx *= -0.6;
          if (!pile && inY !== y && y * body.vy > 0) body.vy *= -0.6;
          const back = Math.min(1, 0.16 * step);
          body.x += (inX - x) * back;
          body.y += (inY - y) * back;
          // However it was let go, a card outside the stage keeps sliding until it is back.
          moving ||= Math.hypot(inX - x, inY - y) > 0.2;
        }
      }
      body.spin += body.vs * step;
      body.vs *= 0.95 ** step;
      if (Math.abs(body.vs) < 1.2)
        body.spin +=
          (Math.round(body.spin / 360) * 360 - body.spin) * 0.1 * step;

      moving ||=
        body.leaving ||
        body.held ||
        Math.hypot(body.vx, body.vy) > 0.05 ||
        Math.abs(body.spin % 360) > 0.05;

      const lean = Math.max(-16, Math.min(16, body.vx * 0.5));
      const depth = pile ? 0 : 0.5 + index * 0.2;
      item.firstElementChild.style.transform =
        `translate(${body.x + look.x * 26 * depth}px, ${body.y + look.y * 14 * depth}px) ` +
        `perspective(1400px) rotateY(${body.spin + (pile ? 0 : look.x * 10)}deg) rotateZ(${lean}deg)` +
        (body.held ? " scale(1.04)" : "");
    });
    frame = moving ? requestAnimationFrame(draw) : 0;
  };
  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };
  const wake = () => {
    if (frame || !visible || still.matches) return;
    last = performance.now();
    frame = requestAnimationFrame(draw);
  };
  const reset = () => {
    stop();
    bodies = items.map(rest);
    for (const item of items) item.firstElementChild.style.transform = "";
  };

  const toss = (index, vx, vy) => {
    const body = bodies[index];
    if (narrow.matches) {
      if (still.matches) return sink(index);
      const speed = Math.max(26, Math.abs(vx));
      Object.assign(body, {
        leaving: true,
        vx: Math.sign(vx || 1) * speed,
        vy,
      });
    } else Object.assign(body, { vx, vy });
    wake();
  };
  const throwFront = (vx, vy) => {
    const index = front();
    if (index !== undefined) toss(index, vx, vy);
  };

  const release = (event, index, cancelled = false) => {
    const body = bodies[index];
    if (!body.held || body.pointer !== event.pointerId) return;
    body.held = false;
    // A card that was held still drops where it is.
    if (cancelled || event.timeStamp - body.at > 80) body.vx = body.vy = 0;
    const far = Math.abs(body.x) > stage.offsetWidth * 0.28;
    if (
      narrow.matches &&
      !cancelled &&
      body.moved &&
      (Math.abs(body.vx) > 8 || far)
    )
      toss(index, body.vx || body.x, body.vy);
    else if (!narrow.matches && Math.hypot(body.vx, body.vy) > 14)
      body.vs = Math.sign(body.vx || 1) * 19;
    wake();
  };

  buttons.forEach((button, index) => {
    button.addEventListener("pointerdown", (event) => {
      const body = bodies[index];
      body.moved = false;
      if (event.button !== 0 || still.matches || body.held || body.leaving)
        return;
      button.setPointerCapture(event.pointerId);
      Object.assign(body, {
        held: true,
        pointer: event.pointerId,
        vx: 0,
        vy: 0,
        fromX: event.clientX,
        fromY: event.clientY,
        px: event.clientX,
        py: event.clientY,
        at: event.timeStamp,
      });
      if (!narrow.matches) raise(index);
      wake();
    });
    button.addEventListener("pointermove", (event) => {
      const body = bodies[index];
      if (!body.held || body.pointer !== event.pointerId) return;
      const dx = event.clientX - body.px;
      const dy = event.clientY - body.py;
      const steps = Math.max(0.5, (event.timeStamp - body.at) / 16.67);
      body.x += dx;
      body.y += dy;
      if (
        Math.hypot(event.clientX - body.fromX, event.clientY - body.fromY) > 6
      )
        body.moved = true;
      body.vx = body.vx * 0.5 + (dx / steps) * 0.5;
      body.vy = body.vy * 0.5 + (dy / steps) * 0.5;
      Object.assign(body, {
        px: event.clientX,
        py: event.clientY,
        at: event.timeStamp,
      });
    });
    button.addEventListener("pointerup", (event) => release(event, index));
    button.addEventListener("pointercancel", (event) =>
      release(event, index, true),
    );
    button.addEventListener("focus", () => {
      if (!quiet && button.matches(":focus-visible")) raise(index);
    });
    button.addEventListener("keydown", (event) => {
      const vx = { ArrowLeft: -22, ArrowRight: 22 }[event.key];
      if (!vx) return;
      event.preventDefault();
      if (!narrow.matches) {
        raise(index);
        return toss(index, vx, 0);
      }
      throwFront(vx, 0);
      // Focus follows to the next card, which is on top once this one has left.
      const top = front();
      if (top === undefined) return;
      quiet = true;
      buttons[top].focus();
      quiet = false;
    });
    button.addEventListener("click", (event) => {
      // The click that ends a drag is not a pick. A key press always is.
      if (event.detail > 0 && bodies[index].moved) return;
      pick(button);
    });
  });
  next.addEventListener("click", () => throwFront(30, -4));

  let width = 0;
  new ResizeObserver(() => {
    size = {
      w: stage.offsetWidth,
      h: stage.offsetHeight,
      card: items[0].offsetWidth,
    };
    if (width && width !== size.w) reset();
    width = size.w;
  }).observe(stage);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) wake();
    else stop();
  }).observe(stage);
  still.addEventListener("change", reset);
  window.addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerType !== "mouse") return;
      look.toX = event.clientX / window.innerWidth - 0.5;
      look.toY = event.clientY / window.innerHeight - 0.5;
      wake();
    },
    { passive: true },
  );
  reorder(order);
}
