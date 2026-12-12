# Gunty Radio

Web radio player in a neon night-city style: magenta/cyan chrome on deep violet, twinkling
string lights, falling snow, a scrolling neon ticker, and a backlit LCD in a dark
hardware-radio chassis — with a portable-radio layout on mobile. The player bar sits at the top
(under the search box, above the channel guide), and playback keeps going on the lock screen /
in the background via the Media Session API.

## Features
- Neon hardware UI: violet chassis, backlit LCD, scanlines, LEDs, touch-friendly volume slider
- On-screen title shows **CHANNEL GUIDE** on All and the selected genre (e.g. PUNK, FAVORITES)
  otherwise — essential on mobile, where genre buttons are icon-only
- **Spinning vinyl record** next to the player (spins only while audio is playing; click it for Play/Pause)
- **Always-visible Play ⏵ / Stop ⏹ transport controls** with labels and sensible disabled states
  (Stop keeps the last station; pressing Play resumes/restarts it), plus a big header **STOP** button
- **Favorite presets have the same Play/Pause controls as station cards** (round button per preset:
  ▶ to play/resume, ❚❚ while that preset is playing)
- Christmas touches: string-light garland, snowfall, neon ticker, tree logo
- Responsive: wide home layout on desktop, portable layout on mobile
- **Presets / Favorites bank** (8 numbered keys) with quick play
- **Cool custom icons for every genre** (inline SVG, no external assets)
- Live station search and genre filters
- Yacht Rock and Portugal categories
- Stream fallback URLs for selected stations; every primary is the **highest-quality stream
  verified for that station** (e.g. Radio Paradise 320k AAC, WFMU 256k AAC, KEXP 160k AAC,
  KUTX 192k MP3, best AAC variants for Mega Hits/WXXI/WDHA/WUOM)
- HLS (.m3u8) stations supported beyond Safari via a guarded Hls.js fallback (native playback
  preferred where available; plain playback needs no CORS — the `<audio>` element sends no
  Referer, which SomaFM requires)
- Live ICY "now playing" track identification (with click-to-edit fallback)
- "Request station or report problem" link (top and bottom)

### Favorites presets
WSOU 89.5 FM · WBJB 90.5 The Night · Pure Rock Radio · ALL-Underground Hip Hop · FX Radio ·
Third Rock Radio · punkrockradio.ca · 94.7 The Block

## Stream health
All 67 stations (94 stream URLs incl. fallbacks) are verified working: ffprobe/decode checks pass
(one transient live-stream packet glitch on the WFMU 256k AAC decode test passed 3/3 on retry and
plays in-browser) and a headless-Chromium playback sweep played **67/67 stations** — every
station's primary URL is the best-quality variant found for it. Run the checker:

```sh
node tools/check-streams.mjs index.html stream-report.json
```

## Run
Open `index.html` in a browser, or serve the folder with any static web server.

## Live site
https://teeody.github.io/gunty-radio/

## Android app
- APK (sideload): https://teeody.github.io/gunty-radio/gunty-radio.apk
  (`com.teeody.guntyradio`, Android Auto media app; SHA-256
  `4942cabdb265a255bbc628bad7005ad65fc0a84b449177a24c5073637794121c`)
- Session transcript PDF: https://teeody.github.io/gunty-radio/gunty-radio-session-transcript.pdf
