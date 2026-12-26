# `HARDWARE_TEST_CHECKLIST.md` — 10minutový test sestavy MIDI hardwaru

Praktický scénář pro ověření fyzické sestavy **BORKK'S BANGER STUDIO (v1.0.0-rc1)** v prohlížeči Chrome/Edge (s povoleným Web MIDI + SysEx) nebo v nativní aplikaci Windows Tauri `.exe`.

---

## Příprava (1 min)
- [ ] Připoj USB kabely pro všechny kontrolery a kabelová sluchátka/reproduktory (bez Bluetooth).
- [ ] Spusť aplikaci (`npm run dev` na `http://localhost:1420` nebo Windows `.exe`), klikni na **Zapnout zvuk**.
- [ ] V horní MIDI status liště ověř, že se objevila všechna připojená zařízení se správným rozpoznaným profilem.
- [ ] Klikni na ikonu tachometru (kalibrace latence) v hlavičce a udělej rychlý 8dobý Tap Test (ověř hodnotu < 60 ms).

---

## 1. M-Audio Keystation 61 MK3 (3 min)
- [ ] **Rozsah 61 kláves (C2–C7):** V režimu **HRANÍ** přepni klaviaturu na *61 kláves (C2–C7)*, stiskni nejnižší `C2` a nejvyšší `C7` — obě krajní klávesy svítí a zní.
- [ ] **Dynamika (Velocity):** Zahraj velmi tiše a pak silně — ověř změnu hlasitosti a intenzity neonového podsvícení (vyzkoušej i misi *Dynamika Grunge* ve **VÝUKA → MIDI & Sound Akademie**).
- [ ] **Pitch Bend & Mod Wheel (CC1):** Pohni kolečky — posuvníky nad klaviaturou plynule reagují a mění výšku tónu / jas filtru.
- [ ] **Sustain pedál (CC64):** Podrž pedál, pusť klávesy — indikátor *Držák tónu* svítí zeleně a tóny zní až do uvolnění pedálu.
- [ ] **Volume Fader (CC7) & MIDI Learn:** Zkus fader pro Master hlasitost, případně klikni *Učit MIDI* u efektu *Zkreslení* a namapuj fader na knob.
- [ ] **Virtuální Port 2 (Mackie Control):** Stiskni hardwarové tlačítko **Play / Stop** — spustí a zastaví *Doprovodnou kapelu*; stiskni směrové šipky **Vlevo / Vpravo** — přepínají presety v bance zvuků.

---

## 2. M-VAVE SMK-25 MINI (2 min)
- [ ] **25 minikláves:** Zahraj rychlou melodii nebo basu — zprávy se zobrazují v Živém MIDI monitoru pod profilem `smk25mini`.
- [ ] **360° otočný enkodér:** Otoč enkodérem v režimu **HRANÍ** i ve **FRANKENSOUND** — plynule otevírá a zavírá Ořez filtru (Cutoff) bez skoků.
- [ ] **Multi-MIDI ve STUDIU:** V režimu **STUDIO** vyber na Stopě 2 (*Basa*) ve výběru MIDI vstupu přímo `SMK-25 MINI` a na Stopě 3 (*Piano*) `Keystation 61 MK3`. Spusť záznam a zahraj na oba kontrolery současně.

---

## 3. Novation Launchpad Mini [MK3] (4 min)
- [ ] **Připojení & Programmer Mode (`0Eh 01h`) + Uvítací text (`07h`):** Po připojení USB nebo otevření aplikace se Launchpad automaticky přepne do Programmer Mode a přeběhne neonově azurový text `BORKK'S BANGER STUDIO`.
- [ ] **8×8 Pady v HRANÍ:** Vyber jednu ze 7 bicích sad (např. *Classic Metal Kit*) a klepej na spodní pady — pad se rozsvítí přes SysEx `03h` a spustí přesný bicí úder.
- [ ] **Launchpad RGB Fadery ve FRANKENSOUND (`01h`):** Přepni do **FRANKENSOUND**, aktivuj tlačítko *Launchpad fadery* — mřížka se přepne do svislých RGB faderů (CC 21–28) pro 8 hlavních parametrů aktuálního šasi. Po vypnutí se vrátí Programmer Mode.
- [ ] **1:1 RGB Zrcadlení ve STUDIU (`03h` / Note On Ch1–Ch3):** Otevři demo projekt *Pixel Boss Jam*. Horní 4 řady Launchpadu zrcadlí 8 stop × 4 scény (statická barva = nahraný klip, pulzující = hrající klip, blikající červená = nahrávání).
- [ ] **Banka A / B pro 16 stop (PRO):** V **STUDIO** přepni na *16 PRO* a klikni na *Banka B (9–16)* — Launchpad okamžitě přepne zrcadlení na stopy 9–16.
- [ ] **Oslava Level-Upu / Rekordu:** Dokonči jednu krátkou misi v Akademii nebo skladbu ve VÝUCE — na Launchpadu proběhne barevná RGB světelná vlna (`03h`) a běžící text (`07h`).
- [ ] **Čisté odpojení (`0Eh 00h`):** Při zavření záložky/aplikace se Launchpad čistě vrátí zpět do Live Mode.
