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

### 4. Další kroky (Fáze 2–5)

---

## Milník M0 — Audit stavu, záchytný commit a závislosti (DOKONČENO)
- [x] Audit `src/`, `package.json`, `SPEC.md`, `AGENTS.md` a `TASKS.md`
- [x] Záchytný commit Fáze 1B (`chore(m0): checkpoint Phase 1B`)
- [x] Instalace `@tonejs/midi` a `vexflow` + ověření `tsc --noEmit` a `npm run build`

## Milník M1 — Zvuková laboratoř FRANKENSOUND: DSP jádro (DOKONČENO)
- [x] `FrankenPatch` datový model + 5 šasi (`MUG-61`, `POLY-84`, `IRON-FX`, `CHIP-8`, `STITCH`) napojených na `AudioEngine` (přes `Tone.Limiter(-1)`)
- [x] 15 startovních Frankensound patchů (3 pro každé šasi)
- [x] Chytrý mutátor `mutatePatch(patch, chaosPercent)` (`ZAP IT!`) + Undo/Redo historie (25 kroků)
- [x] Persistence vlastních patchů (`My Sounds`) přes `StorageAdapter` a okamžitá dostupnost v `PLAY` i `STUDIO`
- [x] MIDI Learn pro hlavní knoby + Launchpad Mini [MK3] RGB fadery přes SysEx `01h`

## Milník M2 — FRANKENSOUND UI, osciloskop a virální Patch Karty (DOKONČENO)
- [x] 5 vizuálně odlišených šasi v `src/features/frankensound/` (`MUG-61`, `POLY-84`, `IRON-FX`, `CHIP-8`, `STITCH`)
- [x] 60 FPS Canvas Živý Osciloskop + Spektrální analyzér napojený na `AudioEngine`
- [x] Ovládací lišta, `ZAP IT!` s bleskovým efektem, Sound Lab Tips a vestavěná mini-klaviatura
- [x] Virální Patch Karty (`src/core/viral/patchCard.ts`): Base64 `?patch=...` URL + PNG sběratelská karta

## Milník M3 — Režim LEARN: 60 FPS padání not, VexFlow a 45 skladeb (DOKONČENO)
- [x] 45 originálních startovních skladeb v `src/assets/songs/` (5 kolekcí, 5 obtížností, L/R ruce, sekce)
- [x] Drag & Drop import vlastních `.mid` souborů přes `@tonejs/midi` + `StorageAdapter`
- [x] 60 FPS Falling Notes Canvas Engine (Wait Mode, 40–120 %, A–B Loop, 61/25/88 kalibrace, L/R režimy, detektor akordů)
- [x] Volitelná notová osnova přes `vexflow` + hodnocení přesnosti (Perfect/Great/Good/Miss, kombo, rozbor sekcí, rekordy)

## Milník M4 — MIDI & Sound Akademie, gamifikace a profil Borkk (DOKONČENO)
- [x] 8 interaktivních misí (5 hardwarových + 3 Frankensound) s živým vyhodnocením
- [x] Gamifikační jádro (`src/core/gamification/`): XP, 6 hodností, Daily Spark, Streak, Skill Tree (5 větví), Weekly Boss Challenge
- [x] Plnohodnotná obrazovka PROFIL (přepínání/tvorba profilů, CSS proměnné akcentu, statistiky, Skill Tree)
- [x] Hardwarové oslavy na Launchpad Mini [MK3] (`03h` RGB vlna + `07h` běžící text)

## Milník M5 — Režim STUDIO: 8stopý Clip Launcher, Mini Piano Roll a Mic Sampler (DOKONČENO)
- [x] Mikrofonní Sampler (`src/core/audio/MicSampler.ts`): záznam + import audio souboru, Canvas ořez, Normalizace, Revers, Pitch/FX + 3 akce (chromatický nástroj, Pad, STITCH)
- [x] 8stopý Clip Launcher (`src/core/audio/StudioEngine.ts`): 8 stop × 4 scény, Multi-MIDI, 1:1 RGB zrcadlení na Launchpad Mini [MK3], Metronom, Count-in, kvantizace
- [x] Mini Piano Roll editor pro MIDI klipy
- [x] Ukládání/načítání projektů + 2 demo projekty + export PCM 16-bit `.wav`

## Milník M6 — Virální Banger Reels (9:16), Sound Hub a finální QA audit (DOKONČENO)
- [x] Banger Reels (`src/core/viral/bangerReels.ts`): 9:16 vertikální video + živý audio mix přes `MediaRecorder` + `FeatureGate` vodoznak
- [x] Sekce KNIHOVNA / SOUND HUB: offline katalog balíčků, Drag & Drop `.sf2`/`.wav`/`.mp3`/`.ogg`, záložka Pluginy (WAM2 + VST3/CLAP PRO info)
- [x] Finální QA audit (100 % shoda klíčů `cs.json`/`en.json`, žádné placeholdery, aktualizace `README.md` a `TASKS.md`)

## Fáze 5 & Release v1.0.0-rc1 (Milníky M7–M14)

> **Poznámka k prostředí:** Na tomto vývojovém stroji není lokálně nainstalován `rustc` / `cargo`. Kontrola Rust kódu (`cargo check`) proběhne automaticky v GitHub Actions (`build-windows.yml` na `windows-latest`).

## Milník M7 — Audit stavu M0–M6, detekce prostředí & Test Suite (DOKONČENO)
- [x] Audit repozitáře a detekce prostředí (`rustc`/`cargo` zkontrolováno)
- [x] Instalace `vitest` a skripty `npm test` / `npm run test:watch`
- [x] Unit testy `src/core/__tests__/`: `launchpadSysEx`, `patchCard`, `frankensoundMutator`, `gamification`, `featureGate`, `localesParity`

## Milník M8 — Kompletní 60+ zvuková banka, reálný `.sf2` parser & kalibrace latence (DOKONČENO)
- [x] 63 vestavěných presetů & bicích sad (56 melodických napříč všemi kategoriemi + 7 sad po 16 padech)
- [x] 7 kompletních bicích sad po 16 padech (`src/assets/sounds/drumKits.ts`)
- [x] 20 procedurálních One-Shot FX & Samplů (`src/assets/sounds/oneShotFx.ts`, hratelných přímo v PLAY)
- [x] Plný RIFF/`sfbk` `.sf2` binární parser (`phdr`, `shdr`, lazy `sdta/smpl` -> `AudioBuffer` / `Tone.Sampler`) + unit test `soundFontParser.test.ts`
- [x] Průvodce kalibrací zvuku a latence (`LatencyCalibrationModal`, kompenzace ms v profilu, detekce > 60 ms Bluetooth)

## Milník M9 — Desktopové jádro Tauri v2 (nativní FS, ikony, ErrorBoundary, Autosave) (DOKONČENO)
- [x] `TauriStorageAdapter` s detekcí `isTauriEnv()`, bezpečným IPC bridge a nativními file dialogy (`saveBinaryFile`, `openFileDialog`)
- [x] Vylepšená konfigurace `src-tauri/` (okno 1440×900, min 1200×760, tmavé pozadí, `studio.borkk.banger`, capabilities, `Cargo.toml`, Rust FS commandy)
- [x] Vektorová ikona `public/bbs-icon.svg` + validní binární ikony `src-tauri/icons/32x32.png`, `128x128.png`, `icon.png`, `icon.ico`
- [x] `ModuleErrorBoundary` kolem všech 6 sekcí + tichý 30s Autosave s lištou obnovy

## Milník M10 — Fáze 5: Nativní Windows VST3/CLAP Bridge (Rust) & WAM2 Plugin Engine (DOKONČENO)
- [x] `src-tauri/src/vst_bridge/` (`scanner.rs` s PE x64/x86 validací a `moduleinfo.json`, `host.rs` s Tauri IPC příkazy)
- [x] `WebPluginHost.ts` — 5 reálně hrajících vkládatelných WAM2 efektů (přes `AudioEngine` před `Tone.Limiter(-1)`) + Tauri VST3/CLAP backend
- [x] Plugin Slot UI v `SOUND HUB` i v mixeru `STUDIO` + unit test `pluginHost.test.ts`

## Milník M11 — BBS PRO vrstva: 16 stop, Stems Export (.ZIP), PRO Banger Reels & Licence (DOKONČENO)
- [x] Přepínání 8 (Free) / 16 (PRO) stop ve Studiu + Launchpad Banka A/B
- [x] Pure-TS ZIP Store + CRC32 (`zipWriter.ts`) a `StemsExporter.ts` (každá stopa do `.wav` + `00_MasterMix.wav` v `.zip`) + unit test `zipWriter.test.ts`
- [x] PRO Banger Reels: 3 vizuální témata (Cyber Neon, Crimson Metal, Pixel Arcade), 720p/1080p, živé noty
- [x] Offline licenční klíče `BBS-PRO-XXXX-XXXX-XXXX`, simulátor Free/PRO + `.bbspack` import/export + unit test v `featureGate.test.ts`

## Milník M12 — Moderní „WOW“ Studio GUI, Code-Splitting & Vizuální QA (DOKONČENO)
- [x] Jednotný BBS Cyber-Studio Design System (`src/index.css`: ambientní neon gradient, `.bbs-panel` glass panely, 3D stínovaná klaviatura s velocity září, LED prstencové 3D `RotaryKnob` v2, živý Stereo VU + Limiter LED metr v hlavičce)
- [x] `React.lazy` + `Suspense` v `App.tsx` a `manualChunks` ve `vite.config.ts` (`vendor-vexflow`, `vendor-tone`, `vendor-react`, `vendor-icons`) pro bleskový start PWA
- [x] Ověření produkčního buildu s rozdělenými chunky a testy Vitest

## Milník M13 — PWA offline podpora, virální metadata & GitHub Actions CI/CD (DOKONČENO)
- [x] `public/manifest.webmanifest`, `public/sw.js` (pouze produkční web, nikdy Tauri), PWA install prompt v hlavičce, OpenGraph/Twitter metadata v `index.html`
- [x] `.github/workflows/ci.yml`, `.github/workflows/build-windows.yml` (Tauri `.exe`/`.msi`), `public/_headers` pro Cloudflare Pages

## Milník M14 — Finální Release Audit (`v1.0.0-rc1`), dokumentace & Hardware Checklist (DOKONČENO)
- [x] Audit i18n (100 % parita přes `localesParity.test.ts`), audit `console.log` a architektonických hranic, sjednocení verzí (`1.0.0` v Tauri pro bezchybný MSI build / `1.0.0-rc1` v `package.json`)
- [x] Finální `README.md`, `CHANGELOG.md`, `HARDWARE_TEST_CHECKLIST.md` a `TASKS.md`
- [x] Finální ověření `tsc` + `vitest` + `vite build` + release commit
