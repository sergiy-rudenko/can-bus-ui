# CLAUDE.md — LR4 CAN Bus Reader

Project context for Claude Code. Read this before working.

## What this is
A client-side React + Vite + TypeScript app that loads `candump` logs from a
2015 Land Rover LR4 (3.0L supercharged petrol) and visualizes them through a
dark automotive-cockpit UI. No backend.

## Hard rules
- **All processing is client-side.** No server, no uploads to anywhere.
- **Parse in a Web Worker.** Files reach ~450k lines / 25 MB. The main thread
  must never block; show a progress bar.
- **Decoded signals are GUESSES.** There is no official JLR DBC. Every signal
  mapping lives in an editable config table (`src/signals.ts`) and is labeled
  "guessed". Never present a guessed value as authoritative. If a signal can't
  be confidently mapped, mark it "unmapped" — don't fabricate a value.

## Log format
`(1780018222.266462) can0 3B9#6E3885C869148000`
= (epoch.micros) iface ID(hex)#datahex(≤8 bytes)

## Architecture
- Two toggleable views: **Dashboard** (cockpit replay) and **Analyzer**
  (reverse-engineering: ID inventory, per-byte volatility, byte timelines,
  bit/byte inspector that can "Save as signal").
- Keep dependencies light. Charts must downsample for display.
- Theme via CSS variables. Cockpit aesthetic: near-black bg, single bold
  instrument-glow accent, monospace for hex, characterful display font for
  headings. No Inter/Roboto, no purple gradients.

## Commands
- `npm run dev` — must work out of the box
- `npm run build` — static output, deployable anywhere

## Style
- Work autonomously; commit to the aesthetic, don't ask about styling.
- Commit in logical chunks with clear messages.
