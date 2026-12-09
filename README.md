# 💧 Furina Chess — Opéra Épiclesse

A serverless, peer-to-peer WebRTC and offline multiplayer chess web application inspired by **Lady Furina** (Fontaine Hydro Archon from *Genshin Impact*). Built with vanilla HTML5, CSS3, native ES Modules, self-hosted SVG piece assets, and CDN libraries — designed to run with **zero backend** and **zero build step** on **GitHub Pages**.

![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)
![WebRTC: PeerJS](https://img.shields.io/badge/WebRTC-PeerJS-cyan.svg)
![Rules: chess.js](https://img.shields.io/badge/Chess-chess.js-gold.svg)
![UI: chessboard.js](https://img.shields.io/badge/Board-chessboard.js-00d2ff.svg)
![PWA: Offline Ready](https://img.shields.io/badge/PWA-Offline%20Ready-emerald.svg)
![Theme: Furina / Fontaine](https://img.shields.io/badge/Theme-Furina%20Fontaine-1e3a8a.svg)

---

## ✨ Features

### 🌐 1. Online Multiplayer (WebRTC P2P)
- **100% Serverless**: Direct browser-to-browser data channels via **PeerJS** (`serialization: 'json'`) with heartbeat keepalives, ICE state diagnostics, and automatic retry.
- **Link-Sharing & Local QR Code**: Host generates an instant invite link (`?join=<peer_id>`) and an on-screen QR code rendered 100% client-side with `qrcode-generator` (no external QR API calls).
- **Auto Join & Flip**: Challengers opening the invite link connect automatically and play as **Black** with the board oriented for them.
- **Optional TURN Relay Support**: Supports pasting a free **Metered.ca TURN API key** in Settings (saved in `localStorage`) to fetch ephemeral TURN credentials for strict mobile or corporate NATs.

### 👥 2. Offline Two-Player Modes
- **Pass & Play (Shared Screen)**: Play offline on a single device with an **Auto-flip board each turn** toggle and automatic in-progress session recovery (`sessionStorage`).
- **Dual Window (`BroadcastChannel`)**: Play across two browser windows on the same device without internet using a shared Room Channel Code and a 1-click **`+ Window`** launcher.
- **Web Bluetooth (Experimental)**: Scans and connects to BLE peripherals and checks for Nordic UART GATT support.

### ♟️ 3. Chess Controls, Clocks & Replay
- **Drag-and-Drop + Click-to-Move**: Smooth physical piece movement with mobile-friendly `touch-action: none` and tap-to-select / tap-to-move support.
- **Chess Clocks & Increments**: Untimed, `1 min`, `3+2 Blitz`, `5 min`, `10 min`, and `15+10` presets with low-time (`<= 30s`) and critical-time (`<= 10s`) visual alerts and automatic timeout detection.
- **Interactive Move History & Export**: Click any move in the Moves tab to inspect that historical board position (with a **`Live`** button to jump back), plus 1-click **FEN** and **PGN** export.
- **Takeback, Draw, Resign & Rematch**: Non-blocking modal prompts keep WebRTC heartbeats alive during draw, takeback (1-ply or 2-ply), and rematch negotiations.

### 🎵 4. Customization, Audio & PWA
- **Board & UI Themes**: *Fontaine Slate*, *Classic Green*, *Obsidian Charcoal*, and *Royal Azure*, plus animation speed, legal move dots, and coordinate toggles — all persisted in `localStorage`.
- **Web Audio Synthesizer**: *Opera*, *8-Bit*, and *Minimal* move sound styles plus a procedural 3/4 **Fontaine Waltz** background synth with independent volume sliders.
- **Installable PWA**: Includes [manifest.json](manifest.json) and a Service Worker ([sw.js](sw.js)) caching local assets and self-hosted SVG chess pieces (`assets/pieces/`) for offline play.

---

## 📁 Project Structure

```text
Chess/
├── index.html          # App shell, modals, Open Graph & PWA tags
├── style.css           # Minimalist Chess.com-inspired styling & Furina accents
├── manifest.json       # PWA web app manifest
├── sw.js               # Service Worker for offline caching
├── assets/
│   └── pieces/         # 12 self-hosted Staunton SVG pieces (wK–bP)
└── js/
    ├── config.js       # Constants, STUN servers, quotes, themes & helpers
    ├── state.js        # Shared state, DOM cache & localStorage/sessionStorage persistence
    ├── audio.js        # Web Audio API sound effects & Fontaine Waltz synth
    ├── clock.js        # Digital chess clocks & timeout handling
    ├── ui.js           # Toasts, modals, move list, captured pieces & local QR
    ├── webrtc.js       # PeerJS WebRTC signaling, TURN fetch & heartbeat
    └── main.js         # Chess engine, click-to-move, modes & event bindings
```

---

## 🛠️ Tech Stack

1. **[PeerJS](https://peerjs.com/) (`v1.5.4`)** — WebRTC peer-to-peer data channels
2. **[chess.js](https://github.com/jhlywa/chess.js) (`v0.10.3`)** — Move validation, FEN/PGN & game state
3. **[chessboard.js](https://chessboardjs.com/) (`v1.0.0`)** — Chessboard UI with self-hosted SVG pieces
4. **[jQuery](https://jquery.com/) (`v3.7.1`)** — Required dependency for chessboard.js
5. **[Tailwind CSS](https://tailwindcss.com/)** — Utility styling
6. **[qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (`v1.4.4`)** — Offline client-side QR rendering
7. **[FontAwesome 6](https://fontawesome.com/)** & **[Google Fonts](https://fonts.google.com/)** (*Cinzel*, *Plus Jakarta Sans*, *JetBrains Mono*)

---

## 🚀 Run Locally

Because the app uses native ES Modules (`<script type="module">`) and a Service Worker, serve it over HTTP rather than opening `index.html` via `file://`:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000` in your browser.

---

## 🌐 Deploy to GitHub Pages

1. Push this repository to GitHub: `https://github.com/Keerthik-T/Chess`
2. Go to **Settings** > **Pages**.
3. Under **Build and deployment** > **Source**, choose **Deploy from a branch**.
4. Select **Branch**: `main`, folder: `/(root)` and click **Save**.
5. Live site: [`https://keerthik-t.github.io/Chess/`](https://keerthik-t.github.io/Chess/)
