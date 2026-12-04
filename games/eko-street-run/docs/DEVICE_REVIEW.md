# Eko Street Run — physical device review

The review build is at <https://eko-street-run-studio.mvplabx.chatgpt.site/eko/?test=1>. Access uses the owner's ChatGPT account. This is a private development build, with commercial quality still **NOT ACCEPTED**.

## Record the device and conditions

Write down the phone model, operating-system version, browser version, graphics setting, portrait/landscape orientation, battery level, whether it is charging, and whether screen recording is enabled. A warm phone and a cool phone are different test conditions. The visible graphics choices are Light, Balanced and Rich.

## First session: human control

Open the game in portrait orientation. Select **Run the City** and use only the instructions on screen. Swipe left/right to change lanes, up to jump and down to slide. Record where a control, obstacle or objective is unclear. Play at least five attempts, including a pause/resume and a return to the menu. Try touch buttons in Settings as a separate session.

Look for missed gestures, late visible responses, unfair contacts, foot sliding, sudden animation changes, clipped outer lanes, obscured obstacles and difficulty reading score or objectives. Report exact moments; a screenshot or short recording helps locate a defect. A successful automated input is not evidence that a human found the control satisfying.

## Sustained session: autonomous play

Select **Watch Tayo Run**. Let it continue for at least ten minutes without backgrounding the page. Observe district arrivals, jump/slide sequences, reward choices, failures and recoveries. Note when repetition becomes apparent and whether the next decision remains interesting. A surviving AI run alone does not establish entertainment quality.

Use Settings to explore all six districts separately, with daylight, night and rain. Change Light → Balanced → Rich → Light, then open the wardrobe and check all four outfits. The previously observed disappearing-body defect must not recur.

## Save the measurements

After the session, pause and return to the main menu. Open Settings and select **Save Device Test Report**. This button is available on the test link above; it downloads a JSON report locally. Return that report with the device details and observations. Nothing is uploaded automatically.

The report contains browser/render-call intervals, render resources, bounded run samples, input handling acknowledgements and browser/GPU identity. These are useful measurements, with explicit limits:

- Browser callback intervals are not GPU display-present times.
- Input acknowledgements are not input-to-photon latency. A high-speed external recording is needed for that measurement.
- Screen recording may change frame pacing and temperature; repeat one comparable run without recording.
- Browser heap figures do not include total GPU or operating-system memory.
- The browser cannot reliably identify thermal throttling. Record observed warmth and the test conditions.

## Acceptance targets

| Physical tier | Sustained rendering target | Physical input/display target |
|---|---|---|
| Lower-end Android | 30 fps; p95 ≤33.3 ms, p99 ≤50 ms | p95 ≤100 ms |
| Mid-range phone | 60 fps; p95 ≤16.7 ms, p99 ≤25 ms | p95 ≤75 ms |
| High-end phone | 60 fps with richer graphics; same pacing limits | p95 ≤75 ms |

These are targets, not claimed results. The existing cloud Chromium/SwiftShader recordings do not certify any phone tier. Device evidence is one gate alongside unfamiliar-player enjoyment, cultural review, meaningful progression and repeated comparable commercial preference tests.
