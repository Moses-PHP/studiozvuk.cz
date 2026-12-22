#!/usr/bin/env python3
"""Portfolio builder for studiozvuk.cz.

Source of truth: obsah/akce.json (events, newest first).
Originals (large JPEGs, git-ignored) live in obsah/originaly/.

What it does:
  1. Makes responsive WebP sizes in foto/<name>-<width>.webp for every photo in akce.json
     that is shown and for the team portraits (TYM below). Up-to-date outputs are skipped.
  2. Renders the whole portfolio section as static HTML (works without JavaScript) between the
     markers <!-- akce:start --> and <!-- akce:end --> in index.html, with its style and script.
     An event with "zobrazit": false is skipped. With no event left nothing is rendered at all.

Usage:  python3 tools/akce.py          (from anywhere)
Needs:  ImageMagick (`magick`) with WebP support. Python standard library only.
If an original is missing but its WebP sizes already exist, the existing files are used.
"""
import html
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ORIG = ROOT / "obsah" / "originaly"
FOTO = ROOT / "foto"
SIRKY = [480, 800, 1280, 1920]          # widths of event photos
TYM = {                                  # team portraits: file -> widths
    "profilovka_robin.jpg": [360, 720, 1024],
    "profilovka_matej.jpg": [360, 720, 1024],
    "profilovka_mates.jpg": [360, 720, 1024],
}
KVALITA = 80
MESICE = ["ledna", "února", "března", "dubna", "května", "června",
          "července", "srpna", "září", "října", "listopadu", "prosince"]


def run(*args):
    return subprocess.run(args, check=True, capture_output=True, text=True).stdout.strip()


def rozmery(path):
    w, h = run("magick", "identify", "-format", "%w %h", f"{path}[0]").split()
    return int(w), int(h)


def vyrob(soubor, sirky):
    """Make the WebP sizes of one original; return (stem, widths, width, height) of the full image."""
    zdroj = ORIG / soubor
    stem = Path(soubor).stem
    if zdroj.exists():
        w, h = rozmery(zdroj)
        sirky = sorted({s for s in sirky if s < w} | {min(w, max(sirky))})
        for s in sirky:
            cil = FOTO / f"{stem}-{s}.webp"
            if cil.exists() and cil.stat().st_mtime >= zdroj.stat().st_mtime:
                continue
            print(f"  {cil.relative_to(ROOT)}")
            run("magick", str(zdroj), "-auto-orient", "-resize", f"{s}x", "-strip",
                "-quality", str(KVALITA), "-define", "webp:method=5", str(cil))
        return stem, sirky, w, h
    existujici = sorted(int(m.group(1)) for p in FOTO.glob(f"{stem}-*.webp")
                        if (m := re.fullmatch(rf"{re.escape(stem)}-(\d+)\.webp", p.name)))
    if not existujici:
        sys.exit(f"Missing original {zdroj} and no generated sizes for {stem}.")
    w, h = rozmery(FOTO / f"{stem}-{existujici[-1]}.webp")
    return stem, existujici, w, h


def srcset(stem, sirky):
    return ", ".join(f"foto/{stem}-{s}.webp {s}w" for s in sirky)


def datum_text(iso):
    r, m, d = (int(x) for x in iso.split("-"))
    return f"{d}. {MESICE[m - 1]} {r}"


def pocet_fotek(n):
    return f"{n} fotka" if n == 1 else f"{n} fotky" if 2 <= n <= 4 else f"{n} fotek"


def vsech_fotek(n):
    if n == 1:
        return "Zobrazit fotku"
    return f"Prohlédnout všech {pocet_fotek(n)}"


def zbytek(pomery, vyska, sirka):
    """True when the last justified row would be too empty: stretching it to the full width would blow the photos up.
    Mirrors flex-wrap in css/obsah.css: basis = ratio * vyska (in vw), container = sirka (in vw)."""
    rada = 0
    for p in pomery:
        rada = p * vyska if rada and rada + p * vyska > sirka else rada + p * vyska
    return 0 < rada < sirka * .6


def udalost(a):
    e = html.escape
    fotky = [vyrob(f["soubor"], SIRKY) + (f.get("alt", ""),) for f in a["fotky"]]
    polozky = []
    pomery = [w / h for _, _, w, h, _ in fotky]
    if pomery[0] >= 1.3:                      # the first landscape photo has its own row
        pomery = pomery[1:]
    tridy = "galerie" + " zbytek" * zbytek(pomery, 34, 82) + " zbytek-m" * zbytek(pomery, 46, 84)
    for i, (stem, sirky, w, h, alt) in enumerate(fotky):
        siroka = i == 0 and w / h >= 1.3
        sizes = "(max-width: 760px) 100vw, 82vw" if siroka else "(max-width: 760px) 50vw, 30vw"
        velka = sirky[-1]
        zakladni = next((s for s in sirky if s >= 800), sirky[-1])
        polozky.append(
            f'<li class="foto{" siroka" if siroka else ""}" style="--pomer:{w / h:.4f};--i:{i}">'
            f'<a href="foto/{stem}-{velka}.webp" data-srcset="{e(srcset(stem, sirky))}" data-w="{w}" data-h="{h}">'
            f'<img src="foto/{stem}-{zakladni}.webp" srcset="{e(srcset(stem, sirky))}" sizes="{sizes}" '
            f'width="{w}" height="{h}" alt="{e(alt)}" loading="lazy" decoding="async"></a></li>')
    meta = f'<time datetime="{e(a["datum"])}">{datum_text(a["datum"])}</time>'
    if a.get("misto"):
        meta += f' <span aria-hidden="true">·</span> {e(a["misto"])}'
    prvni = fotky[0]
    vse = ""
    if len(fotky) > 1:
        vse = (f'<a class="udalost-vse" href="foto/{prvni[0]}-{prvni[1][-1]}.webp" data-vse>'
               f'{vsech_fotek(len(fotky))}</a>')
    popis = f'<p class="udalost-popis">{e(a["popis"])}</p>' if a.get("popis") else ""
    return (f'<article class="udalost" id="{e(a["id"])}" aria-labelledby="{e(a["id"])}-n" data-nazev="{e(a["nazev"])}">\n'
            f'  <header class="udalost-hlava">\n'
            f'    <div class="udalost-nadpis"><p class="udalost-meta">{meta}</p><h3 id="{e(a["id"])}-n">{e(a["nazev"])}</h3></div>\n'
            f'    <div class="udalost-text">{popis}{vse}</div>\n'
            f'  </header>\n'
            f'  <ul class="{tridy}" role="list">\n    ' + "\n    ".join(polozky) + "\n  </ul>\n</article>")


def sekce(akce):
    if not akce:
        return ""
    return ('  <link rel="stylesheet" href="css/galerie.css">\n'
            '  <section id="akce" class="akce">\n'
            '    <div class="akce-hlava"><h2>Portfolio akcí</h2></div>\n'
            + "\n".join(udalost(a) for a in akce) +
            '\n  </section>\n'
            '  <script type="module" src="js/obsah.js"></script>\n')


def main():
    for soubor, sirky in TYM.items():
        vyrob(soubor, sirky)
    data = json.loads((ROOT / "obsah" / "akce.json").read_text(encoding="utf-8"))
    videt = [a for a in data["akce"] if a.get("zobrazit", True)]
    blok = sekce(videt)
    cesta = ROOT / "index.html"
    src = cesta.read_text(encoding="utf-8")
    novy, n = re.subn(r"(<!-- akce:start -->).*?(<!-- akce:end -->)",
                      lambda m: f"{m.group(1)}\n{blok}  {m.group(2)}", src, flags=re.S)
    if n != 1:
        sys.exit("index.html needs exactly one <!-- akce:start --> ... <!-- akce:end --> pair.")
    if novy != src:
        cesta.write_text(novy, encoding="utf-8")
    print(f"{len(videt)} of {len(data['akce'])} events rendered into index.html")


if __name__ == "__main__":
    main()
