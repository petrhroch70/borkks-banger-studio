# BORKK'S BANGER STUDIO (BBS)

[![CI](https://github.com/petrhroch70/borkks-banger-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/petrhroch70/borkks-banger-studio/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/petrhroch70/borkks-banger-studio?label=Windows%20.EXE)](https://github.com/petrhroch70/borkks-banger-studio/releases/latest)
[![Live Web](https://img.shields.io/badge/Web%20App-bbs.berthroch.cz-22d3ee?logo=cloudflare)](https://bbs.berthroch.cz)
[![License: MIT](https://img.shields.io/badge/License-MIT-emerald.svg)](./LICENSE)

**Moderní hudební studio, zvuková laboratoř a „Hudební Duolingo“ pro klávesy — zdarma na webu i jako nativní Windows `.exe` aplikace.**

- 🌐 **Spustit ihned v prohlížeči:** [https://bbs.berthroch.cz](https://bbs.berthroch.cz) *(100 % offline-ready PWA, bez instalace)*
- 💻 **Stáhnout Windows aplikaci (`.EXE` / `.MSI`):** [GitHub Releases (Latest)](https://github.com/petrhroch70/borkks-banger-studio/releases/latest) *(včetně všech 186+ HD samplů offline a podpory skenování Windows VST3/CLAP)*

---

## Hlavní funkce (6 režimů + `⚙ Nastavení`)

| Režim | Co umí |
|---|---|
| **🎹 HRANÍ (PLAY)** | **186+ realistických zvuků** (22× Yamaha C5 Salamander Concert Grand, 38× MusyngKite HD, 118 lokálních multi-samplů, 5 reálných bicích sad, 20 FX), čistý **True-Bypass** master s povinným limiterem `-1 dB`, velká klaviatura (`61` / `3 oktávy` / `2 oktávy XL`), 1-Prst akordy, nápověda stupnic, Doprovodná kapela a Živý FX Rack s MIDI Learn. |
| **🧪 FRANKENSOUND** | Modulární syntezátorová laboratoř s **5 šasi** (`MUG-61`, `POLY-84`, `IRON-FX`, `CHIP-8`, `STITCH`), živým 60 FPS osciloskopem, mutátorem **OŽIVIT! (ZAP IT)**, sdílitelnými **PNG Patch Kartami (`?patch=...`)** a exportem/importem (`.bbsfranken`, `.wav`, `.mp3`, `.mid`, audio do STITCH). |
| **🎓 VÝUKA (Hudební Duolingo)** | **5 kapitol / 20 slavných melodií** ručně zapsaných s prstokladem `1–5` (*Óda na radost*, *Rolničky*, *Tetris*, *Bella Ciao*, *Ve sluji krále hor*, *Gymnopédie*, *4 popové akordy*, *Pachelbelův Kánon*, *House of the Rising Sun*, *Pro Elišku*, *Měsíční sonáta*, *Labutí jezero*, *Carol of the Bells*, *Turecký pochod*, *Toccata v d moll*…). Jednoduché **3 kroky**: `1. Poslechni` → `2. Nauč se (Čekací režim s nápovědou prstů)` → `3. Výzva na 3 ★`. Plus Drag & Drop import vlastních `.mid` skladeb a **MIDI & Sound Akademie** (8 misí). |
| **🎛️ STUDIO** | **8/16stopý Clip Launcher** (zrcadlený 1:1 na Launchpad Mini MK3), výběr ze všech 186+ zvuků v kategoriích, **Mini Piano Roll**, **Mikrofonní Sampler**, **Import** (`.mid`, `.bbsproj`, `.wav/.mp3/.ogg/.flac/.m4a`, `.sf2`) a **Export** (`.wav`, `.mp3`, `.mid`, `.bbsproj`, `Stems .zip`) + **Banger Reels 9:16** (`.webm` video). |
| **📦 KNIHOVNA (SOUND HUB)** | Rozšiřující CC0 balíčky, Drag & Drop import `.sf2` SoundFontů a vlastních samplů, `.bbspack` sdílení, webové WAM2 Insert pluginy a katalog 15 nejlepších bezplatných VST3/CLAP pluginů. |
| **🏆 PROFIL & `⚙ NASTAVENÍ`** | Uživatelské profily, 4 neonové motivy, XP a 6 hodností, Streak, Denní jiskra, Strom dovedností a centrální 5záložkové okno **`⚙ Nastavení` (`Ctrl+,`)**: výběr audio výstupu (`setSinkId`) a mikrofonu, ladění A4 (`440/432/442 Hz`), MIDI porty, Velocity Curve, globální transpozice, PANIC a záloha dat (`.json`). |

---

## Podporovaný MIDI hardware (Plug & Play — funguje i 100 % bez hardwaru!)

- **Bez hardwaru:** vestavěný **Virtuální MIDI režim** (PC klávesnice `Z–M`, `Q–P`, `Mezerník` = Sustain, `[` / `]` = oktáva + klikání myší).
- **M-Audio Keystation 61 MK3:** 61 kláves, Pitch Bend, Mod Wheel, Volume Fader, Sustain + Port 2 Mackie Control transport.
- **M-VAVE SMK-25 MINI:** 25 kláves + 360° nekonečný enkodér.
- **Novation Launchpad Mini [MK3]:** Programmer Mode SysEx, RGB bicí pady 1:1, 1:1 Clip Launcher ve Studiu, svislé RGB fadery ve Frankensoundu a oslavné animace.

---

## Lokální vývoj a nasazení

### Požadavky
- Node.js 22+ (pro web a `cf` CLI)
- Rust stable (volitelné — pouze pro lokální desktopový build Tauri v2)

### Příkazy
```bash
npm ci                 # instalace závislostí
npm run dev            # lokální vývojový server (http://localhost:1420)
npx tsc --noEmit       # přísná typová kontrola TypeScriptu
npm test               # Vitest test suite (13 test suites, vč. i18n parity & HD sample parseru)
npm run build          # produkční webový build do dist/
npm run deploy:cf      # build + nasazení na Cloudflare (https://bbs.berthroch.cz)
```

---

## Architektura

Aplikace důsledně odděluje čisté audio/MIDI jádro od React UI (viz [`AGENTS.md`](./AGENTS.md)):
- `src/core/` — čistý TypeScript bez Reactu (`AudioEngine`, `HdSampleEngine`, `FxRack`, `MultiMidiRouter`, `FrankenSynthEngine`, `StudioEngine`, `MicSampler`, `StorageAdapter`, `FeatureGate`, `StudioRuntime`).
- `src/features/` & `src/components/` — React 19 + Tailwind CSS v4 + Zustand + i18next (100 % CZ / EN).
- `src-tauri/` — Tauri v2 desktop wrapper pro Windows s nativním FS, externím otevíráním odkazů a Rust VST3/CLAP skenerem.

---

## Licence

Tento projekt je šířen pod licencí **MIT** — viz [`LICENSE`](./LICENSE).
