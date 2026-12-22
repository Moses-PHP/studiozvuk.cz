# studiozvuk.cz v2: zadání a rozhraní

Landing page Studia Zvuk (zvučení a svícení akcí; Robin Klose, Matěj Trojan, Matyáš Prorok). Uživatel vybral kombinaci stylů **Kabel** (`navrhy/kabel.html`) a **Zvukovka** (`navrhy/zvukovka.html`). Obě studie jsou schválený směr. Tento dokument popisuje skutečný stav po spojení modulů a první revizi (22. 12. 2026).

## Příběh stránky
1. **Úvod** na žluté: logo se napíše jedním tahem a noha písmene K pokračuje jako tlustý černý kabel s jackem na konci. Kabel vede scrollování.
2. **Stage**: kabel se zapojí do stageboxu u pódia (`data-zdirka="stage"`) a teprve tím pódium dostane proud: nakreslí se portál, naskočí aparatura a rozsvítí se světla. `#podium` je přilepené nahoře (`position: sticky`) a pod ním běžným scrollováním projede nejdřív **zvukový pult**, pak **světelný pult**. Oba ovládají totéž pódium. Než návštěvník pustí kapelu, je pódium v pohotovosti: kapela stojí, světla na půl, ukazatele na nule. „Pustit kapelu“ začne čtyřmi údery paliček se světly na bubeníkovi, na poslední dobu je tma a na první dobu naskočí všechno naráz včetně publika. Žádné přebírání scrollu. Výšku pódia určuje jediná proměnná `--podium` na `.stage` (`css/stage.css`) a každý pult vyplní přesně zbytek obrazovky (`100svh - --podium`).
3. Ze světelného pultu (`data-zdirka="vystup"`) vyjede kabel dál přes akce, nakreslí mikrofon (nahráváme), kameru (natáčíme), projde kolem týmu a zapojí se do tlačítka s telefonem. Fotky akcí se rozsvítí, když je konektor míjí. Mikrofon umí pustit jen zpěv, kamera na displeji ukazuje živé pódium. Konec stránky je tmavý (kabel zežloutne) a po zapojení se tlačítko rozsvítí doběla a od podlahy vyjedou světla v barvách z pultu.
4. Hraje-li kapela, běží po celém kabelu světelné značky v rytmu, hladina mikrofonu sleduje zpěv a křivka v kameře celkovou hlasitost. Mimo pódium se dole uprostřed ukáže kulaté tlačítko pro zastavení (`.pu-stop`).

## Pravidla
- Čisté HTML/CSS/ES moduly, bez knihoven a build kroku. Hosting GitHub Pages i v podsložce, proto jen relativní cesty. Žádné cizí servery za běhu (fonty lokálně).
- Česky vše viditelné, kód a komentáře anglicky; názvy identifikátorů z tohoto dokumentu dodržuj. Texty věcné, bez sloganů, nic nevymýšlet (reference, čísla, akce, vybavení).
- Barvy a křivky jen z `css/zaklad.css` (výjimky: bílá a červená tečka nahrávání `#f21d1d` v kameře). Písmo Titillium Web. Bez neonových září, bez blur filtrů, bez verzálek s prostrkáním.
- Kresba: stejná rodina jako logo, tj. jednolitá tlustá čára, kulaté konce a rohy.
- Pohyb musí být hladký a navazovat: nic nenaskočí skokem, plynulé odezvy počítat z `dt` (rámcově nezávislé), CSS přechody jen přes transform/opacity; jediná výjimka je jednorázový `clip-path` na tlačítku s telefonem. V animačním kroku nečíst layout. Cíl 60 fps i na středním telefonu; mimo obrazovku se nekreslí.
- `prefers-reduced-motion`: vše je nakreslené a čitelné v klidovém stavu, ovládání dál funguje.
- Žádné blikání rychlejší než 3× za sekundu (WCAG 2.3.1), ani při podržení nebo opakovaném klikání na blinder.
- Bez zvuku, dokud uživatel neklikne. Ovládací prvky mají popisky, klávesnici, viditelný fokus a cíle aspoň 44 px. Šířky 360 až 1920 px bez vodorovného posunu.
- Bez JavaScriptu je stránka čitelná a telefon klikací.
- `v1/` a `navrhy/` neměnit.

## Moduly
`js/hlavni.js` má jedinou smyčku `requestAnimationFrame`. Každý modul exportuje `init({ klid })` (klid = MediaQueryList reduced motion) a vrací `{ tik(t, dt) }` v sekundách. Stav sdílí `js/show.js` (přečti si ho, jsou v něm všechna pole a události). Tvary loga a ikon jsou v `js/tvary.js` (`SZ`). Když jeden modul při startu spadne, ostatní běží dál. `js/obsah.js` (galerie, odkrývání) se načítá samostatně.

| Modul | Soubory | Čte | Zapisuje |
|---|---|---|---|
| Kabel | `js/kabel.js`, `js/pohyb.js`, `css/kabel.css` | DOM: `#logo`, `[data-zdirka]`, `[data-stanice]` | `show.zapojeno` + události `zapojeno` a `kontakt`, třída `stoji` na `.stanice` |
| Zvuk | `js/zvuk.js`, `audio/*`, `tools/stopy.py`, `docs/STOPY.md` | `fader`, `mute`, událost `hrat` | `hraje`, `bpm`, `doby`, `doba`, `puls`, `uroven`, `odpocet`, událost `hraje` |
| Pódium | `js/stage.js`, `css/stage.css` | vše | nic |
| Pulty | `js/pulty.js`, `css/pulty.css` | `uroven`, `hraje`, `skladba` ze `zvuk.js` | `fader`, `mute`, `svetla`, událost `hrat`, `zmena` |
| Stanice | `js/stanice.js` (styly v `css/obsah.css`) | `hraje`, `svetla`, `kamera` ze `stage.js`, události `kontakt`, `zmena` | `solo`, `kamera`, událost `hrat` |
| Obsah | `index.html`, `css/obsah.css`, `css/pismo.css`, `pismo/*`, `foto/*`, `obsah/*`, `js/obsah.js`, `404.html` | | |

Zdířky: `<i class="zdirka" data-zdirka="stage">` vykreslí Pódium (stagebox u levé paty pódia, součást sticky pódia; konec kabelu proto kreslí vlastní SVG uvnitř `#podium`), `vystup` vykreslí Pulty na spodní hraně světelného pultu, `kontakt` je v `index.html`. Vzhled zdířky definuje `css/kabel.css`. Chybějící prvky musí modul bez chyby přeskočit.

## Na co navazují ostatní moduly
- **Pruhy pro kabel:** `--pas-l` a `--pas-r` v `css/obsah.css` jsou okraje sekcí. Kabel jede vpravo podél akcí a vlevo podél týmu; na telefonu je na jeho straně širší pruh `--lano`. Kabel si trasu měří z DOM, po změně rozložení se přepočítá sám, ale odstup od textu je potřeba zkontrolovat (aspoň 6 px).
- **Kamera a mikrofon:** části stanic se objevují podle délky kabelu (`at` v `cestaB`), časování přechodů je v `css/kabel.css` (`.kab-*`).
- **`show.uroven`** nástrojů je za tahačem a mutem, ale před hlavním tahačem; `uroven.hlavni` je součet za ním. Bez zvuku jsou úrovně nulové.
- **Odpočítání:** `show.hraje` platí už od prvního úderu, `show.odpocet` jde ze 4 na 0 a smyčka začne na nule. Pod 80 BPM se odklepává dvakrát rychleji. `hrat` s `{ hned: true }` odpočítání vynechá a začne u prvního zpěvu.
- **`show.solo`** přebije tahače i mute, na pultu se neukazuje; zruší se samo, když mikrofon zmizí z obrazovky nebo hudba skončí.
- **Pohotovost světel:** jakmile návštěvník sáhne na světelný pult, svítí pódium naplno i bez kapely.
- **Kamera:** když je na obrazovce, `show.kamera` nechá pódium kreslit mimo obrazovku v tempu videa. Na jejím displeji leží `<canvas>` přesně nad displejem z `kabel.js` (rozměry na obou místech držet stejné).
- **Konektor** se drží trasy oběma konci a nikdy nevyjede z obrazovky.
- **`show.zapojeno`** se nastaví jednou a nevrací se. Po načtení uprostřed stránky je pódium hned zapnuté.
- **`hraje`** nese `{ hraje, nacita, chyba }`. `hrat` se musí vyslat synchronně uvnitř kliknutí.
- **Omezení blikání** je dvojí: v pultu (blinder nejvýš jednou za 0,55 s, blackout za 0,25 s) a znovu v pódiu (`Omezovac`).
- **Kvalita pódia:** na pomalém zařízení se plátno samo kreslí v menším rozlišení a jednou zkusí návrat.
- **Ladění pohybu kabelu:** `?ladeni` otevře panel, výsledné hodnoty patří do objektu v `js/pohyb.js`.

Stopy: `audio/mix.json` popisuje vlastní nahrávku. Když v něm stopy nejsou, hraje vestavěný syntetický podklad (`audio/kapela.js`).

## Ověřování
Server běží na http://127.0.0.1:8805/ (kořen repa, nespouštět znovu, nezastavovat). Snímky: `node tools/snimky.mjs` (nápověda v hlavičce), výstup do složky dočasných souborů, ne do repa, a snímky si opravdu prohlédni nástrojem Read. Pohyb ověřuj sérií snímků po 100 až 200 ms složenou do jednoho obrázku (`magick montage`). Kontroluj 1440×900, 1920×1080, 768×1024 a 390×844. Neotvírej okna na uživatelově obrazovce.
