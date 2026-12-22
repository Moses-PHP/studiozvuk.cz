# studiozvuk.cz v2

Nový web Studia Zvuk. Živý web (Endora) zůstává beze změny, dokud v2 není schválená.

## Rozhodnuto
- Hlavní téma je zvučení. Služby, tým a kontakt platí jako na v1.
- Originální landing page postavená na animacích, logo a ikony překreslené do křivek a rozhýbané.
- Hosting GitHub Pages (veřejné repo). DNS domény přepnout až po schválení v2.
- Fotky a portfolio dodá Studio Zvuk.

## Složky
- `v1/` – kopie živého webu z 22. 12. 2026, neupravovat.
- `navrhy/` – styly k výběru: `kabel`, `zvukovka`, `svetla`, `pisek`, `znacky` (pohyby loga a ikon).
- `navrhy/sdilene.js` – logo a ikony jako osy tahů + tloušťka čáry, společné pro všechny styly.

## Zbývá
1. Vybrat styl (nebo kombinaci) a pohyb loga.
2. Dostat fotky, videa a seznam akcí.
3. Postavit v2 v kořeni repa, fonty hostovat lokálně, doplnit popis a náhled pro sdílení.
4. Zkontrolovat na telefonu, schválit, přepnout DNS.

## Pozor
- V1 má v kontaktu text `robin@studiozvuk.cz`, ale odkaz na `info@studiozvuk.cz`. Ověřit správnou adresu.
- Při přepnutí DNS zachovat záznamy pro poštu.

Lokální náhled: `python3 -m http.server 8805 --bind 127.0.0.1` v kořeni.
