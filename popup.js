const previewEl = document.getElementById("preview");
const timelineEl = document.getElementById("timeline");
const videoCountEl = document.getElementById("videoCount");
const rangeCountEl = document.getElementById("rangeCount");

function renderTimeline(config) {
  timelineEl.innerHTML = "";
  const entries = config ? Object.entries(config) : [];
  const segments = entries.length
    ? entries.flatMap(([, ranges]) => (ranges.length ? ranges : [null]))
    : new Array(24).fill(null);

  segments.slice(0, 40).forEach((range) => {
    const seg = document.createElement("span");
    if (range) seg.classList.add("muted");
    timelineEl.appendChild(seg);
  });
}

function render(config) {
  const entries = Object.entries(config || {});
  const rangeTotal = entries.reduce((sum, [, ranges]) => sum + ranges.length, 0);

  videoCountEl.textContent = entries.length;
  rangeCountEl.textContent = rangeTotal;

  previewEl.classList.toggle("empty", entries.length === 0);
  previewEl.textContent = entries.length ? JSON.stringify(config, null, 2) : "";

  renderTimeline(config);
}

function renderError(message) {
  videoCountEl.textContent = "–";
  rangeCountEl.textContent = "–";
  previewEl.classList.remove("empty");
  previewEl.classList.add("error");
  previewEl.textContent = message;
  renderTimeline(null);
}

// The popup runs in the extension's own privileged context, so it can fetch
// the bundled config.json directly (no messaging needed here).
fetch(browser.runtime.getURL("config.json"))
  .then((res) => res.json())
  .then(render)
  .catch((err) => renderError("Couldn't load config.json: " + err.message));
