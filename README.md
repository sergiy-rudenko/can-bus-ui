# LR4 CAN Bus Reader

A client-side React app that loads `candump` CAN bus logs from a 2015 Land Rover
LR4 (3.0L supercharged petrol) and visualizes them through a dark
automotive-cockpit interface. Everything runs in your browser — **no backend, no
uploads, nothing leaves your machine.**

> ⚠️ **Disclaimer — read this first.** This vehicle uses proprietary JLR CAN
> messages, not standard OBD-II PIDs, and there is **no public DBC**. Every
> signal decoding in this app is an **unofficial educated guess** derived by
> reverse-engineering which bytes move and how. Do **not** rely on any value for
> diagnostics, tuning, or safety decisions. Signals that can't be confidently
> mapped are shown as **"unmapped"** rather than faked.

## Screenshots

> _Run `npm run dev`, click **Load sample**, and capture these._

| Dashboard (digital cockpit) | Analyzer (reverse-engineering) |
| --- | --- |
| _`docs/dashboard.png`_ — radial RPM/speed gauges, coolant/throttle bars, counter readouts, full-log traces, and a play/pause/scrub timeline. | _`docs/analyzer.png`_ — ID inventory with per-byte volatility heatmap, byte timelines, hex matrix, frame stream, and the bit/byte inspector. |

## Features

### Dashboard — digital cockpit replay

- Play / pause / scrub timeline that steps through the log in time order.
- Adjustable playback speed: **0.5× – 10×**, plus **instant**.
- Smooth radial gauges (rendered with `requestAnimationFrame` needle damping),
  linear bars for temps/percentages, and big numeric readouts.
- Per-signal full-log traces with a live replay cursor.
- A **"guessed"** badge on every signal; unmapped signals read `—`.
- **Signal Editor** — edit any mapping in a table and watch the gauges change.

### Analyzer — reverse-engineering toolkit

- **ID inventory**: every arbitration ID with count, frequency (Hz), payload
  length, and an 8-cell **per-byte volatility** heatmap (the key tool for
  spotting signals). Sortable; filterable.
- **Byte timelines**: small-multiples line chart of every byte over time, plus a
  hex matrix that **glows on changed nibbles**.
- **Frame stream**: multi-select ID filter, hex/ID search, and a "follow replay
  cursor" mode that ties the raw stream to the Dashboard timeline.
- **Bit/byte inspector**: pick a byte range, endianness, scale & offset, preview
  the decoded series live, then **Save as signal** to push it to the Dashboard.

## Getting started

```bash
npm install
npm run dev      # works out of the box → http://localhost:5173
```

Open the local URL, then **drag in a `.log` file** or click **Load sample**.

```bash
npm run build    # static output in dist/ — deploy anywhere
npm run preview  # preview the production build
```

## Log format

```
(1780018222.266462) can0 3B9#6E3885C869148000
```

`(epoch.microseconds) interface  ID(hex)#data(hex, up to 8 bytes)`

Files up to ~450k lines / ~25 MB are parsed in a **Web Worker** using columnar
typed arrays, so the UI never blocks; a progress bar shows parse status. Charts
downsample (min/max bucketing) so hundreds of thousands of points stay smooth.

## Editing signal mappings

Default guesses live in [`src/signals.ts`](src/signals.ts). Each entry:

```ts
{ id, name, byteOffset, length, byteOrder, scale, offset, unit, min, max, guessed, display }
```

`raw * scale + offset` = engineering value. Set `guessed: false` to mark a signal
**unmapped** (the dashboard won't fabricate a value). Edit the file directly, use
the in-app **Signal Editor**, or build one interactively in the Analyzer's
inspector and **Save as signal**.

The starter guesses (all corrigible) are based on the sample log:

| ID  | Guess | Basis |
| --- | --- | --- |
| `295` | Engine RPM | bytes 1–2 ramp together |
| `20B` | Vehicle speed | mid field moves |
| `24B` | Coolant temp | byte 0 ≈ `0xC8` → plausible °C |
| `280` | Throttle / pedal | byte 2 swings fast |
| `217` | Steering angle | byte 1 active |
| `293` | Rolling counter | byte 1 increments — a decode sanity check |
| `257` | Counter B | bytes increment in lockstep |
| `2A6` | Boost pressure | **left unmapped** (semantics unknown) |

## Tech

React 18 · Vite · TypeScript · Zustand · Web Worker parsing · canvas charts ·
client-side only · zero tracking.
