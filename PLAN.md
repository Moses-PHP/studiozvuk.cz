# studiozvuk.cz v2

Nový web Studia Zvuk. Živý web (Endora) zůstává beze změny, dokud v2 není schválená.

## Rozhodnuto
- Hlavní téma je zvučení. Služby, tým a kontakt platí jako na v1.
- Styl: **Kabel + Zvukovka**. Kabel z loga vede celou stránkou a zapojí pódium, které návštěvník ovládá zvukovým a světelným pultem.
- Hosting GitHub Pages (veřejné repo). DNS domény přepnout až po schválení v2.
- Fotky, portfolio a stopy pro mix dodá Studio Zvuk.

## Hotovo (22. 12. 2026)
- Celá stránka: logo psané jedním tahem, kabel, aparatura, mikrofon, kamera, tým, na závěr pódium s oběma pulty a kontakt, 404.
- Pohotovost a start kapely: odklepání, tma, naplno i s publikem. Mikrofon pustí jen zpěv, kamera ukazuje živé pódium, závěr ve světlech z pultu.
- Vestavěná syntetická kapela, než přijdou vlastní stopy; nástroj a návod pro vlastní stopy (`docs/STOPY.md`).
- Portfolio je připravené, ale od 22. 12. vypnuté: jediná akce z roku 2024 je zastaralá. Vrátí se přidáním akce do `obsah/akce.json`.
- Panel na doladění pohybu kabelu (`?ladeni`).
- Projito v Chromiu v sedmi velikostech od 360 px a na telefonu na šířku. Firefox a WebKit prošly jen před poslední revizí, projít znovu.

## Čeká na Studio Zvuk
1. Projít stránku a doladit animace, hlavně start kapely a tmavý závěr stránky.
2. Poslechnout vestavěnou kapelu, hlavně syntetický zpěv; dodat vlastní stopy.
3. Fotky a seznam akcí do portfolia, případně videa. Zkontrolovat popisky stávajících fotek.
4. E-mail je `robin@studiozvuk.cz` (potvrzeno 22. 12. 2026; `info@` v odkazu na V1 byla chyba). Texty nových sekcí uživatel 22. 12. prozatím schválil.

## Před spuštěním
1. Zkouška na skutečném iPhonu a Androidu: plynulost, zvuk po prvním kliknutí, přepínač tichého režimu, příchozí hovor.
2. Odebrat `noindex` v `index.html` (v `404.html` zůstává).
3. Pushnout na GitHub, zapnout Pages, přidat soubor `CNAME` s doménou.
4. Přepnout DNS a zachovat záznamy pro poštu.

Lokální náhled a úpravy: `CLAUDE.md`.
