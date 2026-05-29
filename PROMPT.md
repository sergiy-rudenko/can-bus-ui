# Build Prompt — LR4 CAN Bus Reader

Paste this into Claude Code (run from the repo root) to build the app.

---

Build a **React + Vite + TypeScript** single-page app called **"LR4 CAN Bus Reader"** that loads a candump log file from a 2015 Land Rover LR4 (3.0L supercharged petrol) and presents it through a beautiful, dark, automotive-cockpit-inspired UI. No backend — everything runs client-side in the browser.

## Input format

The log is `candump`/`candump -L` style, one frame per line:

```
(1780018222.266462) can0 3B9#6E3885C869148000
```

- `(timestamp)` = Unix epoch seconds with microseconds, in parentheses
- `can0` = interface name (ignore)
- `3B9` = arbitration ID (hex, 3 chars here)
- `#` separator
- `6E3885C869148000` = up to 8 data bytes as hex

Files can be large (~450k lines / ~25 MB). Parse efficiently: stream/chunk the file with a Web Worker so the UI never blocks. A sample file lives at `sample-data/lr4_sample.log` — wire it up as a "Load sample" button.

## Two views, toggleable in the top nav

### 1. Dashboard (digital cockpit)
A replay experience. A play/pause/scrub timeline steps through the log in time order; gauges and readouts update as frames stream past at adjustable playback speed (0.5x–10x, plus "instant").

Render **best-effort decoded signals** as gauges/cards. These mappings are EDUCATED GUESSES for JLR powertrain CAN (there is no official DBC), so:
- Put every decoded signal behind a `signals.ts` config table: `{ id, name, startBit/byteOffset, length, byteOrder, scale, offset, unit, min, max }`.
- Make it trivial to edit a mapping and see the gauge change. Show a small "guessed" badge on each.
- Start with these candidate signals and let the user correct them in a "Signal Editor" panel:
  - Engine RPM (look at IDs with fast-moving 2-byte fields)
  - Vehicle speed
  - Coolant temp
  - Throttle / pedal position
  - Steering angle (ID 217 looked active)
  - A rolling counter demo (ID 293 / 257 byte 1 increments — good sanity check that decoding works)
- If a signal can't be confidently mapped, show it as "unmapped" rather than faking a value.

Gauges: smooth animated radial gauges for RPM/speed, linear bars for temps/percentages, big numeric readouts. Use `requestAnimationFrame` for needle smoothing.

### 2. Analyzer (reverse-engineering tool)
For exploring raw data:
- **ID inventory table**: every arbitration ID, count, frequency (Hz), first/last seen, payload length, and a "volatility" indicator per byte (how often each of the 8 bytes changes) — this is the key tool for finding signals.
- Click an ID → **byte timeline**: small multiples / line charts of each byte's value over time, plus a hex matrix that highlights changing nibbles.
- **Live filter**: filter the raw frame stream by ID (multi-select), search hex, and pause/follow.
- **Bit/byte inspector**: select bytes, choose endianness + scale/offset, and live-preview the resulting decoded value as a chart — then "Save as signal" pushes it into the Dashboard config.

## Design direction
Dark automotive cockpit. NOT generic AI dashboard. Think: deep near-black background with a subtle carbon/grain texture, one bold accent (amber/orange instrument glow OR cool cyan — pick one and commit), crisp monospace for hex/data (e.g. JetBrains Mono or IBM Plex Mono) paired with a characterful display font for headings. Gauges should feel like real instrument clusters — tick marks, redline zones, glow. Staggered fade-in on load. Smooth, restrained motion. Use CSS variables for the whole theme. Avoid purple gradients, avoid Inter/Roboto.

## Technical requirements
- Vite + React 18 + TypeScript.
- Parsing in a **Web Worker**; show a progress bar while loading.
- Drag-and-drop file upload + file picker + "Load sample" button.
- Charting: lightweight (uvcharts/visx/recharts/canvas) — must handle thousands of points without lag (downsample for display).
- State: keep it simple (Zustand or React context).
- All client-side; deployable as a static site.
- `npm run dev` must work out of the box.
- Add a real `README.md` with screenshots section, usage, and a clear disclaimer that signal decodings are unofficial guesses.

## Decoding hints (from a real sample)
- ID `293`: byte[1] increments steadily (rolling counter) — use as decode sanity check.
- ID `257`: bytes increment in lockstep (counter/related signals): `307BE205D9060BE0` → `307BE206D9060CE0`...
- ID `280`: byte[2] varies a lot (`0F→00→01→02`), candidate for a fast signal.
- ID `295`: bytes[1..3] ramp together — candidate multi-byte value.
- ID `20B`: byte[1] and a mid field move — candidate.
- ID `215`, `2A6`: mostly static — likely config/status frames, deprioritize.

Build it now. Create the full project structure, install deps, and run a quick check that it parses the sample without errors. Work autonomously through the whole build; don't stop to ask about styling choices — commit to the cockpit aesthetic and execute.
