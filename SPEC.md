# `SPEC.md` — BORKK'S BANGER STUDIO (v3.0)

**BORKK'S BANGER STUDIO (BBS)** je moderní, návykový hudební „batoh“ pro dospívající začátečníky a nadšené tvůrce (13+, IT zdatní, hráči, fanoušci rocku, metalu, punku i herních soundtracků). V jedné aplikaci s „wow“ vizuálem spojuje zábavnou výuku na songách, zkušebnu s 60+ zvuky, zvukovou laboratoř **Frankensound**, první vícestopé smyčkové studio s mikrofonním samplerem a vestavěný **virální engine** pro sdílení vlastních „bangerů“.

**Hlavní mise:**
1. Odstranit frustraci z profi DAW — první hudební zážitek do 10 sekund od spuštění.
2. Dlouhodobě motivovat ke kreativitě pomocí gamifikace a hardwarové show.
3. Postavit produkt s reálným **virálním a monetizovatelným potenciálem** (zero-friction webový náhled + nativní desktop `.exe`).

---

## 1. Architektura a technologický stack (Varianta A+ — Hybrid)

Jeden zdrojový kód generuje **dva plnohodnotné výstupy**:
1. **Desktopová aplikace pro Windows (`.exe` / `.msi`)** přes **Tauri v2** (offline provoz, přímá práce se soubory na disku, lokální knihovna zvuků a rozšiřitelný Rust bridge pro nativní VST3/CLAP pluginy).
2. **Webová PWA aplikace** na **Cloudflare Pages** (HTTPS pro Web MIDI a mikrofon; okamžité testování odkudkoliv a **nulová bariéra pro virální sdílení** — kamarád klikne na odkaz a hned v prohlížeči hraje sdílený zvuk či smyčku).

| Vrstva | Technologie | Zdůvodnění |
| :--- | :--- | :--- |
| **Desktop obal** | Tauri v2 (Rust shell + FS API) | Lehký instalátor (~10–15 MB), lokální knihovna balíčků, automatický CI build přes GitHub Actions |
| **Frontend & UI** | React 19 + TypeScript + Vite + Tailwind CSS | Moderní tmavý neon/cyber-studio design i retro/industrial panely pro *Frankensound*; ideální pro rychlé Flash modely |
| **Stav aplikace** | Zustand | Nízká režie, čistá synchronizace audio/MIDI a parametrů syntezátoru v reálném čase |
| **Audio & Synth jádro** | Tone.js + Web Audio API (`AudioWorklet`) | Nízkolatenční přehrávání samplů, modulární syntéza pro *Frankensound*, FX rack, looper, `.wav` export |
| **Rozšíření zvuků & pluginů** | `SoundFont2` (`.sf2`) loader + **WAM2** (Web Audio Modules) + Tauri Rust `VstHostBridge` (Fáze 5) | Okamžitý přístup ke stovkám zvuků (včetně herních SNES/GM SoundFontů) a web-pluginů všude; nativní Windows VST3/CLAP čistě odděleně v PRO desktopové verzi |
| **MIDI vrstva** | Web MIDI API za rozhraním `MidiAdapter` | Multi-device hot-plug + SysEx; připraveno na případný přímý Rust `midir` backend bez zásahu do UI |
| **Vizualizace & Video Export** | HTML5 Canvas (60 FPS) + `AnalyserNode` + `MediaRecorder` API | Plynulé padající noty, živý osciloskop, spektrální analyzér a 1-klik export vertikálních videí (9:16) pro TikTok/Shorts |
| **Notace & MIDI soubory** | `@tonejs/midi` + VexFlow | Parsování `.mid` souborů a volitelný režim běžící notové osnovy |
| **Lokalizace** | `i18next` (**CZ / EN** přepínač v hlavičce) | Okamžité přepnutí bez restartu; volitelný režim „CZ rozhraní + původní EN hudební pojmy“ |
| **Ukládání & Licence** | `StorageAdapter` (Tauri FS / IndexedDB) + `FeatureGate` | Správa profilů (výchozí profil **Borkk**, přepínatelný pro další hráče), projektů a čistá připravenost na licenční klíče |

### Klíčová architektonická pravidla
* **Virtuální MIDI režim (vývoj bez hardwaru + virální web):** Přepínač v hlavičce emuluje 61 kláves přes PC klávesnici/myš, Pitch/Mod kolečka, otočný enkodér i 8×8 Launchpad. Kdokoliv na internetu si tak může BBS vyzkoušet i bez vlastních kláves.
* **Ochrana sluchu a latence:** Master výstup je vždy chráněn tvrdým limiterem (`Tone.Limiter(-1)`), což je klíčové při experimentech s fuzzem a vysokou rezonancí ve *Frankensound*. Při startu aplikace upozorní na riziko latence u Bluetooth sluchátek.

---

## 2. Podporovaný hardware a MIDI mapování

Centrální **Multi-MIDI Router** detekuje zařízení za chodu (*hot-plug*) a umožňuje nezávislé směrování každého kontroleru do jiné stopy či parametru.

| Zařízení | Role v sestavě | Implementované hardwarové funkce |
| :--- | :--- | :--- |
| **M-Audio Keystation 61 MK3** | Hlavní klávesy (výuka, hra, rock/metal sóla, ovládání *Frankensound*) | 61 dynamických kláves, Pitch Bend, Mod Wheel, Volume Fader (volně mapovatelný přes MIDI Learn), Sustain pedál (automatická detekce polarity při zapnutí), Program Change / Bank LSB & MSB a podpora transportních/směrových tlačítek přes **Virtuální port 2** (Mackie Control / HUI / MIDI) |
| **M-VAVE SMK-25 MINI** | Sekundární klávesy (podladěná basa, synth vrstvy, pixel arpeggio) | 25 minikláves pro druhou stopu ve Studiu, 360° otočný enkodér mapovaný na živé krokování filtru/efektů ve *Frankensound* i *Play*, tlačítka Pitch/Mod/Sustain a podpora hardwarového ARP / Smart Scale |
| **Novation Launchpad Mini [MK3]** | Bicí pady, Clip Launcher, ovládací fadery a světelná show | Automatické přepnutí do **Programmer Mode** přes SysEx `0Eh` (návrat do Live Mode při zavření), plné RGB řízení 64 padů přes SysEx `03h` (statické, blikající, pulzující i 127-úrovňové RGB), využití DAW faderů (`01h`) pro ovládání efektů ve *Frankensound*, regulace jasu (`08h`) a **běžící uvítací/oslavný text** přes SysEx `07h` (`BORKK'S BANGER STUDIO`, `NEW RECORD!`, `LEVEL UP!`) |

*(Univerzální fallback: podpora jakéhokoliv Class-Compliant USB MIDI kontroleru.)*

---

## 3. Virální růst a monetizační model (Built-in Growth & Business Layer)

Aby aplikace nebyla jen skvělým domácím projektem, ale měla reálný potenciál zaujmout komunitu teenagerů a hudebníků po celém světě, jsou tyto prvky navrženy přímo do jádra produktu:

### A. Virální smyčky (Organic Growth Engine)
1. **Banger Reels (1-Klik export pro TikTok / YouTube Shorts / Reels):**
   * Přímo z režimu *PLAY*, *FRANKENSOUND*, *LEARN* i *STUDIO* může uživatel jedním klikem vyrenderovat **15–30sekundové vertikální video (9:16)** s ostrým zvukem, padajícími neonovými notami, živým osciloskopem nebo animací Launchpadu.
   * Free verze přidává stylové, nenásilné logo v rohu (`Made in BORKK'S BANGER STUDIO`), které přirozeně přivádí nové uživatele.
2. **Sdílitelné „Banger & Patch Cards“ (Zero-Friction Web):**
   * Každý vlastní zvuk vytvořený ve *Frankensound* (nebo 4taktní smyčka ze *Studia*) lze exportovat jako **vizuální sběratelskou kartu (PNG)** s QR kódem nebo krátkým URL odkazem (parametry zakódované v base64 URL).
   * Kamarád otevře odkaz v prohlížeči a **okamžitě bez registrace a instalace** hraje na tento zvuk přes klávesnici PC nebo vlastní MIDI.
3. **Weekly Boss Challenges:**
   * Pravidelné komunitní výzvy (např. *„Přetvoř 8bitový riff do Nu-Metalu za 3 minuty“* nebo *„Zahraj Boss Solo na 95 % přesnosti“*) sdílené přes hashtag `#BorkksBanger`.

### B. Etický Freemium model (Monetizace bez otravných paywallů)
Základní pravidlo: **Začátečník nikdy nesmí narazit na zeď, která mu zabrání se učit nebo tvořit.**

| Úroveň | Co obsahuje | Cena / Model |
| :--- | :--- | :--- |
| **BBS FREE (Navždy zdarma)** | Všech 5 režimů (*Play, Frankensound, Learn, Studio, Profil*), plná podpora všech MIDI kontrolerů, 60+ základních zvuků, 45 startovních skladeb, neomezený import vlastních `.mid` a `.sf2`, export `.wav`, Banger Reels (720p s logem BBS). | **0 Kč** (virální akvizice) |
| **BBS PRO (Banger Pass)** | • Nativní Windows **VST3 / CLAP Plugin Host** (Fáze 5)<br>• **4K / 60 FPS Banger Reels** bez vodoznaku + prémiové vizuální skiny a efekty osciloskopu<br>• **Cloud Sync** projektů, patchů a XP napříč zařízeními<br>• Neomezený počet stop ve Studiu (16+ stop) a export jednotlivých stop (*Stems*) | **Jednorázová indie licence** (např. $19–29) nebo mikro-předplatné ($3.99/měsíc) |
| **Sound & Song Packs (DLC)** | Kurátorované tematické balíčky (např. *Ultimate Metal & Djent Pack*, *Retro RPG Boss OST Pack*, *FNaF Horror & Glitch Pack*) + v budoucnu **Creator Marketplace** (komunita sdílí/prodává vlastní *Frankensound* patche). | **$4.99 – $9.99 / balíček** |

*(Architektonická implementace: V kódu existuje čistý modul `src/core/licensing/FeatureGate.ts`. Během vývoje a pro domácí použití je vše plně odemčeno; pro veřejné vydání stačí napojit ověření klíče přes LemonSqueezy nebo Stripe.)*

---

## 4. Knihovna zvuků, samplů a pluginů (Sound Hub)

### A. Základní vestavěný balík (60+ hratelných zvuků a sad ihned po instalaci)
Kurátorovaná banka v 7 kategoriích (s důrazem na herní OST, metal, nu-metal, grunge, hard rock a new punk):
1. **Piana, Klávesy & Herní atmosféra (10):** *Salamander Grand Piano*, *Voxel Felt Piano* (Minecraft vibe), *Haunted Music Box* & *Creepy Toy Piano* (FNaF vibe), Bright Rock Piano, Rhodes E-Piano, Wurlitzer, Clavinet, Overdriven Rock Hammond Organ, Gothic Pipe Organ.
2. **Rock, Metal & Punk Kytary / Basy (10):** Heavy Palm-Mute Power Chord, Drop-D Nu-Metal Chug Synth, Seattle Grunge Fuzz Guitar, Clean Indie/Grunge Guitar, Punk Overdrive Lead, Galloping Metal Pick Bass, Gritty Grunge Bass, Slap/Nu-Metal Bass, Sub 808 Bass, Acid/Reese Bass.
3. **Pixel, Boss-Battle & Moderní Syntezátory (14):** *Determination Square* (8bit chiptune lead), *Boss Battle Overdrive Lead* (Undertale/Deltarune vibe), SNES Retro Brass, Moog-style Fat Lead, 80s Saw Brass, Festival Supersaw (Fortnite hype drop), FM Bell Pluck, Cyberpunk Arp, Analog Strings, Warm Ambient Pad, Dark Industrial Drone, Haunted Choir Pad, Sci-Fi Sweep, Glitch Metallic Lead.
4. **Orchestr & Akustika (6):** Epic Boss Strings, Solo Cello, Cinematic Brass Section, Flute, Marimba/Kalimba, Harp.
5. **Bicí sady (7 kompletních kitů po 16 padech):** Classic Metal Kit (dvojšlapka), Nu-Metal / Industrial Kit (kovové perkuse + vinyl scratch), Grunge / Hard Rock Kit, Fast Punk Kit, Chiptune 8-Bit Drum Kit, Fortnite / Modern EDM-Trap Kit, Lo-Fi Dusty Kit.
6. **One-Shot Samply & FX (20+):** Risery, bass dropy, turntable scratch, hororové skřípění a statický šum, 8bit coin/laser/power-up FX, filmové údery, vokální chops.
7. **Uživatelské patche:** Všechny vlastní zvuky z *Frankensound* a mikrofonního sampleru.

### B. Sound Hub & Pluginy
* **1-Klik stahování balíčků:** Otevřený JSON katalog bezplatných (CC0/MIT) balíčků a `.sf2` SoundFontů (vč. retro SNES/RPG bank).
* **Drag & Drop:** Okamžitý import libovolných `.sf2` SoundFontů a `.wav`/`.ogg`/`.mp3` samplů.
* **Pluginy (Dvouvrstvě):** Webové **WAM2** (Web Audio Modules) pro Web i Desktop + nativní **Windows VST3 / CLAP Host** (Fáze 5 v Rustu pro Tauri `.exe`, skenující `C:\Program Files\VSTplugins` a `C:\Program Files\Common Files\VST3`).

---

## 5. Funkční moduly aplikace (5 hlavních sekcí)

### 1. Režim PLAY — Zkušebna a hřiště
* Rychlý výběr z 60+ zvuků (filtrování podle tagů *Game OST, Metal, Nu-Metal, Grunge, Punk, Ambient*) + vlastní *Frankensound* patche.
* **Živý FX Rack:** 4 velké vizuální moduly (Filter, Fuzz/Metal Drive, Delay, Space Reverb) s jednoklikovým **MIDI Learn** (Mod Wheel, Keystation Fader, SMK-25 enkodér).
* **Jam Companion:** Žánrové bicí/basové doprovody (*Classic Metal, Nu-Metal Groove, Grunge, Hard Rock, Fast Punk 175 BPM, Pixel Boss Battle, Ambient Voxel, Festival EDM*) + **Scale/Chord Assist** (zvýrazňuje správné tóny tóniny na klaviatuře i RGB padech Launchpadu).

### 2. Režim FRANKENSOUND — Zvuková laboratoř
Kreativní hřiště pro stavbu a mutování vlastních zvuků s **5 přepínatelnými šasi**:
1. **MUG-61 (Retro Moog Analog):** Dřevěné bočnice, 3 oscilátory s detune, 24dB Ladder Lowpass filtr s rezonancí, *Glide* a overdrive.
2. **POLY-84 (80s Analog & Ambient):** Polyfonní syntéza, stereo *Chorus*, vestavěný arpeggiator a dlouhé ambientní obálky.
3. **IRON-FX (Industrial / Nu-Metal / FNaF Glitch):** Kovový panel, 2-operátorová FM syntéza, agresivní *Fuzz / Waveshaper*, *Bitcrusher*, *Ring Modulator*, *Comb Filter* a statický šum.
4. **CHIP-8 (Retro Arcade / Indie Game OST):** 8bitové pulzní vlny (PWM), trojúhelníková basa, krokující šum a ultra-rychlé chiptune arpeggio.
5. **STITCH (Hybridní Frankensound):** Sešití **dvou libovolných zdrojů do jednoho nástroje** (např. *Haunted Music Box* nebo nahraný zvuk z mikrofonu + agresivní FM/Fuzz) se společným filtrem a LFO.

* **Nástroje laboratoře:** Živý **Osciloskop + Spektrální analyzér**, tlačítko **`ZAP IT!`** (chytrý mutátor s posuvníkem šílenosti 10–100 %), interaktivní nápovědy po najetí na knob, MIDI Learn (vč. Launchpad RGB faderů `01h`) a **1-klik export jako sdílitelná Patch Karta**.

### 3. Režim LEARN — Zábavná výuka, songy a MIDI Akademie
* **60 FPS Falling Notes Engine:** Barevné rozlišení L/R ruky, **Wait Mode**, rychlost 40–120 %, **A–B Loop**, živý detektor akordů (včetně Power Chordů E5/A5/D5), kalibrace klaviatury (61/25/88) a volitelná běžící **notová osnova (VexFlow)**.
* **Hodnocení přesnosti (Melodics styl):** *Perfect / Great / Good / Miss*, kombo násobitel, skóre a rozbor chyb po sekcích (Intro / Riff / Refrén / Boss Solo).
* **45 startovních skladeb (5 obtížností) + neomezený Drag & Drop `.mid`:**
  * *Pixel & Boss Battles (10)*, *Voxel Ambient & Haunted Keys (7)*, *Classic Metal & Hard Rock (10)*, *Nu-Metal & Grunge (10)*, *New Punk & Hype Anthems (8)* — právně čisté originální „Style-Inspired“ skladby + metal/rock aranže volných děl (CC0).
* **MIDI & Sound Akademie:** Krátké 2–3minutové herní mise pro ovládání hardwaru (Pitch Bend vibrato, Mod Wheel filtr, grunge dynamika, finger-drumming na Launchpadu) i mise v laboratoři *Frankensound*.

### 4. Režim STUDIO — První kreativní a nahrávací studio
* **8stopý Clip Launcher (Session Grid):** Barevná mřížka stop a smyček, **1:1 zrcadlená v RGB barvách na Launchpadu Mini [MK3]**.
* **Multi-MIDI v akci:** Všechny 3 kontrolery hrají současně do různých stop (Keystation = piano/sólo, SMK-25 MINI = basa/arpeggio, Launchpad = bicí a spouštění scén).
* **Nahrávání bez stresu:** Metronom, odpočet (*Count-in*), kvantizace (1/8, 1/16) a přehledný **Mini Piano Roll**.
* **Mikrofonní Sampler:** Nahrání zvuku z mikrofonu, ořez křivky, normalizace, revers, FX + převod na **chromatický nástroj** po všech 61 klávesách, **pad** na Launchpadu nebo vrstvu do **Frankensound STITCH**.
* **Export:** Lokální ukládání projektů, export `.wav` a **1-klik export Banger Reel (9:16 video)**.

### 5. Motivační motor & Profil
* Moderní tmavý neon/metal vizuál s volitelným akcentem (*Neon Cyan, Crimson Metal, Pixel Violet, Toxic Acid*).
* **Dynamický profil:** Výchozí profil **Borkk** (hlavička `BORKK'S BANGER STUDIO`, na Launchpadu běží `BORKK'S BANGER STUDIO` přes SysEx `07h`), ale s možností přepnout na libovolný jiný profil.
* **XP a hodnosti:** *Sound Explorer → Riff Hunter → Pixel Alchemist → Sound Scientist → Groove Architect → Banger Boss*.
* **Daily Spark (5minutová denní jiskra):** 3 krátké denní úkoly napříč režimy + **Skill Tree** (5 větví) + hardwarová RGB oslava na Launchpadu.

---

## 6. Pravidlo využití AI modelů (Poměr cena / výkon / kvalita)

Závazná matice pro práci v Antigravity i konzultace v chatu:

| Třída modelu | Kdy nasadit | Konkrétní úkoly v BBS |
| :--- | :--- | :--- |
| **Silný / uvažovací model** *(Pro / Thinking)* | Architektura, real-time audio/DSP, MIDI/SysEx protokoly, video/WAV export a Rust bridge | `AudioEngine`, DSP graf pro *Frankensound* (Ladder filtr, FM, Fuzz/Bitcrusher, Stitch), `MidiAdapter` + Launchpad SysEx (`01h`/`03h`/`07h`/`0Eh`) + Keystation Port 2, synchronizace padajících not, `MediaRecorder` Banger Reels engine, WAM2 integrace a Fáze 5 Rust VST3 bridge |
| **Rychlý / úsporný model** *(Flash)* | UI komponenty, šasi *Frankensound*, obsah, JSON presety, překlady, testy | React/Tailwind komponenty, retro a industrial panely knobů, definice 60+ zvukových presetů a 45 skladeb, CZ/EN slovníky, texty kvestů a nápověd, UI gamifikace, Patch Cards a Sound Hub katalog |
| **Žádné AI** *(deterministické nástroje)* | Kontrola typů, formátování, build | `tsc --noEmit`, `eslint`, `prettier`, `vite build`, `cargo check` |

---

## 7. Plán vývoje po fázích (5 funkčních milníků)

1. **Fáze 1 — Jádro, Hardware, 35+ Zvuků & Režim PLAY**
   * Inicializace projektu (Vite + React + TS + Tailwind + Zustand + Tone.js + i18next + Tauri v2 + Cloudflare Pages CI).
   * `MidiAdapter` (všechny 3 nástroje, Virtuální MIDI režim, Launchpad SysEx `0Eh`/`03h`/`07h` s textem `BORKK'S BANGER STUDIO`, Keystation Port 2).
   * `AudioEngine` (master limiter, `.sf2` loader, 35+ klíčových zvuků + 5 bicích sad, FX Rack s MIDI Learn, žánrový Jam Companion), `FeatureGate` (vše odemčeno v dev režimu) a profil **Borkk**.
2. **Fáze 2 — Zvuková laboratoř FRANKENSOUND & Sdílitelné Patch Karty**
   * Modulární synth & FX graf (5 šasi: *MUG-61, POLY-84, IRON-FX, CHIP-8, STITCH*).
   * Osciloskop + spektrální analyzér, tlačítko *ZAP IT!*, interaktivní nápovědy, MIDI Learn (vč. Launchpad faderů `01h`) a **export/import sdílitelných Patch Karet přes URL**.
3. **Fáze 3 — Režim LEARN, 45 Songů & Gamifikace**
   * 60 FPS Falling Notes engine (`@tonejs/midi`), Wait Mode, A–B smyčka, tempo, L/R ruce, detektor akordů (vč. Power Chordů), VexFlow notová osnova.
   * 45 tematických skladeb + Drag & Drop `.mid` + MIDI & Sound Akademie + XP, hodnosti, Daily Spark, Skill Tree a Launchpad oslavy (`07h`).
4. **Fáze 4 — Režim STUDIO, Mikrofonní Sampler, Sound Hub, WAM2 & Banger Reels**
   * Mikrofonní sampler (nahrávání, ořez, normalizace, chromatické mapování, odeslání do *Frankensound STITCH*).
   * 8stopý Clip Launcher s 1:1 RGB zrcadlením na Launchpadu, Multi-MIDI směrování, kvantizace, Mini Piano Roll, `.wav` export a **1-klik Banger Reels (9:16 video export)**.
   * **Sound Hub** (stahování bezplatných balíčků) + integrace webových pluginů **WAM2**.
5. **Fáze 5 — Desktop PRO Rozšíření: Nativní VST3 / CLAP Host (Tauri Rust)**
   * Pouze pro Windows `.exe`: modul `src-tauri/src/vst_bridge/` skenující uživatelské VST3/CLAP složky a umožňující vložit externí plugin do vybrané stopy v režimu PLAY/STUDIO.

---

## 8. Struktura GitHub repozitáře

```text
borkks-banger-studio/
├── SPEC.md                        # Tento dokument (v3.0)
├── TASKS.md                       # Živý checklist aktuální fáze
├── src/
│   ├── core/
│   │   ├── midi/                  # MidiAdapter, Multi-MIDI Router, profily (Keystation, SMK25, Launchpad SysEx)
│   │   ├── audio/                 # AudioEngine, SoundFont (.sf2) loader, 60+ presetů, FX Rack, WAV export
│   │   ├── frankensound/          # Modulární synth graf (MUG-61, POLY-84, IRON-FX, CHIP-8, STITCH), mutátor
│   │   ├── viral/                 # Banger Reels (9:16 video capture), Patch Card URL encoder/decoder
│   │   ├── plugins/               # PluginHostAdapter (WAM2 web + rozhraní pro Tauri VST3 bridge)
│   │   ├── licensing/             # FeatureGate (Free / PRO připravenost)
│   │   ├── storage/               # StorageAdapter (Tauri FS + Web IndexedDB), profily & Sound Hub
│   │   └── gamification/          # XP, Streak, Daily Spark, Skill Tree, vyhodnocení přesnosti
│   ├── features/
│   │   ├── play/                  # Zkušebna, FX Rack, Jam Companion, 61-klávesová vizualizace
│   │   ├── frankensound/          # Zvuková laboratoř, 5 šasi, osciloskop, Patch Card export
│   │   ├── learn/                 # Falling Notes Canvas, VexFlow, 45 Song Library, MIDI & Sound Akademie
│   │   ├── studio/                # 8-track Clip Launcher, Mini Piano Roll, Mic Sampler
│   │   ├── soundhub/              # Katalog balíčků (.sf2 / samply), správa WAM2/VST pluginů
│   │   └── profile/               # Profily (výchozí Borkk), motivace, Skill Tree, statistiky
│   ├── locales/                   # cs.json, en.json
│   └── assets/
│       ├── sounds/                # Základní samply, 7 bicích sad a JSON banky presetů
│       └── songs/                 # 45 startovních skladeb (Game OST, Metal, Grunge, Punk) + metadata.json
├── src-tauri/                     # Tauri v2 (Rust shell, FS API, ve Fázi 5 volitelný vst_bridge)
└── .github/workflows/             # CI/CD: Cloudflare Pages (web) + Windows .exe/.msi (Tauri)
```

---

## Úvodní prompt pro Antigravity (Start Fáze 1 — v3.0)

Pro tento architektonický start zvolte **silný/uvažovací model**; po prvním čistém buildu přepněte na **rychlý Flash model** pro rozšiřování zvukových presetů, ladění UI a překladů:

```text
Přečti si soubor SPEC.md (v3.0) v kořeni repozitáře. Tento dokument je závazná specifikace projektu BORKK'S BANGER STUDIO (BBS).
Důsledně dodržuj sekci 6 (Pravidlo využití AI modelů) – udržuj čistou modulární architekturu, odděl audio/MIDI/plugin/licensing logiku za rozhraními od React UI a vše ověřuj deterministicky přes `tsc --noEmit` a `vite build`.

Tvým úkolem je vytvořit TASKS.md pro Fázi 1 a postavit kompletní, spustitelný a vizuálně "wow" základ Fáze 1:
1. Inicializuj projekt Vite + React + TypeScript + Tailwind CSS + Zustand + Tone.js + i18next (CZ/EN) a připrav konfiguraci Tauri v2 (tak, aby aplikace běžela okamžitě přes `npm run dev` i jako Tauri desktop build).
2. Implementuj `src/core/midi/` (`MidiAdapter` nad Web MIDI API s hot-plug podporou více zařízení, živým MIDI monitorem, profily pro M-Audio Keystation 61 MK3 včetně Port 2 transportu, M-VAVE SMK-25 MINI a Novation Launchpad Mini [MK3] se SysEx `0Eh` Programmer Mode, `03h` RGB LED a `07h` Text Scrolling s uvítacím textem "BORKK'S BANGER STUDIO", plus přepínatelný Virtuální MIDI režim pro testování na PC klávesnici).
3. Implementuj `src/core/audio/` (`AudioEngine` nad Tone.js s master limiterem, podporou načítání SoundFontů `.sf2`, startovní bankou alespoň 35 okamžitě hratelných zvuků zacílených na rock/metal/punk i herní soundtracky – např. Salamander/Voxel Felt Piano, Haunted Music Box, Determination Square, Boss Battle Lead, Drop-D Nu-Metal Chug, Grunge Fuzz, Rock Organ, 5 bicích sad –, 4-modulovým FX Rackem s MIDI Learn a žánrovým Jam Companionem pro Metal, Nu-Metal, Grunge, Punk, Pixel Boss a Ambient).
4. Připrav čistá rozhraní `PluginHostAdapter` (WAM2 / Tauri VST3), `StorageAdapter` (Web IndexedDB / Tauri FS) a `FeatureGate` (v dev režimu vše odemčeno) včetně systému profilů s výchozím profilem "Borkk".
5. Postav špičkové, moderní tmavé neon/cyber-studio UI (značka BORKK'S BANGER STUDIO) s navigací: PLAY / FRANKENSOUND / LEARN / STUDIO / SOUND HUB / PROFIL, přepínačem CZ/EN, lištou připojených MIDI zařízení a plně funkčním režimem PLAY (interaktivní 61-klávesová klaviatura s dynamikou, Pitch/Mod vizualizace, kategorizovaný prohlížeč zvuků se žánrovými tagy, FX Rack a Jam Companion). Ostatní sekce připrav jako čisté rozšiřitelné placeholdery připravené pro Fáze 2–5.

Před psaním kódu stručně navrhni konkrétní strukturu souborů Fáze 1. Po dokončení spusť `tsc --noEmit` a `vite build` a ověř čistý build bez chyb.
```