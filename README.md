# BrowserHangout

A lightweight 2D top-down online garden hangout built with React, Vite, Tailwind CSS, Canvas 2D and Trystero WebRTC.

## Run locally

```bash
npm install
npm run dev
```

Production build:

```bash
npm run build
npm run preview
```

## Deploy to Vercel

Import `rakhan17/browserhangout` into Vercel. The project uses Vite's defaults:

- Framework preset: Vite
- Build command: `npm run build`
- Output directory: `dist`
- Install command: `npm install`

The included `vercel.json` rewrites client-side routes to the app entry point.

## Multiplayer

The client joins the shared room `browserhangout-global-v1` using Trystero's default public Nostr signaling relays. Position packets are sent at up to 20 Hz, with a slower presence heartbeat, remote interpolation, peer RTT probes, and global chat. No app-owned backend or database is used.

WebRTC data travels peer-to-peer after signaling. Public relays only help peers discover and negotiate connections. Some restrictive NATs, firewalls, or networks can still prevent a direct WebRTC connection; Trystero's public STUN setup does not guarantee TURN fallback. A TURN service would be an optional external dependency for those cases.

This is a mesh room: each browser maintains peer connections to other discovered participants. It is intended for small casual hangouts, not hundreds of simultaneous users in one room.

## Controls

- `W A S D` or arrow keys: move
- `/`: focus chat
- `Enter`: send chat
- `Escape`: clear and leave chat input
