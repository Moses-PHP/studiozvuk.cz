# studiozvuk.cz v2: zadání a rozhraní

Landing page Studia Zvuk (zvučení a svícení akcí; Robin Klose, Matěj Trojan, Matyáš Prorok). Uživatel vybral kombinaci stylů **Kabel** (`navrhy/kabel.html`) a **Zvukovka** (`navrhy/zvukovka.html`). Obě studie jsou schválený směr. Tento dokument popisuje skutečný stav po spojení modulů a první revizi (22. 12. 2026).

## Příběh stránky
1. **Úvod** na žluté: logo se napíše jedním tahem a noha písmene K pokračuje jako tlustý černý kabel s jackem na konci. Kabel vede scrollování.
2. **Zvučíme** (`#zvucime`): kabel jedním tahem obkreslí dvě bedny. Otočná hlava na nich se probudí a posvítí na nadpis (na telefonu, kde je nadpis pod kresbou, svítí do stran), po celém obkreslení se rozhýbou i membrány. Nic se tu neovládá, je to hlavní činnost řečená hned na začátku. Na telefonu je pod textem ještě jeden odkaz na zavolání, další je až v kontaktu.
3. **Portfolio** (`#akce`) je od 22. 12. 2026 vypnuté, jediná akce je stará. Jakmile bude v `obsah/akce.json` viditelná akce, vloží sem `tools/akce.py` celou sekci a kabel pojede po její pravé straně. Fotky akcí se rozsvítí, když je konektor míjí.
4. Kabel nakreslí mikrofon (nahráváme), kameru (natáčíme) a sjede vlevo podél týmu. Mikrofon umí pustit jen zpěv, kamera na displeji ukazuje živé pódium, a to i dřív, než do něj kabel dorazí (pódium samo zůstává zhasnuté).
5. **Stage** je závěr stránky. Čeká ve tmě s výzvou „Zapojte pódium“. Kabel se zapojí do stageboxu u pódia (`data-zdirka="stage"`) a teprve tím pódium dostane proud: nakreslí se portál, naskočí aparatura a rozsvítí se světla. `#podium` je přilepené nahoře (`position: sticky`) a pod ním běžným scrollováním projede nejdřív **zvukový pult**, pak **světelný pult**. Zvukový pult na místě chvíli počká (`.pult-draha`, délka `--pobyt`), aby se zapojení, rozsvícení i první pohled na tahače vešly do jedné zastávky. Oba ovládají totéž pódium. Než návštěvník pustí kapelu, je pódium v pohotovosti: kapela stojí, světla na půl, ukazatele na nule. „Pustit kapelu“ začne čtyřmi údery paliček se světly na bubeníkovi, na poslední dobu je tma a na první dobu naskočí všechno naráz. Kdo zmáčkne „Pustit kapelu“ ještě u tmavého pódia, tím ho zároveň zapojí a odpočítání začne až po závěrečném zásahu. Žádné přebírání scrollu. Výšku pódia určuje jediná proměnná `--podium` na `.stage` (`css/stage.css`) a každý pult vyplní přesně zbytek obrazovky (`100svh - --podium`). Zapnutí skončí jedním plným zásahem: všechna světla, činely a ruce publika nahoru. Z úvodu sem vede odkaz „Zkusit si to za pultem“.
6. Ze světelného pultu (`data-zdirka="vystup"`) vede krátký druhý kabel rovnou do tlačítka s telefonem. Po zapojení se tlačítko rozsvítí doběla a od podlahy vyjedou světla v barvách z pultu.
7. Hraje-li kapela, běží po celém kabelu světelné značky v rytmu a do stageboxu dorazí na dobu, i když ještě není zapojený; hladina mikrofonu sleduje zpěv. Dokud nehraje, projede kabelem jednou za čas klidná značka a mikrofon na ni zareaguje. Kde není na obrazovce žádné tlačítko „Pustit kapelu“, je dole uprostřed kulaté tlačítko pro zastavení (`.pu-stop`).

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
`js/hlavni.js` má jedinou smyčku `requestAnimationFrame`. Každý modul exportuje `init({ klid })` (klid = MediaQueryList reduced motion) a vrací `{ tik(t, dt) }` v sekundách. Stav sdílí `js/show.js` (přečti si ho, jsou v něm všechna pole a události). Tvary loga a ikon jsou v `js/tvary.js` (`SZ`). Když jeden modul při startu spadne, ostatní běží dál. `js/obsah.js` a `css/galerie.css` (galerie, odkrývání) vkládá do stránky `tools/akce.py` jen spolu s portfoliem.

| Modul | Soubory | Čte | Zapisuje |
|---|---|---|---|
| Kabel | `js/kabel.js`, `js/aparatura.js`, `js/pohyb.js`, `css/kabel.css` | DOM: `#logo`, `[data-zdirka]`, `[data-stanice]` | `show.zapojeno` + události `zapojeno` a `kontakt`, třída `stoji` na `.stanice`; čte `hrat` od pultů |
| Zvuk | `js/zvuk.js`, `audio/*`, `tools/stopy.py`, `docs/STOPY.md` | `fader`, `mute`, událost `hrat` | `hraje`, `bpm`, `doby`, `doba`, `puls`, `uroven`, `odpocet`, událost `hraje` |
| Pódium | `js/stage.js`, `css/stage.css` | vše | `naplno` + událost `naplno` |
| Pulty | `js/pulty.js`, `css/pulty.css` | `uroven`, `hraje`, `skladba` ze `zvuk.js` | `fader`, `mute`, `svetla`, událost `hrat`, `zmena` |
| Stanice | `js/stanice.js` (styly v `css/obsah.css`) | `hraje`, `svetla`, `kamera` ze `stage.js`, události `kontakt`, `zmena` | `solo`, `kamera`, událost `hrat` |
| Obsah | `index.html`, `css/obsah.css`, `css/galerie.css`, `css/pismo.css`, `pismo/*`, `foto/*`, `obsah/*`, `js/obsah.js`, `404.html` | | |

Zdířky: `<i class="zdirka" data-zdirka="stage">` vykreslí Pódium (stagebox u levé paty pódia, součást sticky pódia; konec kabelu proto kreslí vlastní SVG uvnitř `#podium`), `vystup` vykreslí Pulty na spodní hraně světelného pultu, `kontakt` je v `index.html`. Vzhled zdířky definuje `css/kabel.css`. Chybějící prvky musí modul bez chyby přeskočit.

## Na co navazují ostatní moduly
- **Pruhy pro kabel:** `--pas-l` a `--pas-r` v `css/obsah.css` jsou okraje sekcí. Kabel jede vlevo podél týmu (a vpravo podél akcí, až budou); na telefonu má na své straně širší pruh `--lano`. Trasu si měří z DOM, po změně rozložení se přepočítá sám, ale odstup od textu je potřeba zkontrolovat (aspoň 6 px).
- **Dva kabely:** první (`cestaA`) vede od loga přes všechny stanice do stageboxu, druhý (`cestaB`) z pultu do telefonu. Všechny stanice jsou na prvním a každá je nepovinná.
- **Aparatura (`#zvucime`):** `js/aparatura.js` dodává trasu (`trasa`), kresbu (`kresba`) a pohyb (`zivot`), volá je `kabel.js`. Kabel obkreslí bedny zprava i zleva podle toho, odkud přijede, a vždy odjede vlevo dolů. Hlava se rozsvítí už ve chvíli, kdy se kabel pod ní vrací (`svit`), na telefonu hned po jejím nakreslení, jinak by svítila až za okrajem obrazovky; je-li sama pod spodním okrajem obrazovky, má zavřeno, nad horním drží první polohu; membrány jedou až po celém obkreslení. Paprsek je samostatný prvek `.apa-kuzel` se `z-index:-2`, sekce ho ořízne a její `::after` ho u horního okraje rozpustí do žluté, takže nikdy nesahá do úvodu. Proto `.zvucime` ani `.stanice` nesmí tvořit vlastní vrstvu (žádný `z-index`, `transform`, `isolation`). `c.predstih` pouští konektor na obrazovce níž, stejně i u kamery vedle textu.
- **Kamera a mikrofon:** části stanic se objevují podle délky kabelu (`at` ve funkcích `mikrofon` a `kamera`), časování přechodů je v `css/kabel.css` (`.kab-*`). „Přepnout záběr“ je vidět, až když je na displeji obraz.
- **Kontakt:** nadpis i řádky jsou zarovnané s číslem, aby nad zdířkou zůstal volný pruh pro kabel shora. Kontakt s patičkou vyplní přesně jednu obrazovku; `--pata` musí odpovídat výšce `.paticka`. Do šířky 1400 px, do výšky 880 px a na výšku jsou světla od podlahy tlumenější, protože se kříží přímo za bílým textem (kontrast aspoň 4,5 : 1 i s nejsvětlejšími barvami).
- **Publikum:** každý poslouchá jeden nástroj. Zvedá ruce, když ho v mixu slyší nebo když na něj míří světlo. Vyrovnaný mix se světly v provozu vystřelí na začátku taktu papírky, znovu až po rozladění a novém srovnání. Žádné skóre ani hlášky.
- **Dotyk na pultech:** prst drží jen čepička tahače (`.pu-cap`) a terč (`.pu-uchop`), jinde svislý tah posouvá stránku.
- **Pojistka:** stojí-li pódium 4 s nahoře a kabel nedorazil, zapne se samo.
- **`show.uroven`** nástrojů je za tahačem a mutem, ale před hlavním tahačem; `uroven.hlavni` je součet za ním. Bez zvuku jsou úrovně nulové.
- **Odpočítání:** `show.hraje` platí už od prvního úderu, `show.odpocet` jde ze 4 na 0 a smyčka začne na nule. Pod 80 BPM se odklepává dvakrát rychleji. `hrat` s `{ hned: true }` odpočítání vynechá a začne u prvního zpěvu.
- **`show.solo`** přebije tahače i mute, na pultu se neukazuje; zruší se samo, když mikrofon zmizí z obrazovky nebo hudba skončí.
- **Pohotovost světel:** jakmile návštěvník sáhne na světelný pult, svítí pódium naplno i bez kapely.
- **Kamera:** když je na obrazovce, `show.kamera` nechá pódium kreslit mimo obrazovku v tempu videa. Na jejím displeji leží `<canvas>` přesně nad displejem z `kabel.js` (rozměry na obou místech držet stejné).
- **Konektor** se drží trasy oběma konci a nikdy nevyjede z obrazovky. V zatáčkách vedle textu a ve stanicích se natáčí s předstihem, aby hrotem nepřejel nadpis. Kdyby i tak měl zasáhnout do textu, opře se (`vyhni`, odstup `ODSTUP`) a u textu se nevyhazuje ze zatáček (`mimo`). Po skoku přes několik obrazovek startuje těsně za okrajem (`skok`).
- **`show.zapojeno`** se nastaví jednou a nevrací se. Po načtení uprostřed stránky je pódium hned zapnuté.
- **`show.naplno`** platí od závěrečného zásahu zapnutí (asi 1,6 s po zapojení, `TEMPO` v `js/stage.js`). Tlačítka pultů posílají `hrat` s `{ pult: true, pockej }`, přehrávání počká na slib `pockej`.
- **Výpočet vestavěné kapely** se spustí jen v klidu (`pripravVKlidu`), ne během zapínání ani při posouvání. První obraz pódia se nakreslí předem, dokud stránka stojí.
- **Návrat:** pozici při opuštění stránky ukládá `js/hlavni.js`, Zpět a Vpřed uvnitř stránky řídí prohlížeč. Odkazy na `#…` berou s sebou i fokus. Po otočení telefonu se vrátí pult, který byl vidět.
- **`hraje`** nese `{ hraje, nacita, chyba }`. `hrat` se musí vyslat synchronně uvnitř kliknutí.
- **Omezení blikání** je dvojí: v pultu (blinder nejvýš jednou za 0,55 s, blackout za 0,25 s) a znovu v pódiu (`Omezovac`).
- **Kvalita pódia:** na pomalém zařízení se plátno samo kreslí v menším rozlišení a jednou zkusí návrat.
- **Ladění pohybu kabelu:** `?ladeni` otevře panel, výsledné hodnoty patří do objektu v `js/pohyb.js`.

Stopy: `audio/mix.json` popisuje vlastní nahrávku. Když v něm stopy nejsou, hraje vestavěný syntetický podklad (`audio/kapela.js`).

## Ověřování
Server běží na http://127.0.0.1:8805/ (kořen repa, nespouštět znovu, nezastavovat). Snímky: `node tools/snimky.mjs` (nápověda v hlavičce), výstup do složky dočasných souborů, ne do repa, a snímky si opravdu prohlédni nástrojem Read. Pohyb ověřuj sérií snímků po 100 až 200 ms složenou do jednoho obrázku (`magick montage`). Kontroluj 1440×900, 1920×1080, 768×1024 a 390×844. Neotvírej okna na uživatelově obrazovce.
