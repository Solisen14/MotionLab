# Motion Lab — The Curiosity Lab
Prototype 0.2 · 2026-12-27

An original, free browser-based motion-analysis instrument. No student video uploads, accounts, third-party scripts, or server-side video processing.

## Start
Open `index.html` for the introductory landing page, or serve the directory with a static web server. The landing page links to `analyzer.html`, with optional `?source=sample` or `?source=local` routes.

- Choose **Try the sample** to use the generated projectile clip (720 × 400, 30 fps, 41 frames). It is synthetic, not measured real-world footage.
- Choose **Analyze your own video** to open a supported file from your computer. No account or upload to Motion Lab is required.
- Enable or disable **Tutorial** at any time. The tutorial preference is remembered locally (on/off only). Guided steps highlight controls, and successful calibration actions progress the tutorial. The sample provides target markers for calibration, not for tracking; click the ball yourself.
- The sample calibration is 100 px/m, with origin (75,350) in native video pixels. The scale reference in the video represents one metre. Guided tracking advances five frames after each measured point by default, allowing nine measurements across the 41-frame sample.
- Explore graphs and compare models, then export CSV or copy the selected graph columns to a Desmos table.

## Architecture
- `index.html` / `landing.css`: landing page and independent responsive presentation
- `analyzer.html` / `style.css`: motion analysis workspace and shared styles
- `app.js`: local video import, coordinate transformations, manual tracking, table, SVG plot, least-squares models, export
- `guide.js` / `guide.css`: optional contextual tutorial, source routing and calibration hints
- `assets/motion-hero.webp`: original AI-generated illustrative hero artwork; not a measured trajectory
- `assets/sample-poster.webp`: sample-video frame preview
- `sample.webm`: original generated motion clip
- `make_sample.py`: sample generator (Pillow + ffmpeg)
- `tests/check.mjs`: DOM-stubbed numerical and state-logic tests
- `tests/guide-check.mjs`: DOM-stubbed sample/local entry, guide progression and preference tests

Run tests: `node tests/check.mjs && node tests/guide-check.mjs`

## Known limitations
- Automated mathematical and guided-state tests pass; actual video seeking, clipboard/download, touchscreen, responsive rendering and browser compatibility require real-browser verification.
- Sample uses constant frame rate. For imported videos, frame controls estimate increments from entered FPS, using the displayed frame timestamp when the browser provides it. They are not yet a true decoder-based frame index and may repeat/skip frames with variable-rate footage.
- No embedded Desmos yet. Built-in linear/quadratic fits and TSV transfer are interim tools. Desmos licensing and integration remain open.
- Google Drive picker, private-file authorization, QR phone pairing and teacher-shared investigation links are not implemented.
- Video remains in the browser; data is not persisted after closing the tab. Export CSV before leaving. Only the tutorial on/off setting is retained in local storage.
- Single tracked object; total distance approximates the path between observations. Perspective and lens distortion are not corrected. Calibrate in the plane of motion.
- Unit selector controls the unit of the entered known length; changing it reinterprets that measurement, rather than automatically converting values.

## Next iteration
1. Confirm Desmos API licensing; embed and synchronize graphing table.
2. Test actual iPhone/Android recordings and Chromebook browser behaviour; verify precise frame indexing.
3. Add Drive import with least-privilege authorization, then an expiring phone pairing flow.
4. Add saved investigation state, multiple tracks, sample library, and teacher sharing.
