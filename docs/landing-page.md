# Notebook landing page

## Current version — November 10, 2026

The notebook fills the viewport edge to edge, with no surrounding desk margin. The latest handwriting comes from the user's **7.17.58 PM** photograph, including the two handwritten sound buttons. Morning is now the only lighting mode: the selector, automatic clock switching, and afternoon/night renderers have been removed. These are pages of the same React/Vite website:

- `/` and `/index.html`: **Landing page**.
- `/home` and `/home/`: **Home**, the existing portfolio and accessibility mascot.
- `/404` and unknown paths: the existing black-hole page; its home link goes to `/home`.

Home and the 404 remain lazy-loaded. The notebook does not load Three.js or GSAP. Home's visual design and mascot were not changed by this landing-page revision.

## Real handwriting, lighter ink

`scripts/extract-notebook-handwriting.py` reads the supplied photograph, removes its paper exposure and printed ruling, and extracts the actual ink. Word boundaries were checked against the photo so mobile line wrapping does not require synthesizing letters.

The new extraction preserves soft stroke edges instead of clipping them aggressively to solid black. The pen color is now warm charcoal `#43413b`. No handwriting font, generated handwriting, or AI artwork is used. Some fine traces and natural irregularities from the photo remain.

- Current transparent assets: `public/landing/handwriting-v2/`.
- Word transcription and source dimensions: `src/components/landing/handwriting.json`.
- Semantic rendering and controls: `src/components/landing/LandingPage.tsx`.
- Extraction proof: `docs/landing-v2-captures/handwriting-proof.png`.

The visible strokes are image backgrounds on real HTML words, keeping the text selectable and available to screen readers. Forced-colors and print modes show a plain text transcription. The handwritten sound labels are actual HTML buttons with explicit pressed states and visible focus. An ink-style SVG checkmark appears beside the active label; the inactive mark keeps its space to prevent layout jumps. The checkmark is a small drawn icon, not an extracted sample of the user's handwriting. There is no visible on/off caption; load errors remain announced to screen readers.

## Full-screen layout

`landing.css` owns the paper, ruling, gutter, binding, controls, and responsive layout. The book starts at `(0, 0)`, spans 100% of the viewport width, and is at least one viewport tall. Longer content scrolls vertically.

- **1100px and wider:** two complete pages. The right page remains blank.
- **600–1099px:** the written page plus a 48px strip of the blank page.
- **Below 600px:** only the written page, with the binding visible at the right edge. Individual handwritten words wrap; the writing is not scaled down to fit an entire line.
- Sound controls sit on the paper, above the introduction, and remain at least 44px tall. Mobile padding accounts for safe areas.
- Saved larger-text, higher-contrast, and reduced-motion preferences still apply. OS reduced motion and contrast settings are also honored.

## Lighting model

The reference photographs and [burcs.dev](https://burcs.dev/) guide the visual direction. They are not background images or exact layouts to copy.

`NotebookLighting.tsx` computes one small, static morning illumination map. A shallow curved-paper height field and a recessed gutter affect the sunlight projection. Light passes through a bounded window aperture and blind gaps. Shadow edges soften as the receiving surface gets farther away, rather than remaining identical stripes everywhere. A diffuse ambient term keeps the writing readable.

The map multiplies the paper **and ink** together, so lighting does not paint a pale veil over the writing. Lighting is still at all times; there are no mode transitions or continuous animation.

This is an art-directed approximation of illumination, **not a full ray tracer or a claim of physically exact rendering**. The lighting coefficients include a readability allowance. The underlying principles were checked against *Physically Based Rendering*: [soft shadows from area lights](https://pbr-book.org/4ed/Light_Sources/Area_Lights) and [surface angle/distance in light transport](https://pbr-book.org/4ed/Introduction/Photorealistic_Rendering_and_the_Ray-Tracing_Algorithm).

For performance, the map is capped at 440px wide / 1200px high, drawn initially and after a debounced resize. There is no continuous lighting animation, render loop, or per-frame noise. CSS/SVG provide the paper grain and binding. If canvas drawing is unavailable, a warm CSS lighting fallback remains.

## Sound

The page always looks like morning, regardless of device time or any lighting preference stored by a previous version. Sound can be enabled at any time of day.

The supplied morning recording was unusually quiet: the initial loop measured **−40.50 LUFS**, before the old 0.22 playback gain reduced it further. The new asset was raised by 20.5dB and measures **−19.91 LUFS**, with **−4.16dBTP** peak headroom. Playback gain is 0.8, giving an approximate output level of −21.85 LUFS. The file is not clipped.

Current asset: `public/landing/audio/morning-birds-audible-loop.mp3`. The original 15-second recording was previously joined with a two-second overlap, giving a decoded **13-second seamless loop**. Only the supplied audio is used.

`MorningAudio.ts`:

- **Sound on** enables playback; repeated clicks do not create duplicate sources or turn it off.
- **Sound off** fades out and suspends audio.
- Sound starts off on each fresh page load and no file is fetched before opt-in.
- The checkmark moves between Sound on and Sound off immediately, including keyboard activation. The selected background highlight and visible status caption have been removed.
- A looping decoded Web Audio buffer avoids media-element restart gaps. Fades last 1.25 seconds.
- Hidden documents stop/suspend playback. Returning can resume only if the visitor already opted in. The off preference remains off.
- Load failures show a recoverable status; the writing and portfolio link still work.

## Links

- **Optimas.AI Inc** → `https://www.optimas.ai/`, new tab with `noopener noreferrer`.
- **Brandon Strittmatter** → `https://burcs.dev/`, new tab with `noopener noreferrer`.
- **Go to my portfolio →** → `/home`, immediate navigation in the same tab.

## Run and deploy

```sh
npm install
npm run dev -- --host 127.0.0.1 --port 5176 --strictPort
npm run lint
npm run build
```

Use the existing Vercel project, **Vite** preset, build command `npm run build`, and output directory `dist`. The existing `vercel.json` rewrite supports direct `/home` and `/404` visits. No separate deployment is needed; these changes have not been deployed.

## Verification

`scripts/verify-landing.cjs` launches isolated Chromium and checks nine viewports: 1776×946, 1440×955, 1366×768, 1100×768, 1024×768, 768×1024, 390×844, 320×568, and 812×375. It checks viewport coverage, overflow, handwriting loading, morning-only rendering, checkmarks, absence of the selector/caption, actual new-tab navigation, same-tab portfolio navigation, Home/menu operation, reduced motion, and resizing the same page between desktop and mobile. Old stored mode preferences and clock changes cannot change the morning lighting.

`scripts/verify-landing-audio.cjs` checks real decoded playback, normalized-file duration, gain, separate button behavior, repeated clicks, fading/suspension, simulated document visibility, retained off state, failure/retry, and saved accessibility preferences at 320px.

Screenshots and reports: `docs/landing-v2-captures/`. The first implementation's captures remain in `docs/landing-captures/` for comparison. Build and lint are also checked. The pre-existing >500KB advisory concerns the lazy-loaded 404 bundle.

Audio loudness was measured with FFmpeg and playback state was tested in Chrome. Final perceived loudness still depends on the visitor's speakers/headphones and system volume.
