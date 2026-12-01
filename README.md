# Gunty Radio

Satellite-radio-style web radio player. Clean **SiriusXM Tour Radio / 360L home-radio vibe** with a
portable-radio feel on mobile (Stiletto-2 style): dark chassis, brushed-metal trim, big backlit LCD,
hardware keys, LEDs, a rotary volume knob, live station search, genre filters with custom icons,
and resilient stream fallback.

## Features
- Hardware-radio UI: dark chassis + metal trim, backlit LCD screen, scanlines, signal/LED indicators
- Responsive: wide 360L-style home layout on desktop, portable-radio layout on mobile
- **Presets / Favorites bank** (8 numbered keys) with quick play
- **Cool custom icons for every genre** (inline SVG, no external assets)
- Live station search and genre filters
- Yacht Rock and Portugal categories
- Stream fallback URLs for selected stations
- Live ICY "now playing" track identification (with click-to-edit fallback)
- Report-a-problem link (top and bottom)

### Favorites presets
WSOU 89.5 FM · WBJB 90.5 The Night · Pure Rock Radio · ALL-Underground Hip Hop · FX Radio ·
Third Rock Radio · punkrockradio.ca · 94.7 The Block

## Stream health
All station streams (primary + fallback) are verified working. Run the checker:

```sh
node tools/check-streams.mjs index.html stream-report.json
```

## Run
Open `index.html` in a browser, or serve the folder with any static web server.

## Live site
https://teeody.github.io/gunty-radio/
