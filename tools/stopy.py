#!/usr/bin/env python3
"""Prepares the crew's own stems for the website mixer: audio/*.mp3 + audio/mix.json.

Needs only Python 3 and ffmpeg. The guide for musicians is docs/STOPY.md.
  tools/stopy.py ~/export --bpm 120 --od t17 --takty 8 --nazev "Song" --autor "Band"
  tools/stopy.py --vestavena          (remove the recording, back to the built-in band)

Every exported file holds [end of the loop][loop][start of the loop]. The player cuts the loop out of the middle, so
encoder and decoder padding cannot open a gap: around the cut the material is periodic.
"""
import argparse, array, hashlib, json, math, operator, os, re, shutil, subprocess, sys, tempfile, unicodedata
from pathlib import Path

SR = 48000
KANALY = ('bici', 'basa', 'kytara', 'zpev')
NAZVY = {'bici': 'Bicí', 'basa': 'Basa', 'kytara': 'Kytara', 'zpev': 'Zpěv'}
OKRAJ = 4800            # lead-in and tail in samples, more than any codec delay
PROLNUTI = 960          # crossfade that closes the seam, 20 ms
NA_DOBU = 32            # envelope points per beat
CIL_LUFS, STROP_DB = -16.0, -1.5
PRIPONY = {'.wav', '.wave', '.aif', '.aiff', '.flac', '.w64', '.caf', '.mp3', '.m4a', '.ogg', '.opus'}
# order matters: "bass drum" is a drum and "baskytara" is a bass
SLOVA = (
    ('bici', r'bici|drum|kick|kopak|velky ?buben|buben|bubny|snare|virbl|maly ?bub|hi ?hat|hajtk|overhead|tom ?tom|cinel|cymbal|perc|perk|cajon|shaker|tambur|\b(bd|sd|sn|hh|hat|hats|oh|tom|toms|tomy|kit)\b'),
    ('basa', r'bas(?!ic)|\bsub\b'),
    ('zpev', r'zpev|vocal|vokal|\b(voc|vox|bv|bgv|lead ?v\w*)\b|hlas|sbor|choir|backing|singer'),
    ('kytara', r'kytar|guit|\b(gtr|git|gt|ac|el|egt|agt)\b|klav|piano|keys|keyb|synt|organ|varhan|housl|violin|viola|strings|smycc|cello|harmon|akord|trub|trump|sax|flet|flute|lead|riff|ukul|banjo|mandol|pad\b'),
    ('bici', r'crash|ride|beat|\broom\b'),        # words that also turn up in names of other tracks, so they come last
)
CELEK = r'\b(mix|master|mixdown|premaster|2mix|instrumental)\b'


class Chyba(Exception):
    pass


class Parser(argparse.ArgumentParser):
    def error(self, zprava):
        sys.exit(f'Chyba: zadání nerozumím ({zprava}).\nNápověda: tools/stopy.py --help, návod: docs/STOPY.md')


def cislo(text):
    try:
        return float(text.replace(',', '.'))
    except ValueError:
        raise argparse.ArgumentTypeError(f'„{text}“ není číslo') from None


def taktu(n):
    return f'{n} ' + ('takt' if n == 1 else 'takty' if n < 5 else 'taktů')


def spust(argumenty, vstup=None):
    p = subprocess.run(argumenty, input=vstup, capture_output=True)
    if p.returncode:
        zprava = p.stderr.decode('utf-8', 'replace').strip().splitlines()
        raise Chyba('ffmpeg skončil chybou: ' + (zprava[-1] if zprava else 'neznámá chyba'))
    return p


def ff(*a, vstup=None):
    return spust(['ffmpeg', '-hide_banner', '-nostdin' if vstup is None else '-nostats', '-v', 'error', *map(str, a)], vstup)


def sekundy(x):
    return f'{int(x // 60)}:{x % 60:06.3f}'


# --- which file belongs to which channel ---------------------------------------------------------------------------
def bez_hacku(s):
    s = re.sub(r'(?<=[a-z])(?=[A-Z])', ' ', s)
    s = ''.join(c for c in unicodedata.normalize('NFD', s) if not unicodedata.combining(c)).lower()
    return re.sub(r'\s+', ' ', re.sub(r'[^a-z]+', ' ', s)).strip()


def zarad(jmeno):
    s = bez_hacku(jmeno)
    return next((k for k, vzor in SLOVA if re.search(vzor, s)), 'celek' if re.search(CELEK, s) else None)


def najdi_soubory(a):
    mapa = {k: [] for k in KANALY}
    slozka = Path(a.slozka).expanduser() if a.slozka else None
    if slozka and not slozka.is_dir():
        raise Chyba(f'Složka {slozka} neexistuje.')

    def cesta(s):
        for c in ([slozka / s] if slozka else []) + [Path(s).expanduser()]:
            if c.is_file():
                return c.resolve()
        raise Chyba(f'Soubor {s} neexistuje.')
    vynechat = {cesta(x) for x in a.vynechat or []}
    for k in KANALY:
        mapa[k] = [cesta(x) for x in getattr(a, k) or []]
    pouzite = [c for v in mapa.values() for c in v]
    dvakrat = {c.name for c in pouzite if pouzite.count(c) > 1}
    if dvakrat:
        raise Chyba('Stejný soubor je zadaný víckrát: ' + ', '.join(sorted(dvakrat)))
    if slozka:
        nejasne = []
        for c in sorted(slozka.iterdir()):
            if c.suffix.lower() not in PRIPONY or c.name.startswith('.') or c.resolve() in vynechat or c.resolve() in pouzite:
                continue
            k = zarad(c.stem)
            if k == 'celek':
                print(f'  Přeskakuji {c.name}: vypadá jako celý mix.')
            elif k is None:
                nejasne.append(c.name)
            elif not getattr(a, k):                       # an explicit list replaces the guess for that channel
                mapa[k].append(c.resolve())
            else:
                print(f'  Přeskakuji {c.name}: kanál {NAZVY[k]} máte zadaný ručně.')
        if nejasne:
            raise Chyba('Podle názvu nepoznám, kam patří: ' + ', '.join(nejasne) +
                        '\nZařaďte je ručně, například --kytara "' + nejasne[0] + '", nebo je vynechte: --vynechat "' + nejasne[0] + '".')
    if not any(mapa.values()):
        raise Chyba('Nenašel jsem žádné stopy. Zadejte složku se soubory WAV, nebo soubory přes --bici, --basa, --kytara a --zpev.')
    return mapa


# --- loop region ------------------------------------------------------------------------------------------------------
def cas(text, bpm, doby_taktu):
    t = text.strip().lower().replace(',', '.')
    if m := re.fullmatch(r't(\d+)', t):                   # t17 = start of bar 17
        if not bpm:
            raise Chyba(f'Pro {text} (číslo taktu) musím znát tempo, doplňte --bpm.')
        if int(m[1]) < 1:
            raise Chyba('Takty se číslují od 1.')
        return (int(m[1]) - 1) * doby_taktu * 60 / bpm
    if m := re.fullmatch(r'(?:(\d+):)?(?:(\d+):)?(\d+(?:\.\d+)?)', t):
        h, mi = (m[1], m[2]) if m[2] is not None else (None, m[1])
        return int(h or 0) * 3600 + int(mi or 0) * 60 + float(m[3])
    raise Chyba(f'Času „{text}“ nerozumím. Napište sekundy (12.5), minuty (1:02.5) nebo takt (t17).')


def vyrez(a):
    dt = a.dob_v_taktu
    if not 1 <= dt <= 16:
        raise Chyba('--dob-v-taktu musí být od 1 do 16.')
    if a.bpm is not None and not 40 <= a.bpm <= 240:
        raise Chyba(f'Tempo {a.bpm:g} BPM je mimo rozsah 40 až 240.')
    if a.takty is not None and not 1 <= a.takty <= 64:
        raise Chyba('--takty musí být od 1 do 64.')
    od = cas(a.od, a.bpm, dt) if a.od else 0.0
    if a.do:
        do = cas(a.do, a.bpm, dt)
        if do <= od:
            raise Chyba(f'Konec smyčky ({sekundy(do)}) musí být až za začátkem ({sekundy(od)}).')
        if a.bpm:
            presne = (do - od) * a.bpm / 60 / dt
            takty = round(presne)
            if takty < 1 or abs(presne - takty) * dt * 60 / a.bpm > .06:
                raise Chyba(f'Úsek {sekundy(od)} až {sekundy(do)} má při {a.bpm:g} BPM {presne:.2f} taktu, smyčka musí mít celé takty. '
                            f'Zkontrolujte tempo, nebo zadejte jen --od a --takty.')
            if a.takty and a.takty != takty:
                raise Chyba(f'--takty {a.takty} nesedí s úsekem --od/--do, ten má {taktu(takty)}.')
            bpm = a.bpm
        elif a.takty:
            takty, bpm = a.takty, a.takty * dt * 60 / (do - od)
            if not 40 <= bpm <= 240:
                raise Chyba(f'Z úseku a počtu taktů vychází tempo {bpm:.1f} BPM, to nevypadá správně.')
        else:
            raise Chyba('K --od a --do doplňte ještě --bpm nebo --takty.')
    else:
        if not a.bpm:
            raise Chyba('Chybí tempo, doplňte --bpm (najdete ho v projektu v DAW).')
        takty, bpm = a.takty or 8, a.bpm
    delka = takty * dt * 60 / bpm
    if not 3 <= delka <= 60:
        raise Chyba(f'Smyčka by měla {delka:.1f} s. Rozumné je 10 až 35 s, povoleno 3 až 60 s; upravte --takty.')
    return round(od * SR), round(delka * SR), takty, bpm


# --- audio --------------------------------------------------------------------------------------------------------------
def sonda(c):
    p = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=channels,sample_rate:format=duration',
                        '-of', 'json', str(c)], capture_output=True)
    try:
        j = json.loads(p.stdout)
        return float(j['format']['duration']), int(j['streams'][0]['channels'])
    except (ValueError, KeyError, IndexError):
        raise Chyba(f'Soubor {c.name} nejde přečíst jako zvuk.') from None


def nacti(c, od, kolik):
    """Stereo float samples [od, od + kolik) at 48 kHz; what lies outside the file is silence."""
    pred = max(0, -od)
    f = f'aresample={SR}:resampler=swr:filter_size=64,aformat=sample_fmts=flt:channel_layouts=stereo,atrim=start_sample={max(0, od)}:end_sample={od + kolik},asetpts=N/SR/TB'
    if sonda(c)[1] == 1:                                  # keep the level of mono files, ffmpeg would lower it by 3 dB
        f = 'pan=stereo|c0=c0|c1=c0,' + f
    d = array.array('f')
    d.frombytes(ff('-i', c, '-map', '0:a:0', '-af', f, '-f', 'f32le', '-').stdout)
    v = array.array('f', bytes(8 * pred)) + d
    v.extend(array.array('f', bytes(max(0, 8 * kolik - 4 * len(v)))))
    return v[:2 * kolik]


def secti(a, b):
    return array.array('f', map(operator.add, a, b)) if a else b


def smycka(soubory, od, delka, dozvuk):
    """Sum of the files as one seamless loop of exactly `delka` samples."""
    s = None
    for c in soubory:
        s = secti(s, nacti(c, od - PROLNUTI, PROLNUTI + delka + dozvuk))
    pred, telo, ocas = s[:2 * PROLNUTI], s[2 * PROLNUTI:2 * (PROLNUTI + delka)], s[2 * (PROLNUTI + delka):]
    if dozvuk:                                            # ring-out after the end sounds over the start of the next round
        for i in range(min(len(ocas), len(telo))):
            telo[i] += ocas[i] * min(1.0, (dozvuk - i // 2) / 4800)
    else:                                                 # end of the loop glides into what was played right before its start
        z = 2 * (delka - PROLNUTI)
        for i in range(2 * PROLNUTI):
            w = .5 - .5 * math.cos(math.pi * (i // 2 + 1) / PROLNUTI)
            telo[z + i] += (pred[i] - telo[z + i]) * w
    return telo


def hlasitost(s):
    p = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', 'ebur128=peak=true',
                        '-f', 'null', '-'], input=(s + s).tobytes(), capture_output=True)      # twice, so short loops fill the gate
    t = p.stderr.decode('utf-8', 'replace')
    if p.returncode or 'Summary' not in t:
        raise Chyba('Nepodařilo se změřit hlasitost.')
    t = t[t.rindex('Summary'):]
    hodnota = lambda k: float(re.search(k + r':\s+(-?inf|-?[\d.]+)', t)[1])
    return hodnota('I'), hodnota('Peak')


def urovne(s, bodu):
    """RMS of `bodu` equal slices of an interleaved stereo loop."""
    n = len(s) // 2
    ven = []
    for b in range(bodu):
        k = s[2 * (b * n // bodu):2 * ((b + 1) * n // bodu)]
        ven.append(math.sqrt(sum(map(operator.mul, k, k)) / len(k)))
    return ven


def obalka(s, doby, bpm):
    r = urovne(s, doby * NA_DOBU)
    ref = sorted(r)[int(len(r) * .97)] or 1e-9
    v = [min(1.0, x / ref) ** .75 if x > ref * .012 else 0.0 for x in r]
    pokles = math.exp(-60 / bpm / NA_DOBU / .11)
    for i in range(2 * len(v)):                           # fast attack, soft release, twice around because it is a loop
        v[i % len(v)] = max(v[i % len(v)], v[i % len(v) - 1] * pokles)
    return [round(100 * x) if x > .015 else 0 for x in v]


def pulsy(s, doby, bpm):
    """Kick drum envelope: hits found in the low band, at least a third of a second apart so lights never exceed 3 Hz."""
    d = array.array('f')
    d.frombytes(ff('-f', 'f32le', '-ar', SR, '-ac', 2, '-i', '-', '-af', 'lowpass=f=110,lowpass=f=110', '-f', 'f32le', '-', vstup=(s + s).tobytes()).stdout)
    n = doby * NA_DOBU
    r = urovne(d[len(s):2 * len(s)], n)
    ref = sorted(r)[int(n * .98)]
    if ref < 1e-4:
        return [0] * n
    r = [min(1.0, x / ref) for x in r]
    krok = 60 / bpm / NA_DOBU
    okno = max(1, round(.05 / krok))
    narust = [r[i] - min(r[i - j] for j in range(1, okno + 1)) for i in range(n)]
    uder = sorted((i for i in range(n) if r[i] > .4 and narust[i] > .3), key=lambda i: -narust[i])
    vybrane = []
    odstup = math.ceil(.34 / krok)
    for i in uder:                                        # strongest first
        if all(min((i - j) % n, (j - i) % n) >= odstup for j in vybrane):
            vybrane.append(i)
    v = [0.0] * n
    for i in vybrane:
        sila = max(r[(i + j) % n] for j in range(okno + 1))
        for j in range(min(n, round(.9 / krok))):
            v[(i + j) % n] = max(v[(i + j) % n], sila * math.exp(-j * krok / .15))
    return [round(100 * x) if x > .015 else 0 for x in v]


def je_mono(s):
    l, p = s[0::2], s[1::2]
    stred = sum(map(operator.mul, l, l)) + sum(map(operator.mul, p, p))
    rozdil = array.array('f', map(operator.sub, l, p))
    return sum(map(operator.mul, rozdil, rozdil)) < stred * 1e-4


def zakoduj(s, zesileni, cil, kvalita):
    delka = len(s) // 2
    cely = s[2 * (delka - OKRAJ):] + s + s[:2 * OKRAJ]
    mono = je_mono(s)
    ff('-y', '-f', 'f32le', '-ar', SR, '-ac', 2, '-i', '-', '-af', f'volume={zesileni:.8f}:precision=float' + (',pan=mono|c0=.5*c0+.5*c1' if mono else ''),
       '-c:a', 'libmp3lame', '-b:a', f'{kvalita * 5 // 8 if mono else kvalita}k', '-map_metadata', '-1', '-id3v2_version', '0', '-f', 'mp3', cil, vstup=cely.tobytes())
    return mono


def zkontroluj(cil, s, jmeno):
    """Decodes the finished file and compares it with the source: position, length and peak."""
    delka = len(s) // 2
    d = array.array('f')
    d.frombytes(ff('-i', cil, '-af', 'aformat=sample_fmts=flt:channel_layouts=stereo' if sonda(cil)[1] == 2 else 'pan=stereo|c0=c0|c1=c0,aformat=sample_fmts=flt', '-f', 'f32le', '-').stdout)
    if len(d) // 2 < delka + 2 * OKRAJ:
        raise Chyba(f'Kontrola selhala: {jmeno} je po zakódování kratší, než má být.')
    # best shift around the loudest hit, its attack included
    nej = max(range(len(s)), key=lambda i: abs(s[i])) // 2
    m = min(max(nej - 2048, 0), delka - 4096)
    vzor = s[2 * m:2 * (m + 4096):2]
    usek = d[2 * (OKRAJ + m - 1200):2 * (OKRAJ + m + 1200 + 4096):2]
    soucty = [0.0]
    for x in usek:
        soucty.append(soucty[-1] + x * x)
    skore = lambda p: sum(map(operator.mul, vzor, usek[p:p + 4096])) / math.sqrt(soucty[p + 4096] - soucty[p] + 1e-9)
    posun = max(range(2401), key=skore) - 1200
    vys = d[2 * OKRAJ:2 * (OKRAJ + delka)]
    spicka = max(max(vys), -min(vys))
    if abs(posun) > 2:
        raise Chyba(f'Kontrola selhala: {jmeno} se po zakódování posunula o {posun} vzorků.')
    if spicka >= 1:
        raise Chyba(f'Kontrola selhala: {jmeno} je po zakódování přebuzená.')
    return posun, 20 * math.log10(spicka or 1e-9)


# --- main -----------------------------------------------------------------------------------------------------------------
def zapis_atomicky(cil, text):
    t = cil.with_suffix('.tmp')
    t.write_text(text, encoding='utf-8')
    os.replace(t, cil)


def hlavni():
    p = Parser(prog='stopy.py', formatter_class=argparse.RawDescriptionHelpFormatter,
                                description='Připraví vlastní stopy pro mixpult na webu. Podrobný návod je v docs/STOPY.md.',
                                epilog='Příklad:\n  tools/stopy.py ~/export --bpm 120 --od t17 --takty 8 --nazev "Název" --autor "Kapela"')
    p.add_argument('slozka', nargs='?', help='složka se soubory WAV, zařadí se podle názvu')
    for k in KANALY:
        p.add_argument('--' + k, nargs='+', metavar='SOUBOR', help=f'soubory pro kanál {NAZVY[k]} (víc souborů se sečte)')
    p.add_argument('--vynechat', nargs='+', metavar='SOUBOR', help='soubory ze složky, které se nemají použít')
    p.add_argument('--bpm', type=cislo, help='tempo skladby')
    p.add_argument('--takty', type=int, help='délka smyčky v taktech (výchozí 8)')
    p.add_argument('--od', metavar='ČAS', help='začátek smyčky: 12.5, 1:02.5 nebo t17 = 17. takt (výchozí začátek souboru)')
    p.add_argument('--do', metavar='ČAS', help='konec smyčky, stejný zápis')
    p.add_argument('--dob-v-taktu', type=int, default=4, metavar='N', help='výchozí 4, pro valčík 3')
    p.add_argument('--dozvuk', action='store_true', help='za koncem smyčky je v souborech už jen dozvuk; přimíchá se na její začátek')
    p.add_argument('--nazev', default='', help='název skladby')
    p.add_argument('--autor', default='', help='autor nebo kapela')
    p.add_argument('--kvalita', type=int, default=128, choices=(96, 112, 128, 160, 192), help='kb/s pro stereo stopu (výchozí 128)')
    p.add_argument('--nanecisto', action='store_true', help='jen ukáže, co kam patří, nic nezapíše')
    p.add_argument('--vestavena', action='store_true', help='smaže nahrané stopy a vrátí vestavěnou kapelu')
    p.add_argument('--vystup', type=Path, default=Path(__file__).resolve().parent.parent / 'audio', help=argparse.SUPPRESS)
    a = p.parse_args()

    if a.vestavena:
        zapis_atomicky(a.vystup / 'mix.json', '{ "verze": 1, "stopy": {} }\n')
        for k in KANALY:
            (a.vystup / f'{k}.mp3').unlink(missing_ok=True)
        print('Hotovo, web zase hraje vestavěnou kapelu.')
        return
    for prg in ('ffmpeg', 'ffprobe'):
        if not shutil.which(prg):
            raise Chyba(f'Chybí program {prg}. V Omarchy: omarchy pkg add ffmpeg')
    if not a.vystup.is_dir():
        raise Chyba(f'Výstupní složka {a.vystup} neexistuje.')

    print('Soubory')
    mapa = najdi_soubory(a)
    od, delka, takty, bpm = vyrez(a)
    konec = (od + delka) / SR
    for k in KANALY:
        for c in mapa[k]:
            d = sonda(c)[0]
            if d <= od / SR:
                raise Chyba(f'Soubor {c.name} má jen {sekundy(d)}, smyčka přitom začíná až v {sekundy(od / SR)}. '
                            'Exportujte všechny stopy od začátku projektu a stejně dlouhé.')
            print(f'  {NAZVY[k]:7} {c.name}' + (f'  (končí v {sekundy(d)}, zbytek smyčky bude ticho)' if d < konec - .03 else ''))
        if not mapa[k]:
            print(f'  {NAZVY[k]:7} žádný soubor, kanál bude na webu tichý')
    print(f'Smyčka\n  {sekundy(od / SR)} až {sekundy(konec)}, {taktu(takty)}, {bpm:.2f} BPM, {delka / SR:.2f} s')
    if a.nanecisto:
        return

    hotove = {}
    for k in KANALY:
        if not mapa[k]:
            continue
        hotove[k] = smycka(mapa[k], od, delka, 3 * SR if a.dozvuk else 0)
        if max(max(hotove[k]), -min(hotove[k])) < .001:
            raise Chyba(f'Stopa {NAZVY[k]} je v tomto úseku tichá. Vyberte jiný úsek (--od), nebo soubor vynechte.')
    # one gain for everything: the balance between the stems stays exactly as exported
    celek = None
    for s in hotove.values():
        celek = secti(celek, s)
    lufs, spicka = hlasitost(celek)
    spicka = max([spicka] + [hlasitost(s)[1] for s in hotove.values()])
    db = min(CIL_LUFS - lufs, STROP_DB - spicka)
    print(f'Hlasitost\n  mix {lufs:.1f} LUFS, špička {spicka:.1f} dBTP, všechny stopy stejně {db:+.1f} dB')
    if lufs + db < CIL_LUFS - 3:
        print(f'  Pozor: kvůli špičkám zůstane mix na {lufs + db:.1f} LUFS (cíl {CIL_LUFS:.0f}). Pomůže limiter na bicích už v DAW.')
    zesileni = 10 ** (db / 20)

    doby = takty * a.dob_v_taktu
    with tempfile.TemporaryDirectory(prefix='.stopy-', dir=a.vystup) as tmp:
        stopy, bajtu = {}, 0
        print('Export')
        for k, s in hotove.items():
            cil = Path(tmp) / f'{k}.mp3'
            mono = zakoduj(s, zesileni, cil, a.kvalita)
            posun, sp = zkontroluj(cil, s, NAZVY[k])
            obsah = cil.read_bytes()
            bajtu += len(obsah)
            stopy[k] = {'soubor': f'{k}.mp3?v={hashlib.sha256(obsah).hexdigest()[:8]}', 'obalka': obalka(s, doby, bpm)}
            print(f'  {k}.mp3  {len(obsah) / 1024:5.0f} kB  {"mono  " if mono else "stereo"}  špička {sp:.1f} dBFS, posun {posun} vzorků')
        mix = {'verze': 1, 'nazev': a.nazev, 'autor': a.autor, 'bpm': round(doby * 60 * SR / delka, 6), 'doby': doby, 'naDobu': NA_DOBU,
               'vzorkovani': SR, 'delka': delka, 'predstih': OKRAJ, 'dobeh': OKRAJ, 'bajtu': bajtu,
               'puls': pulsy(hotove['bici'], doby, bpm) if 'bici' in hotove else [0] * (doby * NA_DOBU), 'stopy': stopy}
        for k in KANALY:
            if k in stopy:
                os.replace(Path(tmp) / f'{k}.mp3', a.vystup / f'{k}.mp3')
        zapis_atomicky(a.vystup / 'mix.json', json.dumps(mix, ensure_ascii=False, separators=(',', ':')) + '\n')
        for k in KANALY:
            if k not in stopy:
                (a.vystup / f'{k}.mp3').unlink(missing_ok=True)
    print(f'Hotovo. Návštěvník po kliknutí stáhne {bajtu / 1e6:.2f} MB.')
    if bajtu > 3e6:
        print('  To je na mobil hodně, zkuste méně taktů nebo --kvalita 96.')
    print('Nahrávka bude na webu veřejně ke stažení, musíte k ní mít práva.')


if __name__ == '__main__':
    try:
        hlavni()
    except Chyba as e:
        sys.exit(f'Chyba: {e}')
    except KeyboardInterrupt:
        sys.exit('Přerušeno.')
