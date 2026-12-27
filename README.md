# Motion Lab — The Curiosity Lab
Prototype 0.1 · 2026-12-27

An original browser-based motion-analysis prototype. No student video uploads, accounts, third-party scripts, or server-side video processing.

## Start
Open index.html in a browser, or serve this directory from a local static web server.
The sample is a generated projectile video (720 × 400, 30 fps, 41 frames). It is synthetic, not measured real-world footage. Sample calibration is 100 px/m; origin (75,350) in native video pixels. A scale reference in the video represents one metre.

1. Click the orange ball's centre, with automatic advance enabled. For the sample, 5 frames per step works well.
2. Track at least three distinct frame times.
3. Choose horizontal and vertical variables and select a regression only after inspecting the data.
4. Export CSV or copy the selected graph columns to Desmos.
5. Open your own video. Set the origin, axes, known length and correct frame rate; then track.

## Architecture
- index.html: interface
- style.css: responsive layout and visual theme
- app.js: local video import, coordinate transformations, manual tracking, table, SVG plot, least-squares models, export
- sample.webm: original generated motion clip
- make_sample.py: sample generator (Pillow + ffmpeg)
- tests/check.mjs: DOM-stubbed tests of the application's numerical and state logic

Run tests: node tests/check.mjs

## Known limitations
- Not published or deployed. No changes to live Curiosity Lab repositories.
- Browser end-to-end testing was attempted but unavailable in this environment. Tests of mathematical/state logic and sample metadata passed; actual video seek behaviour, copy/download, touch, responsive rendering and browser compatibility still need real-browser verification.
- Sample uses constant frame rate. For imported videos, frame controls estimate increments from the entered FPS, using the displayed frame timestamp when the browser provides it. They are not yet a true decoder-based frame index and may repeat/skip frames for variable-rate phone footage.
- No embedded Desmos yet. Built-in linear/quadratic fits and TSV transfer are interim tools. Desmos licensing and integration remain open.
- Google Drive picker, private-file authorization, QR phone pairing and teacher-shared investigation links are not implemented.
- Video remains in the browser; data is not persisted after closing the tab. Export CSV before leaving.
- Single tracked object; total distance approximates the path between observations. Perspective and lens distortion are not corrected. Calibrate in the plane of motion.
- Unit selector controls the unit of the entered known length; changing it reinterprets that measurement, rather than automatically converting values.

## Next iteration
1. Test actual iPhone/Android recordings and Chromebook browser behaviour.
2. Verify/implement precise frame indexing, including variable-frame-rate footage.
3. Add Drive import with least-privilege authorization, then an expiring phone pairing flow.
4. Confirm Desmos API licensing; embed and synchronize graphing table.
5. Add saved investigation state, multiple tracks, sample library, and teacher sharing.
