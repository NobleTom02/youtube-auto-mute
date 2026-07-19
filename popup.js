const mainEl = document.getElementById("main");

let currentVideoId = null;
let currentTabId = null;

function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, "0")}`;
}

// Accepts "mm:ss", "m:ss", or a bare number of seconds. Empty/blank input
// means "unset" (null) — start defaults to the beginning, end to the end.
function parseTime(value) {
  const trimmed = (value || "").trim();
  if (!trimmed) return null;
  if (/^\d+$/.test(trimmed)) return parseInt(trimmed, 10);
  const match = trimmed.match(/^(\d+):([0-5]?\d)$/);
  if (match) return parseInt(match[1], 10) * 60 + parseInt(match[2], 10);
  return NaN;
}

function renderEmpty(message) {
  mainEl.innerHTML = `<div class="empty-state">${message}</div>`;
}

function renderRecorder(videoId, currentTime, savedRanges) {
  mainEl.innerHTML = `
    <div class="video-badge">
      <span class="id">${videoId}</span>
      <span class="time">${formatTime(currentTime)}</span>
    </div>

    <div class="label">New mute range</div>
    <div class="field-row">
      <div class="field">
        <label for="startInput">Start</label>
        <div class="input-group">
          <input type="text" id="startInput" placeholder="0:00" value="${formatTime(currentTime)}" />
          <button class="use-now" id="startNow" title="Use current time">&#9679;</button>
        </div>
      </div>
      <div class="field">
        <label for="endInput">End</label>
        <div class="input-group">
          <input type="text" id="endInput" placeholder="end of video" />
          <button class="use-now" id="endNow" title="Use current time">&#9679;</button>
        </div>
      </div>
    </div>
    <button class="primary" id="addBtn">Save range</button>
    <div id="status"></div>

    <div class="saved-list">
      <div class="label">Saved for this video</div>
      <ul id="rangeList"></ul>
    </div>
  `;

  renderSavedRanges(savedRanges);

  document.getElementById("startNow").addEventListener("click", () => refillNow("startInput"));
  document.getElementById("endNow").addEventListener("click", () => refillNow("endInput"));
  document.getElementById("addBtn").addEventListener("click", addRange);
}

function renderSavedRanges(ranges) {
  const listEl = document.getElementById("rangeList");
  if (!ranges.length) {
    listEl.innerHTML = `<li class="none" style="background:none;border:none;padding:2px 0;">No recorded ranges yet.</li>`;
    return;
  }
  listEl.innerHTML = ranges
    .map((r, i) => {
      const startLabel = r.start != null ? formatTime(r.start) : "0:00";
      const endLabel = r.end != null ? formatTime(r.end) : "end";
      return `
      <li>
        <span>${startLabel} – ${endLabel}</span>
        <button class="remove" data-index="${i}" title="Remove">&times;</button>
      </li>`;
    })
    .join("");

  listEl.querySelectorAll(".remove").forEach((btn) => {
    btn.addEventListener("click", () => removeRange(parseInt(btn.dataset.index, 10)));
  });
}

async function getStoredRanges() {
  const data = await browser.storage.local.get("muteConfig");
  const config = data.muteConfig || {};
  return { config, ranges: config[currentVideoId] || [] };
}

async function refillNow(inputId) {
  try {
    const info = await browser.tabs.sendMessage(currentTabId, { type: "getPlaybackInfo" });
    if (info && info.currentTime != null) {
      document.getElementById(inputId).value = formatTime(info.currentTime);
    }
  } catch (e) {
    setStatus("Couldn't read current time — is the video still playing?", "error");
  }
}

function setStatus(message, type) {
  const el = document.getElementById("status");
  if (!el) return;
  el.textContent = message;
  el.className = type || "";
}

async function addRange() {
  const start = parseTime(document.getElementById("startInput").value);
  const end = parseTime(document.getElementById("endInput").value);

  if (Number.isNaN(start) || Number.isNaN(end)) {
    setStatus("Use min:sec, like 1:23 — or leave a field blank.", "error");
    return;
  }
  if (start != null && end != null && end <= start) {
    setStatus("End must be after start.", "error");
    return;
  }

  const range = {};
  if (start != null) range.start = start;
  if (end != null) range.end = end;

  const { config, ranges } = await getStoredRanges();
  const updated = [...ranges, range].sort((a, b) => (a.start || 0) - (b.start || 0));
  config[currentVideoId] = updated;

  await browser.storage.local.set({ muteConfig: config });
  setStatus("Saved.", "ok");
  renderSavedRanges(updated);
}

async function removeRange(index) {
  const { config, ranges } = await getStoredRanges();
  ranges.splice(index, 1);
  if (ranges.length) {
    config[currentVideoId] = ranges;
  } else {
    delete config[currentVideoId];
  }
  await browser.storage.local.set({ muteConfig: config });
  renderSavedRanges(ranges);
}

async function initExport() {
  const data = await browser.storage.local.get("muteConfig");
  const config = data.muteConfig || {};
  const videoCount = Object.keys(config).length;

  const section = document.getElementById("exportSection");
  if (!videoCount) {
    section.style.display = "none";
    return;
  }
  section.style.display = "block";

  const setExportStatus = (message, type) => {
    const el = document.getElementById("exportStatus");
    el.textContent = message;
    el.className = type || "";
  };

  document.getElementById("downloadBtn").addEventListener("click", () => {
    const json = JSON.stringify(config, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "recorded-config.json";
    a.click();
    URL.revokeObjectURL(url);
  });

  document.getElementById("copyBtn").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(config, null, 2));
      setExportStatus("Copied to clipboard.", "ok");
    } catch (e) {
      setExportStatus("Couldn't copy — try Download instead.", "error");
    }
  });
}

async function init() {
  initExport();

  const tabs = await browser.tabs.query({ active: true, currentWindow: true });
  const tab = tabs[0];
  if (!tab) {
    renderEmpty("No active tab found.");
    return;
  }
  currentTabId = tab.id;

  const isYouTubeVideoPage = /^https:\/\/www\.youtube\.com\/(watch|shorts)/.test(tab.url || "");
  if (!isYouTubeVideoPage) {
    renderEmpty("Open a YouTube video to record a mute timestamp.");
    return;
  }

  let info;
  try {
    info = await browser.tabs.sendMessage(tab.id, { type: "getPlaybackInfo" });
  } catch (e) {
    renderEmpty("Couldn't connect to this tab. Try reloading the YouTube page.");
    return;
  }

  if (!info || !info.videoId) {
    renderEmpty("Couldn't detect a video on this page yet. Try again in a moment.");
    return;
  }

  currentVideoId = info.videoId;
  const { ranges } = await getStoredRanges();
  renderRecorder(currentVideoId, info.currentTime || 0, ranges);
}

init();
