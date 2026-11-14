# Homepage revision — 3 November 2026

Reference: Figma Portfolio V2, file `7MIs1M1JJP5PV252zBJnDq`, node `442:73` (1440 × 955).

## Follow-up — mascot scale regression fixed

The submitted recording revealed a larger pose appearing at each loop boundary. The new Figma still (1122 × 1402) had been inserted into the original 1254 × 1254 sprite sequence and styled differently. That mixed source/canvas treatment was a regression introduced in this revision; checking one pose's wrapper bounds did not adequately verify the full animation.

Restored `Curl_01.png` alongside the other original animation frames and the existing attentive pose. Every pose now shares one square rendering box, scale, orientation and baseline; the frame-specific reference class and mirroring exception were removed. `max-width: none` prevents Tailwind's default image constraint from squeezing that square into the narrower control, which had also reduced the visible size of the original poses. The Figma still remains downloaded but is no longer an animation frame. No source raster files were edited. Bottom-right control placement and inward-opening menu are unchanged.

`scripts/verify-mascot.cjs` checks all six poses over four complete loops at desktop and mobile sizes, asserts identical rendered image geometry (including the menu-open pose), and confirms reduced motion stays still for five seconds. The contact sheet confirms the larger-pose jump is gone. Build/lint pass. The preview is `homepage-captures/mascot-stability/mascot-fixed-preview.mp4`.

The observations below record the initial Figma implementation; this follow-up supersedes their first-pose/export handling.

## Observed and implemented

- A 344px sidebar with 24px top/left inset, 320px text/divider measure and 72px section gaps. Social destinations and Resume now sit under the interests, not at the workspace bottom.
- A vertical divider at x=360, inset 26px vertically. Workspace starts at x=376, with a 31px right inset and top utility divider at y=59.
- Portrait grows from 28px to 36px. Main editorial/interest text is 15px/24px; supporting text is 13px/21px. The updated Figma sizes supersede the previous 16px/14px annotation changes; unchanged homepage controls retain their unitless 1.5 line-height. Weather uses the reference's Instrument Sans; the rest remains Inter.
- Internship copy becomes “Currently interning at Optimas.AI Inc”, with the existing company destination retained. Three.js caption becomes “Did not want to be left with only ‘design’ skills” (curly double quotes in the UI). Cinema's caption is removed. Other copy and links remain.
- Mascot moves to the bottom-right: 110 × 137px, 8px edge insets. The new Figma pose is mirrored inward, while existing animation poses already face inward. Existing square animation canvases receive wrapper-only alignment; source images are not edited.

## Menu placement and responsive decisions

The supplied frame shows the closed mascot, not a redesigned open menu. The existing menu's contents, switches and behavior are retained. On desktop it opens to the mascot's left with an 8px gap, right-origin animation and a 280px width. Its maximum height is viewport-bounded, with internal scrolling. It no longer extends beyond the right edge.

The existing 1024px structural breakpoint remains. Below it the information rail stacks above the workspace; the mascot uses a 76 × 98px slot and 12px safe-area-aware bottom/right insets. The menu sits above it, with 12px horizontal gutters and a viewport-relative scrolling limit. The desktop sidebar scrolls independently on short screens or when text is enlarged, instead of clipping its links. Footer/weather space is reserved at the end of the mobile document.

Escape returns focus to the trigger; keyboard activation remains immediate; outside clicks dismiss. Reduced-motion and saved accessibility preferences remain supported. The larger-text selectors were made more specific so the bio and interest headings actually enlarge to 20px rather than being overridden by the older 16px rule.

## Assets

All assets from the design context were downloaded into `public/figma/homepage-2026-11/`. No temporary Figma URLs are referenced at runtime. SVG root dimensions are unchanged; line artwork tiles in CSS rather than being stretched. Dynamic weather remains time/condition driven: the exact reference cloud asset is used for the cloudy state; other states use the existing icon components. The wording therefore intentionally varies from the static Figma weather sample. Existing hover and continuous-motion states also intentionally vary from the static reference.

| Local asset | Figma slot | Rendered size |
| --- | --- | --- |
| avatar.png | 557:307 | 36 × 36, cover crop as specified |
| mascot.png | 560:346 | 110 × 137 desktop, 76 × 98 mobile, contain |
| github.svg / linkedin.svg / email.svg / behance.svg | 557:332 / 334 / 336 / 338 | 22 × 22 each |
| hammer.svg | 557:282 | 40 × 40 |
| arrow-up-right.svg | 557:295 | 16 × 16 |
| cloud.svg | 557:277 | 24 × 24 in cloudy weather |
| bio-divider.svg / interests-divider.svg | 557:312 / 329 | intrinsic 320 × 1, repeating horizontal backgrounds |
| rail-divider.svg | 557:342 | intrinsic 903 × 1, rotated wrapper, viewport-height line |
| workspace-divider.svg | 557:280 | intrinsic 1033 × 1, repeating horizontal background |

## Verification

`scripts/verify-homepage.cjs` runs an isolated headless Chrome profile, not the user's browser session. Tested 1440×955, 1612×884, 1024×600, 390×844, 320×568 and 812×375. No horizontal document overflow or page errors. Every image loaded and icon masks have non-empty geometry. At the reference size the mascot bounds are exactly x=1322, y=810, w=110, h=137; links begin at x=24, y=630. Inter loaded successfully. Open menus remain inside the viewport at all tested sizes.

Both reduced-motion and normal-motion paths were exercised, including image sequence advancement, pointer opening, keyboard opening, Escape/focus return, outside-click dismissal, all five switches, larger text, and reset. Screenshots and detailed bounds are in `homepage-captures/`; `verification.json` records the checks. Build and lint pass; the pre-existing 404 bundle-size warning remains. The 404 components and mixed audio files were not changed. No deployment was performed.

![Desktop reference layout](homepage-captures/1440x955-closed.png)

![Desktop menu opening inward](homepage-captures/1440x955-open.png)

![Mobile menu above mascot](homepage-captures/390x844-open.png)
