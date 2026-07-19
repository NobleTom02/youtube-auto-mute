const statusEl = document.getElementById("status");
const previewEl = document.getElementById("preview");
const fileInput = document.getElementById("fileInput");
const dropzone = document.getElementById("dropzone");
const timelineEl = document.getElementById("timeline");

function setStatus(message, type) {
  statusEl.textContent = message;
  statusEl.className = type || "";
}

function renderPreview(config) {
  const hasEntries = config && Object.keys(config).length > 0;
  previewEl.classList.toggle("empty", !hasEntries);
  previewEl.textContent = hasEntries ? JSON.stringify(config, null, 2) : "";
  renderTimeline(config);
}

// Decorative header strip: one segment per video in the config, lit up
// wherever that video has at least one mute range. Purely illustrative.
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

function validate(parsed) {
  const problems = [];
  for (const [videoId, ranges] of Object.entries(parsed)) {
    if (!/^[A-Za-z0-9_-]{11}$/.test(videoId)) {
      problems.push(`"${videoId}" doesn't look like a valid 11-character YouTube video ID`);
    }
    if (!Array.isArray(ranges)) {
      problems.push(`Ranges for "${videoId}" must be an array`);
      continue;
    }
    ranges.forEach((r, i) => {
      if (typeof r.start !== "number" || typeof r.end !== "number" || r.end <= r.start) {
        problems.push(`Range #${i} for "${videoId}" needs numeric start < end`);
      }
    });
  }
  return problems;
}

function handleFile(file) {
  if (!file) return;
  if (!/\.json$/i.test(file.name) && file.type !== "application/json") {
    setStatus("Please choose a .json file.", "error");
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    let parsed;
    try {
      parsed = JSON.parse(reader.result);
    } catch (err) {
      setStatus("Invalid JSON: " + err.message, "error");
      return;
    }

    const problems = validate(parsed);
    if (problems.length) {
      setStatus("Fix these issues: " + problems.join("; "), "error");
      return;
    }

    browser.storage.local.set({ muteConfig: parsed }).then(() => {
      const count = Object.keys(parsed).length;
      setStatus(`Saved — ${count} video${count === 1 ? "" : "s"} scheduled.`, "ok");
      renderPreview(parsed);
    });
  };
  reader.readAsText(file);
}

// Load whatever is already stored when the page opens.
browser.storage.local.get("muteConfig").then((data) => {
  renderPreview(data.muteConfig);
});

fileInput.addEventListener("change", (e) => handleFile(e.target.files[0]));

["dragenter", "dragover"].forEach((evt) =>
  dropzone.addEventListener(evt, (e) => {
    e.preventDefault();
    dropzone.classList.add("dragover");
  })
);

["dragleave", "drop"].forEach((evt) =>
  dropzone.addEventListener(evt, (e) => {
    e.preventDefault();
    dropzone.classList.remove("dragover");
  })
);

dropzone.addEventListener("drop", (e) => {
  const file = e.dataTransfer.files && e.dataTransfer.files[0];
  handleFile(file);
});
