const statusEl = document.getElementById("status");
const previewEl = document.getElementById("preview");
const fileInput = document.getElementById("fileInput");

function renderPreview(config) {
  previewEl.textContent = config && Object.keys(config).length
    ? JSON.stringify(config, null, 2)
    : "(none loaded)";
}

// Show whatever is already stored when the page opens.
browser.storage.local.get("muteConfig").then((data) => {
  renderPreview(data.muteConfig);
});

fileInput.addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    let parsed;
    try {
      parsed = JSON.parse(reader.result);
    } catch (err) {
      statusEl.textContent = "Invalid JSON: " + err.message;
      statusEl.style.color = "crimson";
      return;
    }

    // Basic shape validation: { videoId: [{start, end}, ...], ... }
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

    if (problems.length) {
      statusEl.textContent = "Fix these issues: " + problems.join("; ");
      statusEl.style.color = "crimson";
      return;
    }

    browser.storage.local.set({ muteConfig: parsed }).then(() => {
      statusEl.textContent = "Config saved.";
      statusEl.style.color = "green";
      renderPreview(parsed);
    });
  };
  reader.readAsText(file);
});
