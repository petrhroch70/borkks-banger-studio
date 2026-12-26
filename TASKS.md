# `TASKS.md` — BORKK'S BANGER STUDIO (Fáze 1)

Živý checklist pro **Fázi 1 (Jádro, Hardware, 35+ Zvuků & Režim PLAY)** podle `SPEC.md` (v3.0).

---

## Krok 1A — Architektonické jádro a ověřitelná kostra

### 1. Projektová dokumentace a pravidla
- [x] Vytvořit `TASKS.md` s rozdělením na 1A (Jádro) a 1B (Obsah/UI)
- [x] Vytvořit `AGENTS.md` s architektonickými pravidly a povinnými kontrolami (`tsc --noEmit`, `npm run build`)

### 2. Inicializace projektu & Tauri v2 kostra
- [x] Inicializovat Vite + React 19 + TypeScript (`strict: true`) + Tailwind CSS + Zustand + Tone.js + i18next (CZ/EN)
- [x] Připravit konfigurační kostru `src-tauri/` pro Tauri v2 (`tauri.conf.json`, `Cargo.toml`, `build.rs`, `src/main.rs`, `src/lib.rs`, `capabilities/default.json`) bez blokování webového vývoje (`npm run dev`)

### 3. MIDI jádro (`src/core/midi/` — bez závislosti na Reactu)
- [x] Rozhraní `MidiAdapter` + typy pro zařízení, normalizované MIDI události a MIDI Learn
- [x] `WebMidiAdapter` (Web MIDI API s `sysex: true`, hot-plug detekce více zařízení, živý log pro MIDI Monitor)
- [x] `VirtualMidiAdapter` (přepínatelný režim bez hardwaru: PC klávesnice, simulace Pitch Bend, Mod Wheel, Sustain, Volume a 8×8 padů)
- [x] `MultiMidiRouter` (směrování Note On/Off, Velocity, Pitch Bend, CC, Transport + systém MIDI Learn)
- [x] Hardwarový profil `keystation61.ts` (M-Audio Keystation 61 MK3: C2–C7, Pitch Bend, Mod CC1, Volume CC7, Sustain CC64, detekce Port 2 Mackie Control transportu a šipek)
- [x] Hardwarový profil `smk25mini.ts` (M-VAVE SMK-25 MINI: 25 kláves, 360° enkodér, Pitch/Mod/Sustain)
- [x] Hardwarový profil `launchpadMiniMk3.ts` (Novation Launchpad Mini [MK3]: SysEx hlavička `F0 00 20 29 02 0D ... F7`, Programmer Mode `0x0E 0x01` / Live Mode `0x0E 0x00`, RGB LED přes `0x03` i Note On Ch1–Ch3, uvítací text `0x07` `BORKK'S BANGER STUDIO`)

### 4. Audio jádro (`src/core/audio/` — bez závislosti na Reactu)
- [x] `AudioEngine` nad Tone.js s povinným master limiterem `Tone.Limiter(-1)` a bezpečným odemčením AudioContextu po první interakci uživatele
- [x] `PresetRegistry` + prvních 6 funkčních startovních presetů (*Voxel Felt Piano*, *Haunted Music Box*, *Determination Square*, *Boss Battle Lead*, *Drop-D Nu-Metal Chug*, *Rock Organ*) + 1 základní bicí sada (*Classic Metal Kit*)
- [x] `SoundFontLoader` — rozhraní a základní RIFF/sfbk hlavičkový parser pro `.sf2`
- [x] 4-modulový `FxRack` (Filter, Fuzz/Metal Drive, Stereo Delay, Space Reverb) napojený na MIDI Learn
- [x] Základní `JamCompanion` (`Tone.Transport`, BPM, start/stop, 2 testovací žánrové smyčky)

### 5. Rozhraní jádra & Runtime fasáda
- [x] `src/core/plugins/PluginHostAdapter.ts` (čisté TS rozhraní pro WAM2 a Tauri VST3/CLAP bridge)
- [x] `src/core/storage/StorageAdapter.ts` (funkční IndexedDB pro web + rozhraní/kostra pro Tauri FS)
- [x] `src/core/licensing/FeatureGate.ts` (feature flagy dle sekce 3B `SPEC.md`, v dev režimu vše odemčeno)
- [x] `src/core/runtime/StudioRuntime.ts` (centrální fasáda oddělující jádro od UI)
- [x] Zustand store pro uživatelské profily s výchozím profilem **Borkk** (akcentní barva, oblíbené žánry, dynamický název v hlavičce)

### 6. Funkční kostra UI (ověření jádra)
- [x] Tmavá hlavička `BORKK'S BANGER STUDIO`, navigace (`PLAY`, `FRANKENSOUND`, `LEARN`, `STUDIO`, `SOUND HUB`, `PROFIL`), přepínač jazyka CZ/EN, přepínač Virtuální MIDI režim, status lišta MIDI zařízení, tlačítko pro zapnutí zvuku
- [x] Funkční obrazovka PLAY (výběr startovních zvuků a bicí sady, klikací/MIDI klaviatura, FX Rack s MIDI Learn, Jam Companion, živý MIDI Monitor)
- [x] Čisté placeholdery pro sekce Fází 2–5 + základní správa profilu `Borkk`
- [x] Deterministické ověření `npx tsc --noEmit` a `npm run build`

---

## Krok 1B — Obsah, 35+ zvuků, plný režim PLAY & lokalizace (DOKONČENO)

### 1. Rozšíření knihovny zvuků (37 presetů + 5 bicích sad)
- [x] Doplnit 32 melodických presetů v kategoriích: Piana & Herní atmosféra (7), Rock/Metal/Punk kytary & basy (9), Pixel/Boss/Moderní synthy (12), Orchestr & Akustika (4)
- [x] Doplnit 5 procedurálních bicích sad (Classic Metal, Nu-Metal/Industrial, Grunge/Hard Rock, Fast Punk, 8-Bit Chiptune)
- [x] Přidat 6 žánrových smyček pro Jam Companion (Classic Metal, Nu-Metal Groove, Grunge, Fast Punk 175 BPM, Pixel Boss Battle, Ambient Voxel)
- [x] Přidat jednorázové upozornění na latenci u Bluetooth sluchátek (uložené v `localStorage`)

### 2. Full HD „wow“ rozložení PLAY & hudební asistence
- [x] Kompaktní horní sekce: prohlížeč zvuků s vyhledáváním a žánrovými filtry + Jam Companion a sbalitelný Živý MIDI monitor
- [x] Velká klaviatura přes celou šířku (196 px) s přepínačem rozsahu (`61 kláves`, `3 oktávy`, `2 oktávy XL`), neonovou odezvou dle velocity a 16 rychlými RGB pady
- [x] Živý detektor akordů / Power Chordů (`src/core/audio/musicTheory.ts`) + přepínač stupnice (**Scale Assist**)
- [x] Spodní kompaktní 4-modulový FX Rack s plynulými otočnými knoby (`RotaryKnob`), MIDI Learn a živý mini spektrální vizualizér v hlavičce (`AnalyserNode`)

### 3. 100% lokalizace CZ/EN & dokumentace
- [x] Kompletní překlady `cs.json` a `en.json` bez míchání jazyků (včetně navigace `HRANÍ | FRANKENSOUND | VÝUKA | STUDIO | KNIHOVNA | PROFIL`, popisků všech 37 zvuků, 6 Jam smyček a FX parametrů)
- [x] Volitelný přepínač **„EN studiové pojmy“** v CZ režimu (výchozí vypnuto)
- [x] Vytvořit přehledné `README.md`

### 4. Další kroky (volitelně před Fází 2)
- [ ] Dokončit plné přehrávání samplů v `SoundFontLoader` (`.sf2` zóny, keymap, Drag & Drop import)
- [ ] Přidat `.github/workflows/` pro Cloudflare Pages (webová PWA) a Windows `.exe` / `.msi` build přes Tauri v2
