# Christmas blink tiles

A 62-second vertical rhythm video (1080×1920) for TikTok-style feeds. Gift tiles run down a 3D candy-cane
track; the reindeer's eyelids are the cue. A left tile means wink left, a right tile means wink right, a wide
gold tile means close both, and long tiles are held. On-screen captions are in Spanish by design.

`music.py` writes both the soundtrack and the note chart, so tiles, eyelids, effects and music share one clock.
The melodies are the public-domain "Jingle Bells" and "Carol of the Bells"; the arrangement is original.

## Rebuild

From the repository root, with `fluidsynth`, the FluidR3 GM soundfont, `ffmpeg`, Playwright and the Python
packages `numpy scipy mido`:

```sh
pnpm --dir videos/christmas-blink-tiles install
python3 videos/christmas-blink-tiles/music.py --out videos/christmas-blink-tiles/generated
node --test videos/christmas-blink-tiles/timeline.test.js
node scripts/render-video.mjs --dir videos/christmas-blink-tiles --fps 60 \
  --audio videos/christmas-blink-tiles/generated/soundtrack.wav \
  --out videos/christmas-blink-tiles/generated/reto-ojos-navidad.mp4
```

`generated/` is git-ignored. To change captions edit `hud()` in `main.js`; to change difficulty edit the blink
chart in `music.py`; `timeline.test.js` checks that every note still lands on a closed eyelid.
