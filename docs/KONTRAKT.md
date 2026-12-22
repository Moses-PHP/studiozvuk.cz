# studiozvuk.cz v2: zadání a rozhraní

Landing page Studia Zvuk (zvučení a svícení akcí; Robin Klose, Matěj Trojan, Matyáš Prorok). Uživatel vybral kombinaci stylů **Kabel** (`navrhy/kabel.html`) a **Zvukovka** (`navrhy/zvukovka.html`). Oba si před prací prohlédni v běhu i v kódu: jsou schválený směr, nová verze je má překonat, ne nahradit něčím jiným.

## Příběh stránky
1. **Úvod** na žluté: logo se napíše jedním tahem a noha písmene K pokračuje jako tlustý černý kabel s jackem na konci. Kabel vede scrollování.
2. **Stage**: kabel se zapojí do stageboxu u pódia (`data-zdirka="stage"`) a teprve tím pódium dostane proud: nakreslí se portál, naskočí aparatura a rozsvítí se světla. `#podium` je přilepené nahoře (`position: sticky`) a pod ním běžným scrollováním projede nejdřív **zvukový pult**, pak **světelný pult**. Oba ovládají totéž pódium. Žádné přebírání scrollu.
3. Ze světelného pultu (`data-zdirka="vystup"`) vyjede kabel dál přes akce, nakreslí mikrofon (nahráváme), kameru (natáčíme), projde kolem týmu a zapojí se do tlačítka s telefonem.

## Pravidla
- Čisté HTML/CSS/ES moduly, bez knihoven a build kroku. Hosting GitHub Pages i v podsložce, proto jen relativní cesty. Žádné cizí servery za běhu (fonty lokálně).
- Česky vše viditelné, kód a komentáře anglicky; názvy identifikátorů z tohoto dokumentu dodržuj. Texty věcné, bez sloganů, nic nevymýšlet (reference, čísla, akce, vybavení).
- Barvy a křivky jen z `css/zaklad.css` (nové tokeny tam nepřidávej, řekni si o ně v závěrečné zprávě). Písmo Titillium Web. Bez neonových září, bez blur filtrů, bez verzálek s prostrkáním.
- Kresba: stejná rodina jako logo, tj. jednolitá tlustá čára, kulaté konce a rohy.
- Pohyb musí být hladký a navazovat: nic nenaskočí skokem, plynulé odezvy počítat z `dt` (rámcově nezávislé), CSS přechody jen přes transform/opacity. V animačním kroku nečíst layout. Cíl 60 fps i na středním telefonu; mimo obrazovku se nekreslí.
- `prefers-reduced-motion`: vše je nakreslené a čitelné v klidovém stavu, ovládání dál funguje.
- Žádné blikání rychlejší než 3× za sekundu (WCAG 2.3.1), ani při podržení nebo opakovaném klikání na blinder.
- Bez zvuku, dokud uživatel neklikne. Ovládací prvky mají popisky, klávesnici, viditelný fokus a cíle aspoň 44 px. Šířky 360 až 1920 px bez vodorovného posunu.
- Bez JavaScriptu je stránka čitelná a telefon klikací.
- Každý mění jen své soubory (níže). Nic necommituj ani nepushuj, pokud to nemáš v zadání. `v1/` a `navrhy/` neměnit.

## Moduly
`js/hlavni.js` má jedinou smyčku `requestAnimationFrame`. Každý modul exportuje `init({ klid })` (klid = MediaQueryList reduced motion) a vrací `{ tik(t, dt) }` v sekundách. Stav sdílí `js/show.js` (přečti si ho, jsou v něm všechna pole a události). Tvary loga a ikon jsou v `js/tvary.js` (`SZ`).

| Modul | Soubory | Čte | Zapisuje |
|---|---|---|---|
| Kabel | `js/kabel.js`, `js/pohyb.js`, `css/kabel.css` | DOM: `#logo`, `[data-zdirka]`, `[data-stanice]` | `show.zapojeno` + událost `zapojeno` |
| Zvuk | `js/zvuk.js`, `audio/*`, `tools/stopy.py`, `docs/STOPY.md` | `fader`, `mute`, událost `hrat` | `hraje`, `bpm`, `doby`, `doba`, `puls`, `uroven`, událost `hraje` |
| Pódium | `js/stage.js`, `css/stage.css` | vše | nic |
| Pulty | `js/pulty.js`, `css/pulty.css` | `uroven`, `hraje` | `fader`, `mute`, `svetla`, událost `hrat`, `zmena` |
| Obsah | `index.html`, `css/obsah.css`, `css/pismo.css`, `pismo/*`, `foto/*`, `obsah/*`, `js/obsah.js`, `404.html` | | |

Zdířky: `<i class="zdirka" data-zdirka="stage">` vykreslí Pódium (stagebox u levé nebo pravé paty pódia, dobře viditelný při příjezdu sekce; je to součást sticky pódia, kabel k ní míří podle polohy v okamžiku, kdy sekce dojede), `vystup` vykreslí Pulty na spodní hraně světelného pultu, `kontakt` je v `index.html`. Vzhled zdířky definuje `css/kabel.css`. Než ostatní moduly dodají své části, použij vlastní zkušební stránku mimo repo; chybějící prvky musí modul bez chyby přeskočit.

Stopy: `audio/mix.json` popisuje vlastní nahrávku. Když v něm stopy nejsou, hraje vestavěný syntetický podklad (dnešní smyčka ze Zvukovky, vylepšená).

## Ověřování
Server běží na http://127.0.0.1:8805/ (kořen repa, nespouštět znovu, nezastavovat). Snímky: `node tools/snimky.mjs` (nápověda v hlavičce), výstup do složky dočasných souborů, ne do repa, a snímky si opravdu prohlédni nástrojem Read. Pohyb ověřuj sérií snímků po 100 až 200 ms složenou do jednoho obrázku (`magick montage`). Kontroluj 1440×900, 1920×1080, 768×1024 a 390×844. Neotvírej okna na uživatelově obrazovce.
