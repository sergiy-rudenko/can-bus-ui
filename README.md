# LR4 CAN Bus Reader

A client-side React app for loading and visualizing `candump` CAN bus logs from
a 2015 Land Rover LR4 (3.0L supercharged petrol) through a dark
automotive-cockpit interface.

> **Disclaimer:** This vehicle uses proprietary JLR CAN messages, not standard
> OBD-II PIDs. All signal decodings in this app are **unofficial educated
> guesses** derived by reverse-engineering, not from any official database.
> Do not rely on them for diagnostics or safety decisions.

## Features
- **Dashboard** — a digital-cockpit replay: scrub/play the drive while animated
  gauges and readouts update from best-effort decoded signals.
- **Analyzer** — reverse-engineering tools: ID inventory with per-byte
  volatility, byte-value timelines, raw frame filtering, and a bit/byte
  inspector that lets you define new signals and push them to the dashboard.

## Getting started
```bash
npm install
npm run dev
```
Then open the local URL, drag in a `.log` file (or click **Load sample**).

## Log format
```
(1780018222.266462) can0 3B9#6E3885C869148000
```
`(epoch.microseconds) interface  ID(hex)#data(hex, up to 8 bytes)`

## Building / editing signals
Signal mappings live in `src/signals.ts`. Each entry defines an arbitration ID,
byte offset/length, endianness, scale, offset, and unit. Edit there or use the
Analyzer's inspector to add new ones interactively.

## Tech
React 18 · Vite · TypeScript · Web Worker parsing · client-side only.
