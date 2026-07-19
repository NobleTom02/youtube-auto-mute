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

## Schedule format

`config.json`, bundled at the repo root, is keyed by **YouTube video ID** — the 11-character string in the URL (`youtube.com/watch?v=`**`dQw4w9WgXcQ`**). It's the only identifier that's stable across title/channel edits and already present on every watch page.

```json
{
  "dQw4w9WgXcQ": [
    { "start": 15, "end": 30 },
    { "start": 90, "end": 105 }
  ]
}
```

`start` / `end` are playback seconds. Add as many videos and ranges as you like.

To change the schedule: edit `config.json`, then reload the extension from `about:debugging`. The popup shows the currently loaded schedule so you can confirm the change took.

## How it works

- `background.js` reads and caches `config.json` on startup.
- `content.js` asks the background script for the schedule, reads the video ID from the URL, and mutes/unmutes the `<video>` element on `timeupdate` accordingly.
- Re-attaches on YouTube's SPA navigation (`yt-navigate-finish` + a URL-change fallback), since it never does a full page reload between videos.
- `popup.html` fetches `config.json` directly and displays it for a quick sanity check.

## Limitations

- Manually unmuting during a scheduled range gets overridden on the next tick — muting is schedule-driven, not sticky per user action.
- Changing the schedule requires editing `config.json` and reloading the extension; there's no in-app editor.

## License

MIT
