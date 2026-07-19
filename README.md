# YouTube Mute Scheduler

A tiny Firefox extension that auto-mutes YouTube videos during time ranges you define in a JSON schedule.

## Install

1. Clone or download this repo.
2. Open `about:debugging#/runtime/this-firefox` in Firefox.
3. Click **Load Temporary Add-on…** and select `manifest.json`.
4. Click the extension icon and import your schedule (see below).

> Temporary add-ons unload on restart. For a persistent install, sign it as an unlisted add-on on [addons.mozilla.org](https://addons.mozilla.org), or disable signature checks on Firefox Developer Edition/Nightly.

## Schedule format

A JSON file keyed by **YouTube video ID** — the 11-character string in the URL (`youtube.com/watch?v=`**`dQw4w9WgXcQ`**). It's the only identifier that's stable across title/channel edits and already present on every watch page.

```json
{
  "dQw4w9WgXcQ": [
    { "start": 15, "end": 30 },
    { "start": 90, "end": 105 }
  ]
}
```

`start` / `end` are playback seconds. Add as many videos and ranges as you like, then re-import the file whenever it changes — extensions can't watch local files for live updates.

## How it works

- `content.js` reads the video ID from the URL and mutes/unmutes the `<video>` element on `timeupdate`, based on the current schedule.
- Re-attaches on YouTube's SPA navigation (`yt-navigate-finish` + a URL-change fallback), since it never does a full page reload between videos.
- `options.html` imports and validates a schedule file, storing it via `browser.storage.local`.

## Limitations

- Manually unmuting during a scheduled range gets overridden on the next tick — muting is schedule-driven, not sticky per user action.
- No remote/auto-sync of the schedule file; it's a manual import.

## License

MIT
