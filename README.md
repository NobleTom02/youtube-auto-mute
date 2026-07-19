# YouTube Mute Scheduler (Firefox)

A Firefox extension that automatically mutes a YouTube video during specific
time ranges, defined in a config file you import.

## Identifying videos in the config file

**Use the YouTube video ID** (the 11-character string from the URL, e.g. the
`dQw4w9WgXcQ` in `youtube.com/watch?v=dQw4w9WgXcQ`) as the key.

Why this over alternatives:
- **Stable and unique** — one ID per video, forever. Titles get edited,
  channels get renamed, playlist positions shift; the ID never changes.
- **Always available** — it's right there in the URL on every watch/shorts
  page, so the content script can read it with zero extra API calls or
  network requests.
- **No ambiguity** — matching on title text risks collisions (duplicate or
  near-duplicate titles) and breaks the moment someone edits the title.

Config format:

```json
{
  "dQw4w9WgXcQ": [
    { "start": 15, "end": 30 },
    { "start": 90, "end": 105 }
  ],
  "M7lc1UVf-VE": [
    { "start": 0, "end": 10 }
  ]
}
```

`start`/`end` are in seconds of video playback time. Add as many ranges per
video as you like.

## Install (temporary, for development/personal use)

1. Go to `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on…**.
3. Select the `manifest.json` file inside this folder.
4. Click the extension's icon (or **Manage Extension → Preferences**) to
   import your config JSON file.
5. Open any YouTube video included in your config — it'll mute automatically
   during the ranges you set, and unmute afterward.

Note: a "temporary" add-on is removed when Firefox restarts. For something
permanent, either use `about:config` → `xpinstall.signatures.required` set
to `false` on Firefox Developer Edition/Nightly, or package and self-sign it
through addons.mozilla.org (as an unlisted add-on) if you want it to persist
across restarts on regular Firefox.

## How it works

- `content.js` runs on youtube.com pages, reads the video ID from the URL,
  looks up mute ranges for that ID in `browser.storage.local`, and toggles
  `video.muted` on the `<video>` element's `timeupdate` event.
- It re-checks the video ID on YouTube's SPA navigation (`yt-navigate-finish`,
  plus a URL-watching fallback) since YouTube doesn't do full page reloads
  when you click to a new video.
- `options.html`/`options.js` let you pick a local JSON file; it's validated
  and saved to `browser.storage.local`, which the content script reads.
- Uses the native `browser.*` promise-based WebExtension API (Firefox's
  standard), rather than Chrome's callback-based `chrome.*` API.

## Notes / limitations

- Extensions can't watch an arbitrary file on disk for live changes (no
  filesystem access API for that). Re-import the file via the options page
  whenever you edit your config.
- If you manually unmute a video *during* a scheduled mute range, the
  extension will re-mute it on the next range check. If you want manual
  unmutes to "win" until the next video, that's a small tweak to
  `content.js` (track a user-override flag on the `volumechange` event).
