# Independent verification — missing-body P0 repair

Date: 4 December 2026. Reviewer: `commercial_references`, independent of the implementation. Scope: verify the specific missing-body defect reported as R2-CUI-01. This is an artifact-only review; no browser, renderer, or regression suite was launched by this reviewer.

## 1. Verdict

**R2-CUI-01 is verified repaired within the inspected cases of the captured repair build.** Complete torso, garments, legs, footwear, and hair/headwear are visible again in actual integrated portrait captures, including low quality and a return to Light graphics after a higher-quality state.

**Frozen R2 remains REJECTED. The complete game remains NOT ACCEPTED.** This narrow defect closure does not approve animation, camera, wardrobe composition, frame pacing, physical-phone usability, commercial parity, or later R3 changes. The subsequent camera, props, styling, and cache work is outside these captured bytes and requires a fresh integrated R3 review.

## 2. Evidence and reproducibility

Evidence root: `artifacts/eko-commercial/p0-material-fix/`. The manifest describes an unmodified integrated page exercised through native quality/outfit controls and actual run inputs, with no pose/rendering overrides. Capture interval: **17:11:10.782–17:12:49.341 UTC**, or **18:11:10.782–18:12:49.341 Lagos time**. There are 18 labelled screenshots and a 99.280-second, 390 × 844 recording, `native-quality-and-outfit-inputs.webm`. The recording is encoded at 25 fps; that is not a claim of 25 distinct presented frames each second.

The reviewer independently hashed the copied `source/main.js` and `source/tayo.js`; both match the capture manifest:

| Source | SHA-256 |
|---|---|
| Captured repair `main.js` | `a3c5c7e252ffdf817d11d6732846f8ec81301d6b63348c7b27f86e96e1cbda94` |
| Frozen R2 `main.js`, recorded by its earlier manifest | `6aacc59e826e88ed18188a6cff8d869273ee11cf6b58969e12bfc0894c921df9` |
| Character `tayo.js`, unchanged between those captures | `90886f0cec1900330c3eb30daaa1e3a2ac96f58147a70f7f36872a5e31b1aa6a` |

Directly inspected repair screenshots:

- `low-wardrobe-lagos-streetwear.png`: complete teal jacket, trousers, shoes, hair, and satchel strap.
- `low-wardrobe-yoruba-agbada-fila.png`: complete blue garment, fila, trousers, and shoes.
- `low-right-lane-igbo-isi-agu-red-cap.png`: complete dark garment, red cap, limbs, and shoes during the integrated run.
- `low-right-lane-hausa-baban-riga-cap.png`: complete green garment, cap, trousers, and shoes during the integrated run.
- `transition-high-wardrobe-street.png` and `transition-low-wardrobe-street.png`: complete streetwear character remains visible in both labelled quality states.

Independent video-frame extracts are retained in `artifacts/eko-commercial/critic-character-p0-repair/`. No interpolation or replacement rendering was used.

| Video PTS | Direct observation |
|---|---|
| 12.00 s | Complete blue outfit in the wardrobe |
| 23.00 s | Complete streetwear runner in the right lane |
| 47.00 s | Complete baban-riga runner in the right lane |
| 60.00 s and 76.00 s | Complete blue wardrobe outfit in later parts of the native sequence |
| 91.00 s | Complete green wardrobe outfit |
| 97.00 s | Settings screen visibly selects **Light** graphics |
| 98.90 s | Complete streetwear character after that Light selection |

These sampled timepoints establish surface presence in the inspected sequence. They do not establish uninterrupted absence of flicker between every frame or provide a normal-speed movement-quality verdict.

## 3. Defect finding and verification

**Moment →** R2 low-quality portrait screenshots showed only a detached head and hands. In the repair screenshots and native recording timepoints above, the selected character is complete.

**Expected experience →** Quality changes preserve the player's body and outfit silhouette.

**Observed experience →** Torso, garment, legs, feet, and hair/headwear remain visible in the inspected low-quality wardrobe, right-lane runs, and quality-transition cases. The prior floating-head failure is absent from those actual rendered frames.

**Why →** The output now supports recognition of the chosen outfit and the basic body/action silhouette. This closes the specific rendering failure, while finer motion/contact quality remains a separate question.

**Severity →** Original severity P0. Status: **repair verified for this captured source and tested configurations**.

**Exact improvement verified →** The captured integrated render preserves character surfaces across the observed native quality/outfit sequence. This reviewer does not infer the technical mechanism solely from the screenshots.

**Supporting regression evidence →** The reviewer read, but did not rerun, the builder's two framebuffer-regression reports:

| Report | Cases | Cases with more than one differing pixel | Maximum differing pixels |
|---|---:|---:|---:|
| `/workspace/scratch/3101ebd35892/tayo-p0-regression-red-isolated/render-regression.json` | 32 | 16, all low-quality cases | 4,985 |
| `/workspace/scratch/3101ebd35892/tayo-p0-regression-green/render-regression.json` | 32 | 0 | 1 |

The recorded procedure compares a frozen pose/camera framebuffer against a freshly compiled same-material reference after palette setup and quality changes. The red report serves historical R2 main-source bytes; the green report serves the repair main-source hash above. Both record the same character-source hash. These are useful reproducible regression results, with the independently inspected native screenshots/video providing the actual visible confirmation. They are not commercial-quality comparisons.

## 4. Score status

No 100-point experience rescore is issued for a narrow material-rendering repair. The R1/R2 rubric and unresolved findings remain in force. A later R3 review may replace the broken-rendering diagnostic score using complete integrated evidence; it must not rewrite the R2 verdict.

## 5. Character identity

The repair restores the existing visible outfit differences and Tayo's streetwear silhouette. It does not authenticate the garment designs culturally or establish that the models, expressions, materials, or animation meet the commercial benchmark.

## 6. Mobile and performance limits

The capture uses Chromium ANGLE Vulkan SwiftShader and viewport emulation. Low-quality game raster is 331 × 717 within the 390 × 844 viewport. The manifest reports no page errors or context losses. None of this is a physical-phone performance or touch-usability result. The earlier cadence concerns remain open.

## 7. Required follow-through

Freeze and capture the final R3 integration after the subsequent edits. Retain this quality-transition regression, and include complete bodies in every outfit and preset, both edge lanes, jump/slide/landing/hit/recovery, menu/wardrobe, and night/rain. Reassess the existing portrait scale, vehicle occlusion, tutorial/button layout, wardrobe contrast, and real-time movement findings independently.

**Closure applies only to R2-CUI-01 on the recorded repair build. R2 stays rejected; full R3 and commercial acceptance remain outstanding.**
