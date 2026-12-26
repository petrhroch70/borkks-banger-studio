# BORKK'S BANGER STUDIO (BBS)

Moderní hybridní hudební studio pro dospívající tvůrce, hráče a fanoušky rocku, metalu, nu-metalu, grunge, punku i herních soundtracků. Vychází ze specifikace [`SPEC.md`](./SPEC.md) (v3.0).

## Spuštění (Web / vývoj)

```powershell
npm install
npm run dev
```

Aplikace běží okamžitě v prohlížeči na `http://localhost:1420` i bez fyzického MIDI hardwaru (díky vestavěnému **Virtuálnímu MIDI režimu**) a bez lokálně nainstalovaného Rustu.

### Deterministické kontroly

```powershell
npx tsc --noEmit
npm run build
```

## Co je hotové (Fáze 1A + 1B)

- **Čisté jádro bez Reactu (`src/core/`):**
  - `src/core/midi/` — `MidiAdapter`, `WebMidiAdapter` (`sysex: true`, hot-plug), `VirtualMidiAdapter` (PC klávesnice, pady, Pitch/Mod/Sustain), `MultiMidiRouter` (MIDI Learn + živý monitor), hardwarové profily pro **M-Audio Keystation 61 MK3** (+ Port 2 Mackie Control), **M-VAVE SMK-25 MINI** a **Novation Launchpad Mini [MK3]** (SysEx `0Eh`, `03h`, `07h`).
  - `src/core/audio/` — `AudioEngine` (Tone.js s povinným `Tone.Limiter(-1)` a živým `AnalyserNode`), `PresetRegistry` (**37 hratelných zvuků**: 32 melodických presetů + 5 procedurálních bicích sad), `FxRack` (4 moduly s MIDI Learn), `JamCompanion` (6 žánrových smyček), `SoundFontLoader` (`.sf2` kostra) a `musicTheory.ts` (detektor akordů/Power Chordů a stupnice).
  - `src/core/plugins/`, `src/core/storage/`, `src/core/licensing/`, `src/core/runtime/` — čistá rozhraní `PluginHostAdapter`, `StorageAdapter` (IndexedDB / Tauri FS), `FeatureGate` (v dev režimu vše odemčeno) a centrální fasáda `StudioRuntime`.
- **UI & Lokalizace (`src/`):**
  - Plně funkční **režim PLAY** v kompaktním Full HD rozložení (prohlížeč zvuků s vyhledáváním a žánrovými filtry, velká klaviatura s rozsahy `61 / 3 oktávy / 2 oktávy XL`, Scale Assist, detektor akordů, 16 rychlých RGB padů, otočné FX knoby, Jam Companion, sbalitelný MIDI monitor a mini spektrální vizualizér v hlavičce).
  - **100% CZ / EN lokalizace** (`i18next`) včetně volitelného přepínače *EN studiové pojmy* v českém režimu.
  - Dynamický systém profilů s výchozím profilem **Borkk** a kostra `src-tauri/` pro budoucí Windows `.exe` / `.msi` build.

## Další fáze (`SPEC.md`)

- **Fáze 2:** Zvuková laboratoř *FRANKENSOUND* (5 šasi, osciloskop, ZAP IT!, sdílitelné Patch Karty)
- **Fáze 3:** Režim *VÝUKA / LEARN* (60 FPS padající noty, 45 skladeb, MIDI akademie, gamifikace)
- **Fáze 4:** Režim *STUDIO* (8stopý Clip Launcher, mikrofonní sampler, Banger Reels 9:16, Sound Hub, WAM2)
- **Fáze 5:** Desktop PRO rozšíření — nativní Windows VST3 / CLAP host v Rustu
