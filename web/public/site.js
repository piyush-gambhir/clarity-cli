/* global document, window, navigator, matchMedia, setTimeout, clearTimeout, IntersectionObserver */
import { throwCards } from "./cards.js";
import { animateDots } from "./dots.js";

const all = (selector, root = document) => [...root.querySelectorAll(selector)];
const icon = (name) =>
  `<svg class="icon" aria-hidden="true"><use href="#${name}"/></svg>`;
const status = document.querySelector("#status");

async function copy(text) {
  if (navigator.clipboard) return navigator.clipboard.writeText(text);
  // Pages served over plain http have no clipboard API.
  const field = document.createElement("textarea");
  field.value = text;
  document.body.append(field);
  field.select();
  const ok = document.execCommand("copy");
  field.remove();
  if (!ok) throw new Error("Copy failed");
}

/** Copies, says so on the button for a moment, then puts the button back. */
const timers = new Map();
async function copyFrom(button, text) {
  const label = button.querySelector("[data-label]");
  const mark = button.querySelector("use");
  label.dataset.label ||= label.innerHTML;
  let ok = true;
  try {
    await copy(text);
  } catch {
    ok = false;
  }
  label.textContent = ok ? "Copied" : "Copy failed";
  mark.setAttribute("href", ok ? "#check" : "#copy");
  status.textContent = label.textContent;
  clearTimeout(timers.get(button));
  timers.set(
    button,
    setTimeout(() => {
      label.innerHTML = label.dataset.label;
      mark.setAttribute("href", "#copy");
      status.textContent = "";
    }, 1500),
  );
}

// Every command shown on the page gets a copy button.
for (const line of all(".line")) {
  const code = line.querySelector("code");
  const button = document.createElement("button");
  button.type = "button";
  button.className = "line-copy";
  button.innerHTML = `${icon("copy")}<span class="sr-only" data-label>Copy ${code.innerHTML}</span>`;
  button.addEventListener("click", () => copyFrom(button, code.textContent));
  line.append(button);
}
for (const button of all("[data-copy]"))
  button.addEventListener("click", () =>
    copyFrom(button, document.getElementById(button.dataset.copy).textContent),
  );

// Tabs: the setup card and the demo.
for (const list of all("[role=tablist]")) {
  const tabs = all("[role=tab]", list);
  const select = (active, focus) =>
    tabs.forEach((tab, index) => {
      const on = index === active;
      tab.setAttribute("aria-selected", String(on));
      tab.tabIndex = on ? 0 : -1;
      document
        .getElementById(tab.getAttribute("aria-controls"))
        .classList.toggle("off", !on);
      if (on && focus) tab.focus();
    });
  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => select(index));
    tab.addEventListener("keydown", (event) => {
      const next = {
        Home: 0,
        End: tabs.length - 1,
        ArrowRight: (index + 1) % tabs.length,
        ArrowLeft: (index + tabs.length - 1) % tabs.length,
      }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      select(next, true);
    });
  });
  select(0);
}

// The demo's result, drawn or as the terminal prints it. One switch for all three.
const demo = document.querySelector(".demo");
for (const button of all(".raw", demo))
  button.addEventListener("click", () => {
    const raw = demo.classList.toggle("show-raw");
    for (const other of all(".raw", demo))
      other.setAttribute("aria-pressed", String(raw));
  });

// The header wears the hero's colour until the hero has scrolled away.
const bar = document.querySelector(".site-header");
const end = document.querySelector(".field-end");
const tint = () =>
  bar.classList.toggle(
    "on-field",
    end.getBoundingClientRect().top > bar.offsetHeight,
  );
tint();
window.addEventListener("scroll", tint, { passive: true });
window.addEventListener("resize", tint);

animateDots(document.querySelector(".dots"));
throwCards(
  document.querySelector(".fan"),
  document.querySelector(".next-card"),
  (button) => copyFrom(button, button.dataset.command),
);

// Three proofs side by side on a wide screen. On a narrow one each folds up under its heading.
const narrow = matchMedia("(max-width: 59.99rem)");
const headings = all(".proof h3").map((heading) => [
  heading,
  heading.textContent,
]);
const foldProofs = () => {
  for (const [heading, title] of headings) {
    heading.textContent = title;
    if (!narrow.matches) continue;
    const button = document.createElement("button");
    button.type = "button";
    const proof = heading.parentElement;
    button.setAttribute(
      "aria-expanded",
      String(proof.classList.contains("open")),
    );
    button.textContent = title;
    button.insertAdjacentHTML("beforeend", icon("down"));
    button.addEventListener("click", () =>
      button.setAttribute(
        "aria-expanded",
        String(proof.classList.toggle("open")),
      ),
    );
    heading.replaceChildren(button);
  }
};
foldProofs();
narrow.addEventListener("change", foldProofs);

// Commands on their way to the service. They only move while you can see them.
const gate = document.querySelector(".gate");
if (gate) {
  new IntersectionObserver(([entry]) =>
    gate.classList.toggle("gate-still", !entry.isIntersecting),
  ).observe(gate);
  const button = gate.querySelector("[role=switch]");
  button?.addEventListener("click", () => {
    const locked = gate.classList.toggle("gate-locked");
    button.setAttribute("aria-checked", String(locked));
    gate.querySelector(".gate-note").textContent = locked
      ? gate.dataset.on
      : gate.dataset.off;
  });
}

// A day's requests, spent one command at a time.
const quota = document.querySelector(".quota");
if (quota) {
  const cells = all(".quota-day i", quota);
  const left = quota.querySelector(".quota-left");
  const note = quota.querySelector(".quota-note");
  const start = note.textContent;
  let spent = 0;
  const show = (text) => {
    cells.forEach((cell, index) =>
      cell.classList.toggle("spent", index >= cells.length - spent),
    );
    left.textContent = cells.length - spent;
    note.textContent = text;
  };
  for (const button of all("[data-cost]", quota))
    button.addEventListener("click", () => {
      const cost = Number(button.dataset.cost);
      const command = button.querySelector("code").textContent;
      if (!cost) return show(`${command} sends nothing to Microsoft. Free.`);
      if (spent === cells.length)
        return show("Nothing left today. Clarity answers with a 429 error.");
      spent += cost;
      show(`${command} used one request.`);
    });
  quota.querySelector(".quota-reset").addEventListener("click", () => {
    spent = 0;
    show(start);
  });
}

// Search through the command reference. Clearing it folds everything back up.
const search = document.querySelector("#commands input");
const count = document.querySelector("#commands [role=status]");
const entries = all("#commands .entry");
const groups = all("#commands .group");
const commands = document.querySelector("#commands");
let unfolded = false;
const corpus = entries.map((entry) => entry.textContent.toLowerCase());
search.addEventListener("input", () => {
  const words = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  let found = 0;
  // A search looks through every command, folded away or not.
  commands.classList.toggle("folded", !unfolded && !words.length);
  entries.forEach((entry, index) => {
    entry.hidden = !words.every((word) => corpus[index].includes(word));
    if (!entry.hidden) found++;
    if (!words.length) entry.open = false;
  });
  for (const group of groups) {
    group.hidden = !group.querySelector(".entry:not([hidden])");
    group.open = words.length > 0 && !group.hidden;
  }
  count.textContent = !words.length
    ? ""
    : found === 0
      ? "Nothing matches. Try a shorter word."
      : `${found} ${found === 1 ? "command" : "commands"}`;
});
document.querySelector(".show-all").addEventListener("click", () => {
  unfolded = true;
  commands.classList.remove("folded");
  commands.querySelector(".more summary").focus();
});
document.querySelector(".find").addEventListener("click", (event) => {
  event.preventDefault();
  document.querySelector("#commands").scrollIntoView();
  search.focus({ preventScroll: true });
});
