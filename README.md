<p align="center">
  <img src="icons/icon-128.png" width="80" height="80" alt="Mute Scheduler logo" />
</p>

<h1 align="center">YouTube Mute Scheduler</h1>

<p align="center">A tiny Firefox extension that auto-mutes YouTube videos during time ranges defined in a bundled config file.</p>

## Install

1. Clone or download this repo.
2. Open `about:debugging#/runtime/this-firefox` in Firefox.
3. Click **Load Temporary Add-on…** and select `manifest.json`.
4. Click the toolbar icon to confirm your schedule loaded.

> Temporary add-ons unload on restart. For a persistent install, sign it as an unlisted add-on on [addons.mozilla.org](https://addons.mozilla.org), or disable signature checks on Firefox Developer Edition/Nightly.

## Recording a mute range

1. Play a YouTube video and pause (or just note) where a muted section should start.
2. Click the toolbar icon. It shows the video ID and current playback time.
3. Adjust the **Start** / **End** fields (`min:sec`, e.g. `1:23`) — the ● button refills a field with the current playback time — and click **Save range**. Leave **Start** blank to mute from the beginning, or **End** blank to mute to the end of the video.

Recorded ranges are stored per video and applied automatically on future plays of that video, in this browser profile.

## Schedule format

Two sources are merged at playback time, both keyed by **YouTube video ID** — the 11-character string in the URL (`youtube.com/watch?v=`**`dQw4w9WgXcQ`**), the only identifier that's stable across title/channel edits and already present on every watch page:

- `config.json`, bundled at the repo root — good for a baseline schedule you want checked into version control.
- Ranges recorded from the popup, stored in `browser.storage.local` — good for timestamps you collect as you watch.

```json
{
  "dQw4w9WgXcQ": [
    { "start": 15, "end": 30 },
    { "start": 90 },
    { "end": 10 }
  ]
}
```

`start` / `end` are playback seconds; omit `start` to mute from the beginning, or `end` to mute through to the end of the video. To change `config.json` itself, edit it and reload the extension from `about:debugging`.

## Extracting your recorded data

Open the popup on any tab — an **Export recorded data** section appears at the bottom whenever there's anything saved, regardless of which video (or site) is currently open:

- **Download JSON** saves everything you've recorded, across all videos, as a single file.
- **Copy JSON** copies the same thing to your clipboard.

The exported file is in the same `{ videoId: [{start, end}, ...] }` shape as `config.json`, so you can merge it straight in — paste the videos you want to keep into `config.json` and they become part of the bundled baseline for the next release.

### Does it survive a cache wipe?

Yes. Recorded ranges live in `browser.storage.local`, which Firefox treats as extension data, not as site cache or cookies — clearing cache, cookies, or site data ("Clear Recent History") doesn't touch it. It's removed if you uninstall the extension, clear its storage explicitly (`about:debugging` → this extension → **Inspect** → Storage), or reset/delete the Firefox profile. Reloading a temporary add-on (or updating a signed one) with the same extension ID keeps its storage intact — that's why `browser_specific_settings.gecko.id` in `manifest.json` stays fixed. Still, since it's local to one profile and doesn't sync or version automatically, exporting periodically into `config.json` is the durable way to keep it.

## How it works

- `background.js` reads and caches `config.json` on startup.
- `content.js` merges `config.json` with any recorded ranges from storage, reads the video ID from the URL, and mutes/unmutes the `<video>` element on `timeupdate` accordingly. It also answers the popup's "what's playing, and at what time?" query.
- Re-attaches on YouTube's SPA navigation (`yt-navigate-finish` + a URL-change fallback), since it never does a full page reload between videos.
- `popup.html` talks to the content script to read/write ranges for whichever video is open in the active tab.

## Limitations

- Manually unmuting during a scheduled range gets overridden on the next tick — muting is schedule-driven, not sticky per user action.
- Recorded ranges live in the browser's local storage, not in `config.json` — they won't show up in git or sync across machines unless you export them (e.g. via `about:debugging` → storage inspection, or a future export feature).

## License

MIT
