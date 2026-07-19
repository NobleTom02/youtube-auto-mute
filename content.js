// content.js
// Runs on every www.youtube.com page. Watches the <video> element and mutes
// it during any time range the config specifies for the current video ID.

let muteConfig = {};
let currentVideoId = null;
let mutedByExtension = false;
let videoEl = null;
let timeUpdateHandler = null;

// --- Config loading -------------------------------------------------------
// Two sources are merged: config.json bundled with the extension (read via
// the background script) and any ranges recorded from the popup, kept in
// browser.storage.local under the "muteConfig" key.

let bundledConfig = {};
let recordedConfig = {};

function mergeConfigs() {
  const merged = {};
  const videoIds = new Set([...Object.keys(bundledConfig), ...Object.keys(recordedConfig)]);
  for (const id of videoIds) {
    const combined = [...(bundledConfig[id] || []), ...(recordedConfig[id] || [])];
    const seen = new Set();
    merged[id] = combined.filter((r) => {
      const key = `${r.start}-${r.end}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
  muteConfig = merged;
}

function loadConfig() {
  browser.runtime.sendMessage({ type: "getConfig" }).then((data) => {
    bundledConfig = data || {};
    mergeConfigs();
  });
  browser.storage.local.get("muteConfig").then((data) => {
    recordedConfig = data.muteConfig || {};
    mergeConfigs();
  });
}

// Live-update if the popup records a new range while this tab is open.
browser.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.muteConfig) {
    recordedConfig = changes.muteConfig.newValue || {};
    mergeConfigs();
  }
});

// Lets the popup ask "what video is playing, and at what time?" so it can
// prefill the range-recording form.
browser.runtime.onMessage.addListener((message) => {
  if (message && message.type === "getPlaybackInfo") {
    return Promise.resolve({
      videoId: currentVideoId,
      currentTime: videoEl ? videoEl.currentTime : null,
    });
  }
});

// --- Video ID extraction ---------------------------------------------------
// The YouTube video ID (the 11-character "v" query param, e.g. dQw4w9WgXcQ)
// is the right key for the config: it's stable, globally unique per video,
// present in the URL on every watch page, and unaffected by playlist
// position, title changes, or which channel is being viewed.

function getVideoIdFromUrl() {
  try {
    const url = new URL(location.href);
    if (url.pathname === "/watch") {
      return url.searchParams.get("v");
    }
    // Handles youtube.com/shorts/<id>
    const shortsMatch = url.pathname.match(/^\/shorts\/([A-Za-z0-9_-]{11})/);
    if (shortsMatch) return shortsMatch[1];
  } catch (e) {
    // ignore
  }
  return null;
}

// --- Mute logic -------------------------------------------------------------

function getRangesForCurrentVideo() {
  if (!currentVideoId) return [];
  return muteConfig[currentVideoId] || [];
}

function handleTimeUpdate() {
  if (!videoEl) return;
  const ranges = getRangesForCurrentVideo();
  const t = videoEl.currentTime;
  const inRange = ranges.some((r) => {
    const start = r.start != null ? r.start : 0;
    const end = r.end != null ? r.end : Infinity;
    return t >= start && t < end;
  });

  if (inRange && !videoEl.muted) {
    videoEl.muted = true;
    mutedByExtension = true;
  } else if (!inRange && mutedByExtension) {
    videoEl.muted = false;
    mutedByExtension = false;
  }
}

function attachToVideo(el) {
  if (videoEl === el) return;
  if (videoEl && timeUpdateHandler) {
    videoEl.removeEventListener("timeupdate", timeUpdateHandler);
  }
  videoEl = el;
  mutedByExtension = false;
  timeUpdateHandler = handleTimeUpdate;
  videoEl.addEventListener("timeupdate", timeUpdateHandler);
}

function findVideoElement() {
  return document.querySelector("video.html5-main-video") || document.querySelector("video");
}

// --- Navigation handling -----------------------------------------------------
// YouTube is a single-page app: the URL changes without a full page reload,
// so we need to detect navigation and re-read the video ID + re-attach.

function onNavigate() {
  currentVideoId = getVideoIdFromUrl();
  mutedByExtension = false;

  const tryAttach = () => {
    const el = findVideoElement();
    if (el) {
      attachToVideo(el);
    } else {
      setTimeout(tryAttach, 300);
    }
  };
  tryAttach();
}

document.addEventListener("yt-navigate-finish", onNavigate);

// Fallback in case yt-navigate-finish isn't fired (older/newer YouTube builds)
let lastUrl = location.href;
new MutationObserver(() => {
  if (location.href !== lastUrl) {
    lastUrl = location.href;
    onNavigate();
  }
}).observe(document, { subtree: true, childList: true });

// --- Init ---------------------------------------------------------------

loadConfig();
onNavigate();
