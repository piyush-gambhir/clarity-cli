/* global document, window, navigator, clearTimeout, setTimeout */
const choices = document.querySelectorAll(".choices button");
for (const button of choices) {
  button.addEventListener("click", () => {
    for (const choice of choices) {
      choice.setAttribute("aria-pressed", String(choice === button));
      document.getElementById(choice.getAttribute("aria-controls")).hidden =
        choice !== button;
    }
  });
}
const copy = document.querySelector(".copy");
let timer;
copy.addEventListener("click", async () => {
  const code = document.querySelector(".install code");
  let success = false;
  try {
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(code.textContent);
      success = true;
    } else {
      window.getSelection().selectAllChildren(code);
      success = document.execCommand("copy");
      if (success) window.getSelection().removeAllRanges();
    }
  } catch {
    window.getSelection().selectAllChildren(code);
  }
  const status = copy.querySelector("span");
  status.textContent = success ? "Copied" : "Selected. Use Copy.";
  clearTimeout(timer);
  timer = setTimeout(() => {
    status.textContent = "Copy";
  }, 2100);
});

const search = document.querySelector("#commands input");
const entries = [...document.querySelectorAll("#commands details")];
const corpus = entries.map((entry) => entry.textContent.toLowerCase());
search.addEventListener("input", () => {
  const term = search.value.trim().toLowerCase();
  let count = 0;
  entries.forEach((entry, i) => {
    entry.hidden = !corpus[i].includes(term);
    if (!entry.hidden) count++;
  });
  document.querySelector(".entries").scrollTop = 0;
  document.querySelector("#commands p").textContent =
    count === 0
      ? "No matches. Try a shorter query."
      : count === 1
        ? "1 match"
        : count + " matches";
});

const options = document.querySelectorAll(".switch button");
const scenes = document.querySelectorAll(".scene");
options.forEach((option, index) =>
  option.addEventListener("click", () => {
    options.forEach((item, i) => {
      item.setAttribute("aria-pressed", String(i === index));
      scenes[i].hidden = i !== index;
    });
  }),
);
