# studiozvuk.cz v2

Landing page Studia Zvuk (zvučení a svícení akcí). Čisté HTML, CSS a ES moduly, bez knihoven a bez buildu. Stav a co chybí: `PLAN.md`. Příběh stránky, pravidla a rozhraní modulů: `docs/KONTRAKT.md`, číst před každou úpravou.

## Spuštění
- `python3 -m http.server 8805 --bind 127.0.0.1` v kořeni, pak http://127.0.0.1:8805/ (moduly nefungují přes `file://`).
- `?ladeni` v adrese otevře panel pro doladění pohybu kabelu. Hodnoty zkopírovat do `js/pohyb.js`.

## Struktura
- `index.html`, `404.html` – obsah; portfolio mezi značkami `akce:start` a `akce:end` je vygenerované, teď prázdné.
- `js/hlavni.js` – jediná smyčka, `js/show.js` – společný stav a události. Moduly: `kabel` (+ `pohyb`, `aparatura`), `stage` (pódium na canvasu), `pulty` (zvuk a světla), `zvuk` (přehrávání), `stanice` (mikrofon, kamera a světla u kontaktu v provozu), `obsah` (galerie), `tvary` (křivky loga).
- `css/` – jeden soubor na modul, barvy a křivky v `zaklad.css`.
- `audio/` – `kapela.js` je vestavěná kapela, `mix.json` popisuje vlastní nahrávku.
- `v1/` (kopie starého webu) a `navrhy/` (studie stylů) neměnit.

## Časté úpravy
- **Nová akce:** fotky do `obsah/originaly/` (není v gitu), záznam do `obsah/akce.json`, `python3 tools/akce.py` (potřebuje ImageMagick). Commitnout `obsah/akce.json`, `foto/` i `index.html`. Akce se `"zobrazit": false` se přeskočí; bez viditelné akce zmizí celé portfolio (stav od 22. 12. 2026).
- **Vlastní stopy:** postup v `docs/STOPY.md`, `tools/stopy.py <složka> --bpm … --od t… --takty 8`. Zpět na vestavěnou kapelu: `--vestavena`.
- **Telefon:** v `index.html` je na více místech, v úvodu, v sekci `#zvucime` (jen telefon), u tlačítka v kontaktu i v atributu `data-cislo`; také v JSON-LD.
- **Logo a ikony:** `node tools/ikony.mjs` vygeneruje favicony a náhled pro sdílení.

## Pravidla
- Viditelné texty česky a věcně, bez sloganů; nic nevymýšlet (akce, reference, čísla). Kód, komentáře a commity anglicky.
- Relativní cesty a nic z cizích serverů. Výjimka je `404.html`, ten má cesty od kořene domény.
- V animačním kroku nečíst layout, odezvy počítat z `dt`, mimo obrazovku nekreslit. Žádné blikání nad 3× za sekundu.
- Musí fungovat `prefers-reduced-motion`, klávesnice, telefon od 360 px a čitelnost bez JavaScriptu.
- Živý web běží jinde (Endora). Push a přepnutí DNS jen po výslovném souhlasu.

## Kontrola
- `node tools/snimky.mjs <url> <prefix> <šířka> <výška> <kroky>` udělá snímky v neviditelném Chromiu a vypíše chyby. Velikosti 1440×900, 1920×1080, 768×1024, 390×844; pohyb kontrolovat sérií snímků, dolů i nahoru. Výstup mimo repo.
