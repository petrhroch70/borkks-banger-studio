# BORKK'S BANGER STUDIO (BBS)

Moderní hybridní hudební studio (Web PWA + Tauri v2 Desktop) pro dospívající tvůrce, hráče a fanoušky rocku, metalu, nu-metalu, grunge, punku i herních soundtracků. Vychází ze specifikace [`SPEC.md`](./SPEC.md) (v3.0).

## Spuštění (Web / vývoj)

```powershell
npm install
npm run dev
```

Aplikace běží okamžitě na `http://localhost:1420` i 100 % offline, bez lokálního Rustu a bez fyzického MIDI hardwaru (díky vestavěnému **Virtuálnímu MIDI režimu**).

### Deterministické kontroly

```powershell
npx tsc --noEmit
npm run build
```

## Implementované režimy (Fáze 1 – 4 kompletní)

1. **HRANÍ / PLAY (`src/features/play/`)**
   - **37 základních zvuků** (32 melodických presetů + 5 procedurálních bicích sad) + okamžitě hratelné vlastní *Frankensound* patche (`Moje zvuky`) a rozšiřující balíčky ze Sound Hubu.
   - Dominantní klaviatura přes celou šířku (`61 kláves C2–C7` / `3 oktávy` / `2 oktávy XL`), **Scale Assist**, živý detektor akordů a Power Chordů, 16 rychlých RGB padů, 6 žánrových smyček (*Doprovodná kapela*), sbalitelný MIDI monitor a 4-modulový **FX Rack** s otočnými knoby a **MIDI Learn**.
2. **FRANKENSOUND (`src/core/frankensound/`, `src/features/frankensound/`)**
   - Modulární DSP laboratoř s **5 odlišnými šasi**: `MUG-61` (Retro Analog), `POLY-84` (80s Chorus + Arp), `IRON-FX` (2-op FM, Fuzz, Bitcrusher, Ring Mod), `CHIP-8` (8bit PWM + tracker arpeggio) a `STITCH` (hybridní šití dvou vrstev vč. vzorku z mikrofonu + LFO).
   - 15 startovních patchů, mutátor **ZAP IT!** (10–100 % chaos), Undo/Redo (25 kroků), 60 FPS **Osciloskop + Spektrum**, Sound Lab Tips, podpora Launchpad SysEx `01h` faderů a **Virální Patch Karty** (`?patch=...` Base64 URL + PNG sběratelská karta).
3. **VÝUKA / LEARN (`src/assets/songs/`, `src/features/learn/`)**
   - **45 originálních skladeb** v 5 tematických kolekcích (Pixel & Boss, Voxel & Haunted, Classic Metal & Hard Rock, Nu-Metal & Grunge, New Punk & Hype) + Drag & Drop import vlastních `.mid` souborů přes `@tonejs/midi`.
   - 60 FPS Falling Notes Canvas engine (Wait Mode, rychlost 40–120 %, A–B smyčka, L/R ruce, kalibrace 25/61/88 kláves), synchronizovaná notová osnova přes **VexFlow**, Melodics hodnocení přesnosti a osobní rekordy.
   - **MIDI & Sound Akademie:** 8 interaktivních misí (5 hardwarových + 3 Frankensound).
4. **STUDIO (`src/core/audio/StudioEngine.ts`, `MicSampler.ts`, `src/features/studio/`)**
   - **8stopý Clip Launcher × 4 scény** se 2 okamžitě hratelnými demo projekty, Multi-MIDI směrováním, 1:1 RGB zrcadlením na Launchpad Mini [MK3], Metronomem, 4dobým Count-in, kvantizací a **Mini Piano Roll** editorem.
   - **Mikrofonní & Audio Sampler** s Canvas ořezem, normalizací, reversem, převodem na 61-klávesový chromatický nástroj i odesláním do *Frankensound STITCH*.
   - Ukládání projektů (`StorageAdapter`) a offline export do **PCM 16-bit `.wav`**.
5. **KNIHOVNA / SOUND HUB (`src/features/soundhub/`) & Banger Reels (`src/core/viral/bangerReels.ts`)**
   - Offline instalovatelné CC0/MIT rozšiřující balíčky, Drag & Drop `.sf2` SoundFontů a `.wav`/`.mp3`/`.ogg` samplů, WAM2 plugin sloty a přehled pro Fázi 5 VST3/CLAP hosta.
   - **Banger Reels (9:16):** 1-klik export vertikálního `.webm` videa s živým osciloskopem, spektrem, Launchpad mřížkou a master zvukem.
6. **PROFIL & GAMIFIKACE (`src/core/gamification/`, `src/features/profile/`)**
   - Dynamické profily (výchozí **Borkk**), 4 akcenty přes CSS proměnné, XP systém se 6 hodnostmi, Daily Spark, Streak, 5větvový Skill Tree, Weekly Boss Challenge a hardwarové oslavy na Launchpadu Mini [MK3] (`03h` + `07h`).

## Architektura & Hardware

- **Čisté jádro bez Reactu (`src/core/`):** `midi`, `audio`, `frankensound`, `learn`, `gamification`, `viral`, `plugins`, `storage`, `licensing`, `runtime`.
- **Ochrana sluchu:** veškerý audio výstup prochází přes `Tone.Limiter(-1)` v `AudioEngine`.
- **Podporované MIDI kontrolery:** M-Audio Keystation 61 MK3 (včetně Port 2 Mackie Control), M-VAVE SMK-25 MINI, Novation Launchpad Mini [MK3] (SysEx `00h`/`01h`/`03h`/`07h`/`0Eh`) + jakýkoliv Class-Compliant USB MIDI kontroler.
- **Lokalizace:** 100 % CZ / EN (`src/locales/cs.json`, `src/locales/en.json`) včetně přepínače *EN studiové pojmy* v českém režimu.
