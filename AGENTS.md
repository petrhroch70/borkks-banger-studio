# `AGENTS.md` — Pravidla repozitáře BORKK'S BANGER STUDIO

Tento soubor definuje závazná technická a procesní pravidla pro vývoj v repozitáři **BORKK'S BANGER STUDIO (BBS)**. Vychází ze specifikace `SPEC.md` (v3.0).

---

## 1. Architektura a striktní oddělení vrstev

1. **Čisté jádro v `src/core/` bez Reactu:**
   - Moduly v `src/core/` (`midi`, `audio`, `plugins`, `storage`, `licensing`, `runtime`, budoucí `frankensound`, `viral`, `gamification`) **nesmí** importovat `react`, `react-dom` ani žádné UI komponenty.
   - Veškerá doménová logika musí stát za explicitními TypeScript rozhraními (`MidiAdapter`, `StorageAdapter`, `PluginHostAdapter`, `FeatureGate`).
2. **Zákaz přímého volání Web MIDI a Tone.js v UI:**
   - React komponenty (`src/components/`, `src/features/`, `src/App.tsx`) **nesmí nikdy** přímo importovat `tone` ani volat `navigator.requestMIDIAccess()`.
   - Veškerá komunikace z UI do audio/MIDI vrstvy probíhá výhradně přes Zustand store (`src/store/`) a centrální fasádu `src/core/runtime/StudioRuntime.ts`.
3. **Bezpečnost zvuku a inicializace:**
   - Master výstup `AudioEngine` musí být vždy zakončen tvrdým limiterem `Tone.Limiter(-1)`.
   - `AudioContext` se smí spouštět/odemykat až po explicitní interakci uživatele.
4. **Hardwarové protokoly:**
   - Veškeré specifické chování kontrolerů (Keystation 61 MK3 Port 2 Mackie Control, SMK-25 MINI enkodér, Launchpad Mini [MK3] SysEx `F0 00 20 29 02 0D ... F7`) patří výhradně do `src/core/midi/profiles/`.
   - Aplikace musí být 100% použitelná i bez fyzického MIDI hardwaru přes `VirtualMidiAdapter`.
5. **Hybridní cílení (Web + Tauri v2):**
   - Webová aplikace musí běžet okamžitě přes `npm run dev` i bez lokálně nainstalovaného Rustu.
   - Desktopové funkce Tauri se vždy izolují za adaptery (`StorageAdapter`, `PluginHostAdapter`) s bezpečným webovým fallbackem.

---

## 2. Kódové standardy a povinné kontroly

- TypeScript běží v přísném režimu (`"strict": true`). Nepoužívej `any` (používej `unknown` a typové stráže) a nenechávej nepoužité proměnné či importy.
- Po **každé** změně kódu povinně spusť deterministické kontroly:
  1. `npx tsc --noEmit`
  2. `npm run build`
- Do repozitáře nikdy neukládej tajné klíče, tokeny ani přihlašovací údaje.

---

## 3. Pravidlo využití AI modelů (viz `SPEC.md` sekce 6)

- **Silný / uvažovací model:** jádrová architektura, real-time audio/DSP (`AudioEngine`, *Frankensound* DSP, `FxRack`), MIDI/SysEx protokoly, video/WAV export, Rust/Tauri bridge.
- **Rychlý / úsporný model (Flash):** React/Tailwind UI komponenty, rozšiřování JSON presetů, skladeb, překladů (`src/locales/`), textů a rutinních úprav.
- **Deterministické nástroje:** typová kontrola (`tsc`), build (`vite build`), kontrola Rustu (`cargo check`).
