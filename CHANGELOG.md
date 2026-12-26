# Changelog — BORKK'S BANGER STUDIO (BBS)

## [1.0.0-rc1] — 2026-12-26 (Fáze 1–5 Complete Release Candidate)

### Přidáno (Milníky M7–M14)
- **Vitest Test Suite (M7):** 9 testovacích sad (23 unit testů) pokrývajících Launchpad SysEx protokol, Base64 URL Patch Karty, Frankensound mutátor, gamifikaci, `FeatureGate` + offline licenční klíče, `.sf2` binární parser, WAM2/VST3 plugin host, pure-TS ZIP/CRC32 a 100% paritu CZ/EN lokalizací.
- **Kompletní 60+ zvuková banka & `.sf2` parser (M8):** 63 vestavěných zvuků (56 melodických presetů + 7 kompletních 16-padových bicích sad), 20 procedurálních One-Shot FX, binární RIFF/`sfbk` SoundFont2 parser (`phdr`/`shdr` + líné `sdta/smpl` dekódování do `Tone.Sampler`) a průvodce kalibrací zvuku a latence (Tap Calibration s detekcí > 60 ms Bluetooth).
- **Tauri v2 Desktop Jádro & Stabilita (M9):** `TauriStorageAdapter` s detekcí `isTauriEnv()` a nativními Rust FS/export commandy, konfigurace okna 1440×900 (min 1200×760), vektorová i binární branding ikona (`bbs-icon.svg`, `.png`, `.ico`), `ModuleErrorBoundary` kolem všech 6 sekcí, tichý 30s Autosave s obnovou a oprava hit-testu černých kláves v režimu VÝUKA.
- **Fáze 5 VST3/CLAP Rust Bridge & WAM2 Engine (M10):** `src-tauri/src/vst_bridge/` (`scanner.rs` s PE x64/x86 validací a `moduleinfo.json`, `host.rs` s Tauri IPC příkazy) + 5 reálně hrajících WAM2 insert modulů (Metal Amp, Tape Saturator, Dimension Chorus, Bit-Shredder, Auto-Wah) v `SOUND HUB` i mixeru `STUDIO`.
- **BBS PRO vrstva (M11):** 8/16 stop ve Studiu + Launchpad Banka A/B, pure-TS ZIP Stems Export (`00_MasterMix.wav` + individuální stopy), PRO Banger Reels (3 témata, 720p/1080p, živé hrané noty), offline licenční klíče `BBS-PRO-XXXX-XXXX-XXXX`, simulátor Free/PRO a formát `.bbspack`.
- **Moderní „WOW“ Studio GUI & Code-Splitting (M12):** BBS Cyber-Studio Design System (glass panely, 3D stínovaná klaviatura s velocity glowem, 3D kovový `RotaryKnob` v2, živý VU + Limiter `-1 dB` LED metr), `React.lazy` + `manualChunks` (hlavní JS chunk snížen z 2,43 MB na 314 kB).
- **PWA & GitHub Actions CI/CD (M13):** `manifest.webmanifest`, offline Service Worker `sw.js`, OpenGraph/Twitter metadata, `public/_headers` pro Cloudflare Pages, `.github/workflows/ci.yml` a `.github/workflows/build-windows.yml` pro automatický Windows `.exe`/`.msi` build.

### Fáze 2–4 (Milníky M0–M6)
- **Frankensound (M1–M2):** 5 modulárních šasi (`MUG-61`, `POLY-84`, `IRON-FX`, `CHIP-8`, `STITCH`), 15 startovních patchů, mutátor `ZAP IT!`, Undo/Redo, 60 FPS Osciloskop + Spektrum, Launchpad SysEx `01h` fadery a virální PNG/URL Patch Karty.
- **Výuka & Akademie (M3–M4):** 45 startovních skladeb, `.mid` import (`@tonejs/midi`), 60 FPS Falling Notes Canvas (Wait Mode, 40–120 %, A–B smyčka, VexFlow osnova), 8 interaktivních misí, XP/6 hodností, Daily Spark, Skill Tree, Weekly Boss Challenge a Launchpad oslavy.
- **Studio & Sound Hub (M5–M6):** 8stopý Clip Launcher s 1:1 Launchpad RGB zrcadlením, Mini Piano Roll, Mikrofonní Sampler, PCM 16-bit `.wav` export, Banger Reels 9:16 a Sound Hub katalog.

### Fáze 1 (Kroky 1A–1B)
- Čisté jádro `src/core/` (Web MIDI + Virtual MIDI, Keystation 61 MK3 + Port 2, SMK-25 MINI, Launchpad Mini [MK3] SysEx, Tone.js `AudioEngine` s povinným `Tone.Limiter(-1)`), profil **Borkk** a 100% CZ/EN lokalizace.
