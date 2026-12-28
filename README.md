# Motion Lab — The Curiosity Lab
Prototype 0.4.1 · 2026-12-28 (embedded Desmos enabled for prototype evaluation)

An original, free browser-based motion-analysis instrument. No student video uploads, accounts, or server-side video processing. The optional Desmos calculator is enabled for prototype evaluation and does not load any third-party script unless opened.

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
- `frame-timing.js`: dependency-free local MP4/MOV and WebM presentation timestamp indexing, constant/variable rate detection, and midpoint seeks
- `desmos.js` / `desmos-config.js`: optional, lazy-loaded Desmos API adapter; synchronizes selected numerical measurements to one table while preserving separate student expressions.
- `guide.js` / `guide.css`: optional contextual tutorial, source routing and calibration hints
- `assets/motion-hero.webp`: original AI-generated illustrative hero artwork; not a measured trajectory
- `assets/sample-poster.webp`: sample-video frame preview
- `sample.webm`: original generated motion clip
- `make_sample.py`: sample generator (Pillow + ffmpeg)
- `tests/check.mjs`: DOM-stubbed numerical and state-logic tests
- `tests/guide-check.mjs`: DOM-stubbed sample/local entry, guide progression and preference tests

- `tests/timing-check.mjs`: compares file frame indices to FFprobe for generated 24/60/120/240 fps, variable-rate, rotated, trimmed, and retimed recordings, plus the built-in sample. Optional local video filenames are accepted as arguments.
- `tests/transport-check.mjs`: simulated browser seek and frame-presentation events; transport, endpoints, forward/backward stepping, timing errors and measurements.

- `tests/desmos-check.mjs`: mocked Desmos API integration, data/axis synchronization, preserved expressions, lazy load and network-failure fallback.

Run tests: `node tests/check.mjs && node tests/guide-check.mjs && node tests/transport-check.mjs && node tests/desmos-check.mjs && node tests/timing-check.mjs` (the last test requires FFmpeg and FFprobe).

## Known limitations
- The frame-timing reader is verified against FFprobe. Live Chrome checks covered an actual 1080p, 30 fps MOV, forward/backward steps at 120 and 240 fps, variable-rate MP4 and WebM, and the original sample regression. Further real-device testing remains necessary (iOS, Android, Chromebook, Safari and different codecs).
- Indexed MP4/MOV and WebM recordings use presentation timestamps (including variable-rate footage) rather than nominal FPS. Frame stepping seeks inside the selected frame’s interval, verifies the browser’s presented timestamp where supported, and refuses to track a frame after a failed confirmation. The UI and CSV use source-video playback seconds. If a slow-motion clip was exported with retimed playback, convert these seconds to physical elapsed time separately.
- Unsupported/fragmented containers, ambiguous multi-video tracks, unsupported edit lists, WebM video lacing, WebM files above 64 MiB, and other unindexable metadata fall back to clearly labeled approximate FPS stepping. Browser codec support varies, particularly HEVC. If the browser cannot decode a file, try H.264 MP4 or WebM. The app does not upload or transcode videos.
- The embedded Desmos integration has been implemented against the documented API, tested with a mock, and enabled for prototype evaluation using the supplied browser-facing project key. Verify live calculator behavior and confirm license scope before broader public production use. Built-in linear/quadratic fits and TSV transfer remain available.
- Google Drive picker, private-file authorization, QR phone pairing and teacher-shared investigation links are not implemented.
- Video remains in the browser; data is not persisted after closing the tab. Export CSV before leaving. Only the tutorial on/off setting is retained in local storage.
- Single tracked object; total distance approximates the path between observations. Perspective and lens distortion are not corrected. Calibrate in the plane of motion.
- Unit selector controls the unit of the entered known length; changing it reinterprets that measurement, rather than automatically converting values.

## Next iteration
1. Confirm Desmos API licensing/permission for broader public production use, including programmatic table synchronization and the actual production domain; continue live integration testing.
2. Continue actual iPhone/Android and Chromebook browser compatibility testing; expand indexing support if needed.
3. Add Drive import with least-privilege authorization, then an expiring phone pairing flow.
4. Add saved investigation state, multiple tracks, sample library, and teacher sharing.

## Desmos integration (prototype evaluation)

The public free Desmos graphing calculator can be opened separately and accepts pasted tab-separated numerical data. For a live, same-window integration, the [Desmos API v1.11 documentation](https://www.desmos.com/api/v1.11/docs/index.html?lang=en-us) supports GraphingCalculator, table setExpression, updateSettings, and setMathBounds.

The [API terms](https://www.desmos.com/api-terms) and [plan descriptions](https://www.desmos.com/my-api) distinguish free personal/school uses from public end-user production applications. Confirm permission for both public educational deployment and programmatic table synchronization with Desmos Studio before setting `enabled: true` and furnishing an approved browser-facing key in `desmos-config.js`. Never put secret account credentials in this public repository or use the demo key for production. No purchase or registration is performed here.

- The calculator loads only when selected. The local video and tracking remain functional without it or if loading fails.
- Chosen horizontal/vertical columns use `x_1` and `y_1`. Calibration, additions, deletions, undo, axis changes, time-zero changes and session resets update the managed measurement table. Student expressions outside that table are left alone. If the managed table is manually edited, Refresh data restores the tracked measurements.
- Fit to data is optional; the viewport fits automatically on first data or changed axes. The built-in regression tools remain in Quick graph. Students create their own functions, regressions and derivatives in Desmos.
- The integration passes only selected numerical measurements to the calculator, not the video or filename. Once an authorized deployment loads the external script, Desmos's own privacy policies apply. Verify the approved domain, license scope, privacy terms, and live calculator behavior (including accessibility and on real school devices) before release.
