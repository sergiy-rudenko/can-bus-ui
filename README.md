# LR4 CAN Bus Reader

A client-side React app that loads `candump` CAN bus logs from a 2015 Land Rover
LR4 (3.0L supercharged petrol) and visualizes them through a dark
automotive-cockpit interface. Everything runs in your browser — **no backend, no
uploads, nothing leaves your machine.**

> ⚠️ **Disclaimer — read this first.** This vehicle uses proprietary JLR CAN
> messages, not standard OBD-II PIDs, and there is **no public DBC**. This app
> ships **zero confirmed signal mappings**. It will not invent values: anything
> not behavior-verified reads **"—"**. Do **not** rely on any number for
> diagnostics, tuning, or safety decisions.
>
> The bundled `sample-data/lr4_sample.log` was captured **engine-off**
> (ignition/accessory only), so it contains **no RPM, coolant, or throttle
> data**. An earlier version of this app seeded those as guesses and showed a
> fake "~3876 RPM" — that was a rolling **counter** being decoded as a 16-bit
> value. The app now classifies each ID by behavior (counter vs. candidate vs.
> static) instead of trusting seeded guesses, and surfaces an engine-off banner
> when powertrain data isn't present.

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
- A **category** badge on every signal (counter / candidate / named / unmapped);
  **unmapped signals read `—`** and never compute a number.
- An **engine-off banner** when no powertrain data is present in the log.
- **Signal Editor** — edit any mapping in a table and watch the gauges change.

### Analyzer — reverse-engineering toolkit

- **Behavior classifier**: every ID is labeled **CANDIDATE** (genuinely dynamic),
  **COUNTER** (a sequence clock, not a sensor), or **STATIC** (config/enum), by
  analyzing each byte's uniqueness and monotonicity. This is what tells RPM apart
  from a rolling counter. See [`src/lib/classify.ts`](src/lib/classify.ts).
- **ID inventory**: count, frequency (Hz), a class badge, and an 8-cell **per-byte
  volatility** heatmap tinted by byte kind (counter = cyan, dynamic = amber).
  Sort/filter by class; **CANDIDATEs surface first**.
- **Byte timelines**: small-multiples line chart of every byte over time (colored
  by kind), plus a hex matrix that **glows on changed nibbles**.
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

## Log formats

Two formats are auto-detected from the first line:

**candump:**

```
(1780018222.266462) can0 3B9#6E3885C869148000
```

`(epoch.microseconds) interface  ID(hex)#data(hex, up to 8 bytes)`

**CSV** (e.g. JLR gear-knob capture tools):

```
Time Stamp,ID,Extended,Dir,Bus,LEN,D1,D2,D3,D4,D5,D6,D7,D8
2105217,0000002C,false,Rx,0,8,1E,00,2F,52,30,9B,00,80
```

CAN IDs are normalized from any form (`0000002C`, `0x02C`, `2C`, `0.00E+00` →
`02C` / `0E0`), and byte cells are normalized/zero-padded (`8` → `08`). The
spreadsheet quirk where Excel turns `000000E0` into `0.00E+00` is handled.

Files up to ~450k lines / ~25 MB are parsed in a **Web Worker** using columnar
typed arrays, so the UI never blocks; a progress bar shows parse status. Charts
downsample (min/max bucketing) so hundreds of thousands of points stay smooth.

## Signal mappings

Signal defs live in [`src/signals.ts`](src/signals.ts). Each entry:

```ts
{ id, name, byteOffset, length, byteOrder, scale, offset, unit, min, max, category, display }
```

`raw * scale + offset` = engineering value. `category` controls honesty:

| category | meaning | dashboard shows |
| --- | --- | --- |
| `unmapped` | semantics unknown | **`—` (never a number)** |
| `counter` | verified sequence counter — real, but not a sensor | the value |
| `candidate` | genuinely dynamic, meaning unconfirmed | the value |
| `named` | confirmed physical signal (you confirm these) | the value |

What ships by default — **no powertrain guesses**:

| ID(s) | Status | Notes |
| --- | --- | --- |
| ~~`295` RPM~~, ~~`24B` coolant~~, ~~`280` throttle~~, ~~`217` steering~~ | **removed — false guess (log was engine-off)** | `295` was a counter misread as RPM |
| `293`, `257` | **verified counters** | 0–14 sequence clocks; proof the decoder works |
| `400`, `407`, `405`, `280`, `217`, `20B`, `34A` | **unnamed CANDIDATEs** | genuinely dynamic; investigate in the Analyzer |
| RPM / speed / coolant / throttle / steering | **unmapped gauges** | kept on the dashboard reading `—` to show they're absent |

Edit the file directly, use the in-app **Signal Editor** (set any signal to
`unmapped` to make it read `—`), or build one in the Analyzer's inspector and
**Save as signal**.

## How to actually decode a signal

There's no DBC, so you decode by **correlation**, not guessing:

1. **Capture with a known action.** Log while doing one thing — blip the throttle,
   turn the wheel lock-to-lock, let coolant warm up. Note roughly when.
2. **Find what moved.** In the Analyzer, sort the ID inventory by class — start
   with **CANDIDATEs**, ignore COUNTERs (they tick regardless of what you do) and
   STATIC frames. The per-byte volatility heatmap shows which byte changed.
3. **Open its byte timelines.** Confirm the shape matches your action (a throttle
   blip looks like a spike; steering looks like a ramp back and forth). Counters
   look like a sawtooth and move even when the car is idle — that's the tell.
4. **Fit scale/offset in the inspector.** Pick the byte range and endianness,
   then adjust `scale`/`offset` until the engineering value matches reality
   (e.g. 0–100 % throttle). **Save as signal** → it appears on the Dashboard.
5. **Cross-check.** A real signal correlates with the action _every_ time and
   sits in a sane range. If it only "looks right" once, it's probably a counter
   or coincidence — leave it `unmapped`.

## JLR gear-knob decoding (Gen1 / Gen2)

The **JLR Gear** view decodes Jaguar/Land Rover rotary gear-knob messages from
uploaded logs. **Read-only** — it interprets captured bytes and never transmits,
sends, or writes to any bus. Decoders live in
[`src/lib/jlrDecoders.ts`](src/lib/jlrDecoders.ts) (pure, tested).

| ID | Gen | Decoded | Gear source |
| --- | --- | --- | --- |
| `02C` | Gen2 | gear, D4 mode, D5 counter, D6 checksum, D7 bitmask, D8 park flag | **D7** bitmask (authoritative) |
| `0E0` | Gen2 | status mode (D4), counter (D5), checksum (D8) — **candidate** | — |
| `312` | Gen1 | gear, D4 raw, D8 counter | **D4 high nibble** (`D4 >> 4`) |
| `3F3` | Gen1 | gear, D7 bitmask, D8 park flag, D3/D4 counters | **D7** bitmask |
| `2A0` `422` `299` | Gen1/X | labelled candidates only — raw bytes, not decoded | — |

Gear bitmask (D7 on `02C`/`3F3`): `00`=Park `01`=Reverse `02`=Neutral `04`=Drive
`08`=Sport. D4 alone can't tell Drive from Sport (both use `44`) — **D7 decides**.

The view shows the last detected gear, per-ID counts, unique gears, a
**gear-change timeline** (transitions only, not repeated frames), group filters
(Gen2 / Gen1 / other), and a decoded frame stream. Gear badges also appear in the
Analyzer's frame stream.

Run the decoder tests against the confirmed sample payloads:

```bash
npm run test:jlr     # 57 assertions over normalize + Gen1/Gen2 decoders
```

## Tech

React 18 · Vite · TypeScript · Zustand · Web Worker parsing · canvas charts ·
client-side only · zero tracking.
