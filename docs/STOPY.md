# Vlastní stopy do mixpultu na webu

Mixpult na webu má čtyři kanály: **Bicí, Basa, Kytara, Zpěv**. Dokud nedodáte vlastní nahrávku, hraje v nich vestavěná kapela. Stačí jedna smyčka na 8 taktů, z každého nástroje jedna stopa.

## 1. Vyberte úsek
- Celé takty, ideálně **8 taktů** (podle tempa 12 až 20 s), kde hrají všichni čtyři. Refrén funguje nejlíp.
- Skladba musí být nahraná **na metronom a v jednom tempu**, jinak smyčka nebude navazovat.
- Úsek musí začínat na první dobu: web před něj přidá čtyři údery paliček.
- Konec úseku má přirozeně přecházet na jeho začátek. Vyzkoušíte v DAW se zapnutým opakováním.

## 2. Exportujte stopy (REAPER)
1. Rozdělte nástroje do čtyř složek nebo sběrnic a pojmenujte je `bici`, `basa`, `kytara`, `zpev`. Klávesy a další nástroje dejte ke kytaře.
2. Nechte na nich efekty, hlasitosti i panoramu z mixu. **Vypněte efekty na masteru**, export stop přes něj stejně nejde.
3. Označte tyto čtyři stopy a otevřete *File → Render*:
   - Source: **Stems (selected tracks)**, Bounds: **Entire project**
   - File name: `$track`, Channels: **Stereo**
   - Format: **WAV, 24 bit**, Sample rate 48000
4. Vypněte normalizaci. Hlasitosti srovná nástroj všem stopám stejně, takže poměry z mixu zůstanou.

V jiném DAW platí totéž: všechny stopy od začátku projektu a stejně dlouhé. Stop může být i víc (`kick.wav`, `snare.wav`, `overhead.wav`), do kanálu se sečtou. Páry `L` a `R` exportujte radši jako jednu stereo stopu.

## 3. Spusťte nástroj
Potřebuje Python 3 a ffmpeg. Úsek od 17. taktu na 8 taktů, tempo 120:

```
tools/stopy.py ~/export --bpm 120 --od t17 --takty 8 --nazev "Název" --autor "Kapela"
```

| Volba | K čemu je |
|---|---|
| `--od`, `--do` | hranice smyčky: takt `t17`, čas `1:02.5` nebo sekundy `62.5`; `--do t25` končí začátkem 25. taktu |
| `--takty` | délka v taktech, výchozí 8 |
| `--bici a.wav b.wav` | ruční zařazení, když název nestačí (také `--basa`, `--kytara`, `--zpev`) |
| `--vynechat x.wav` | soubor ze složky nepoužít |
| `--dob-v-taktu 3` | jiný takt než čtyřčtvrťový |
| `--dozvuk` | soubory obsahují jen smyčku a po ní dozvuk; ten se přimíchá na její začátek |
| `--nanecisto` | jen ukáže, co kam patří |
| `--vestavena` | smaže nahrávku a vrátí vestavěnou kapelu |

Nástroj vystřihne přesné takty, ošetří spoj, srovná hlasitost, spočítá pohyb pódia a zapíše `audio/*.mp3` a `audio/mix.json`. Nakonec vypíše, kolik si návštěvník stáhne; 8 taktů je zhruba 1 MB.

## 4. Zkontrolujte a nahrajte
Otevřete web na místním serveru, pusťte kapelu a nechte smyčku projít aspoň dvakrát. Pak nahrajte celou složku `audio/`.

## Práva
Stopy jsou na webu **veřejně ke stažení**, a to každý nástroj zvlášť. Potřebujete souhlas autorů skladby i všech, kdo na nahrávce hrají a zpívají. Cizí skladbu ani cover bez svolení nepoužívejte; u autorů zastupovaných OSA je potřeba vyřešit i licenci pro web.
