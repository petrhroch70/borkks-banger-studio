# BORKK'S BANGER STUDIO (BBS) — v1.0.0-rc1

Moderní hybridní hudební studio (**Web PWA + Tauri v2 Windows Desktop**) pro mladé tvůrce, hráče a fanoušky rocku, metalu, nu-metalu, grunge, punku i herních soundtracků. Postaveno na specifikaci [`SPEC.md`](./SPEC.md) (v3.0).

> **English summary:** BORKK'S BANGER STUDIO is a zero-friction hybrid Web PWA & Windows Tauri v2 music studio featuring 63+ built-in sounds (7×16-pad drum kits + 20 procedural One-Shot FX), a 5-chassis modular synth lab (**Frankensound**), a 60 FPS Falling Notes & VexFlow **Learn** mode with 45 songs + `.mid` import, an 8/16-track **Studio** Clip Launcher with Mic Sampler & ZIP Stems export, **9:16 Banger Reels** video capture, **WAM2 & Rust VST3/CLAP** plugin bridge, and full multi-device MIDI + Novation Launchpad Mini [MK3] SysEx integration.

---

## Rychlé spuštění (Web / vývoj)

```powershell
npm install
npm run dev
```

Aplikace běží okamžitě na `http://localhost:1420` **100 % offline**, bez lokálního Rustu a bez fyzického MIDI hardwaru (díky automatickému **Virtuálnímu MIDI režimu**).

### Kontroly kvality & testy

```powershell
npx tsc --noEmit   # Přísná TypeScript kontrola
npm test           # Vitest unit testy (9 sad / 23 testů vč. 100% CZ/EN parity)
npm run build      # Produkční Web PWA build s code-splittingem
```

---

## Přehled 6 hlavních režimů

1. **HRANÍ / PLAY:** **63 vestavěných zvuků** (56 melodických presetů + **7 kompletních 16-padových bicích sad**), **20 procedurálních One-Shot FX**, 3D stínovaná klaviatura přes celou šířku (`61 / 3 oktávy / 2 oktávy XL`), Scale Assist, detektor akordů/Power Chordů, 6 žánrových smyček (*Doprovodná kapela*), 4-modulový FX Rack s 3D otočnými knoby a MIDI Learn.
2. **FRANKENSOUND:** Modulární DSP laboratoř s **5 odlišnými šasi** (`MUG-61`, `POLY-84`, `IRON-FX`, `CHIP-8`, `STITCH`), 15 startovních patchů, mutátor **ZAP IT!**, Undo/Redo (25 kroků), 60 FPS **Osciloskop + Spektrum**, Sound Lab Tips, Launchpad SysEx `01h` fadery a **Virální Patch Karty** (`?patch=...` + PNG karta).
3. **VÝUKA / LEARN:** **45 originálních skladeb** v 5 kolekcích + Drag & Drop `.mid` import (`@tonejs/midi`), 60 FPS Falling Notes Canvas (Wait Mode, 40–120 %, A–B Loop, 25/61/88 kláves, L/R ruce), **VexFlow** notová osnova, Melodics hodnocení a **MIDI & Sound Akademie** (8 interaktivních misí).
4. **STUDIO:** **8stopý (Free) / 16stopý (PRO)** Clip Launcher × 4 scény (1:1 RGB zrcadlení na Launchpad Mini [MK3] vč. Banky A/B), 2 demo projekty, Multi-MIDI, Mini Piano Roll, **Mikrofonní Sampler**, export **PCM 16-bit `.wav`** i **Stems `.zip`** (pure-TS ZIP + CRC32) a Insert Plugin slot na každé stopě.
5. **KNIHOVNA / SOUND HUB:** Offline CC0/MIT balíčky, Drag & Drop **`.sf2` SoundFont2** (plný RIFF/`sfbk` binární parser s líným `sdta/smpl` dekódováním do `Tone.Sampler`), audio samply, **`.bbspack`** import/export, 5 reálně hrajících **WAM2** insert pluginů a **Fáze 5 Rust VST3/CLAP bridge** (`src-tauri/src/vst_bridge/`).
6. **PROFIL & BANGER REELS:** Dynamické profily (výchozí **Borkk**), 4 akcenty, XP & 6 hodností, Daily Spark, Streak, 5větvový Skill Tree, Weekly Boss Challenge, offline licenční klíče + simulátor Free/PRO, kalibrace latence a **1-klik Banger Reels (9:16 `.webm` video se 3 tématy a 720p/1080p)**.

---

## Podporovaný MIDI hardware (viz [`HARDWARE_TEST_CHECKLIST.md`](./HARDWARE_TEST_CHECKLIST.md))

- **M-Audio Keystation 61 MK3** (61 kláves C2–C7, Pitch/Mod/Volume/Sustain + Port 2 Mackie Control transport & šipky)
- **M-VAVE SMK-25 MINI** (25 kláves, 360° enkodér, Multi-MIDI druhá stopa)
- **Novation Launchpad Mini [MK3]** (SysEx `0Eh` Programmer/Live Mode, `03h` RGB LED, `07h` Text Scrolling, `01h` DAW Fadery, 1:1 Studio zrcadlení Banka A/B, oslavy)
- **Jakýkoliv Class-Compliant USB MIDI kontroler** + **Virtuální MIDI režim** (PC klávesnice + myš)

---

## Nasazení & Windows `.exe` / `.msi` build

- **Cloudflare Pages (Web PWA):** Nastav build příkaz `npm run build` a výstupní adresář `dist`. Soubory `public/_headers`, `public/manifest.webmanifest` a `public/sw.js` jsou připravené pro HTTPS Web MIDI, mikrofon a offline běh.
- **Windows Desktop (`.exe` / `.msi`) přes GitHub Actions:** Spusť workflow **Build Windows Desktop Installer (Tauri v2)** ručně v záložce *Actions* (`workflow_dispatch`) nebo vytvořením git tagu `v1.0.0-rc1` — runner `windows-latest` ověří testy, provede `cargo check` a vygeneruje podepsatelný NSIS `.exe` i `.msi` instalátor jako Artifact.
