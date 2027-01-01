"""«Dein Tag»: ein Film pro Ausgabe mit Stimme, eigener Musik und Szenenplan. Läuft nach ki.py.
Aufruf: python film.py <state-ordner>. Schreibt film.json und film/*.mp3.
Termine und Depot stehen nie in dieser Datei. Die Stimme sagt nur einen neutralen Satz, die Zahlen setzt die App auf dem Gerät ein."""
import json, re, subprocess, sys, time
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import briefing as B
import newslib as N

H, SR, BPM = 3600_000, 44100, 100
BEAT = 60 / BPM
STAND = 5  # erhöhen, wenn alle Filme neu gebaut werden sollen
STIMME = "M3"
TRAUER = re.compile(r"erschoss|erschiess|ermord|umgebracht|erstochen|enthaupt|\btot\b|\btote[nr]?\b|tödlich|getötet|gestorben|sterben|stirbt|starb|verletzt|opfer|leiche|missbrauch|messer|schuss|anschlag|krieg|vermisst|todes", re.I)


BILD = [("lawine", r"lawine|schneebrett|verschüttet"), ("feuer", r"brand(s|es)?\b|brände|feuer(?!werk)|flammen|brannte|explosion"), ("zug", r"\bzug\b|\bzüge|sbb|bahnhof|gleis|bahnstrecke|\bbahn\b|s-bahn"),
        ("flug", r"flugzeug|flughafen|airline|\bswiss\b|absturz|pilot|\brega\b"), ("unfall", r"unfall|kollision|kollidier|lenker|autobahn|\bauto\b|\bbus\b|reisebus|lastwagen|überschl"),
        ("krieg", r"krieg|ukraine|russland|gaza|israel|iran|waffenruhe|rakete|drohne|armee|militär|gefangene|truppen|nato"), ("wetter", r"sturm|unwetter|regen|hochwasser|gewitter|orkan|schneefall|kälte|hitze|wetter|erdbeben"),
        ("gericht", r"gericht|urteil|verurteilt|prozess|klage|richter|anklage"), ("polizei", r"polizei|täter|festgenommen|verhaft|überfall|einbruch|diebstahl|messer|schuss|schüsse|angriff|unbekannte|warfen|mord|tötung"),
        ("wahl", r"\bwahl|wähl|abstimm|initiative|referendum|urne"), ("technik", r"\bki\b|künstliche intelligenz|hacker|cyber|daten|software|roboter|chip|nvidia|openai|google|microsoft|\bapp\b"),
        ("geld", r"bank|\bsnb\b|zins|franken|dollar|milliard|million|steuer|geld|vermögen|bitcoin|krypto|gold\b"), ("politik", r"bundesrat|parlament|minister|präsident|regierung|nationalrat|ständerat|gemeinderat|partei|\bsvp\b|\bfdp\b|trump|zoll|zölle"),
        ("medizin", r"spital|arzt|ärzt|krank|virus|impf|medizin|patient|pharma|novartis|roche"), ("energie", r"strom|energie|solar|wind|atomkraft|klima"), ("feier", r"silvester|neujahr|feuerwerk|\bfest\b|feiern|jubiläum"),
        ("essen", r"restaurant|koch|essen\b|beiz|gastro|lebensmittel|wein\b|käse"), ("tier", r"tier|hund|katze|wolf|kuh|kühe|bär\b|pferd|zoo"), ("schule", r"schule|schüler|lehrer|lehrling|student|universität"),
        ("buehne", r"musik|konzert|film|schauspiel|sänger|bühne|theater|festival|serie\b|star\b"), ("trauer", r"\btot\b|gestorben|verstorben|starb|stirbt|trauer"), ("firma", r"firma|konzern|unternehmen|stellen|aktie|börse|umsatz|gewinn|fusion|hotel|industrie")]
SPORTBILD = [("hockey", r"eishockey|hockey|spengler|\bhcd\b|hc davos|davos|zsc|kloten|nhl|puck|us boys|lions"), ("fussball", r"fussball|\bfc\b|barcelona|barça|super league|champions|\bnati\b|goal|\bwm\b|premier"), ("ski", r"\bski|slalom|abfahrt|odermatt|weltcup|super-g|langlauf|tournee")]


def bild(satz, i):
    """Welche gezeichnete Szene passt? Zuerst zählt der gesprochene Satz, dann die ganze Meldung."""
    tief = i.get("t", "") + " " + i.get("d", "")
    if i["cat"] == "sport":
        return next((n for x in (satz, tief) for n, r in SPORTBILD if re.search(r, x, re.I)), "sport")
    if re.search(r"\btot\b|gestorben|verstorben|starb|stirbt|erschoss|erschiess|ermord|umgebracht|getötet|erstochen", satz, re.I) and not any(re.search(r, satz, re.I) for _, r in BILD[:7]):
        return "trauer"
    return next((n for x in (satz, tief) for n, r in BILD if re.search(r, x, re.I)), "welt" if i["cat"] == "welt" else "firma" if i["cat"] in ("wirtschaft", "skandale") else "schweiz")


def geschichte(now):
    """Finanzgeschichte des Tages: zuerst ein Ereignis mit heutigem Datum, sonst der Reihe nach. Gleiche Regel wie in der App."""
    try:
        l = json.loads((Path(__file__).parent.parent / "site/geschichte.json").read_text("utf-8"))
    except Exception:
        return None
    d = f"{now.day}.{now.month}."
    return next((g for g in l if g["d"] == d), l[(now.date() - datetime(1970, 1, 1).date()).days % len(l)])


def slot(now):
    return "abend" if now.hour >= 16 else "mittag" if now.hour >= 11 else "morgen"


def pick(news, ki, now_ms, schon=()):
    """Vier starke Themen ohne Sport, aus jedem Bereich höchstens zwei, dazu einmal Sport."""
    pool = [i for i in news if not i.get("rb") and not N.AUFRUF.search(i["t"] + " " + i.get("d", "") + " " + (ki.get(i["id"]) or {}).get("v", "")) and now_ms - i["at"] < 20 * H and (i.get("lang", "de") == "de" or (ki.get(i["id"]) or {}).get("t"))]
    pool.sort(key=lambda i: (i["id"] in schon, -B.rank(B.better(i, ki), now_ms)))  # im letzten Film Erzähltes kommt nach hinten
    per, out, seen = {}, [], []
    for i in pool:
        k = ki.get(i["id"]) or {}
        if i["cat"] == "sport" or not (len(k.get("s") or []) >= 2 or k.get("v")) or per.get(i["cat"], 0) >= 2:
            continue
        w = N.tokens(i["t"] + " " + " ".join(k.get("s") or [])[:300])
        if any(len(w & v) >= max(4, .3 * min(len(w), len(v))) for v in seen):
            continue  # dieselbe Geschichte aus anderer Quelle
        leid = bool(TRAUER.search(satz(i, k) + " " + i["t"]))
        if leid and per.get("leid", 0) >= 2:
            continue  # höchstens zwei traurige Meldungen, sonst wird der Film erdrückend
        per["leid"] = per.get("leid", 0) + leid
        seen.append(w)
        per[i["cat"]] = per.get(i["cat"], 0) + 1
        out.append(i)
        if len(out) == 4:
            break
    sp = next((i for i in pool if i["cat"] == "sport" and i.get("lang", "de") == "de" and i.get("img")), None)
    return out + ([sp] if sp else [])


TOT = re.compile(r"ums Leben|stirb|sterb|\btot\b|\bTote|tödlich|getötet|gestorben|starb|Todesopfer|Opfer|verletzt|Leiche|mort|décès|killed|dead|dies", re.I)


def alt(i, k):
    """Nennt der Satz Tote, die Schlagzeile aber nicht, erzählt er die Vorgeschichte statt der Neuigkeit."""
    x = k.get("v") or (k.get("s") or [""])[0]
    return bool(TOT.search(x)) and not TOT.search(i["t"] + " " + k.get("t", ""))


def satz(i, k):
    if alt(i, k):
        t = (k.get("t") or i["t"]).strip()
        return t if t[-1] in ".!?" else t + "."
    t = k.get("v") or (k.get("s") or [""])[0] or k.get("t") or i["t"]
    if len(t.split()) > 27:
        t = k.get("t") or i["t"]
    return t if t[-1] in ".!?" else t + "."


def plan(news, ki, q, now, now_ms, schon=()):
    rows = pick(news, ki, now_ms, schon)
    if len([i for i in rows if i["cat"] != "sport"]) < 3:
        return []
    hi = {"morgen": "Guten Morgen!", "mittag": "Hallo!", "abend": "Guten Abend!"}[slot(now)]
    sc = [{"k": "intro", "x": f"{hi} {B.DAY[now.weekday()]}, {now.day}. {B.MONTH[now.month - 1]}. Das ist dein Tag."}]
    for i in rows:
        k = ki.get(i["id"]) or {}
        x = re.sub(rf"({'|'.join(B.MONTH)}) ({now.year}|{(now - timedelta(days=60)).year})\b", r"\1", satz(i, k))
        s = {"k": "news", "c": bild(x, i), "x": x, "cat": i["cat"], "ref": i["id"], "s": i["s"]}
        if TRAUER.search(x + " " + i["t"] + " " + i.get("d", "")):
            s["still"] = 1  # bei Leid kein lustiges Murmeltier und keine Geräusche
        if k.get("z") and k.get("v") and i["cat"] != "sport" and not alt(i, k):
            s["num"] = k["z"]
        sc.append(s)
    mk = []
    for sym, n in (("^SSMI", "SMI"), ("^IXIC", "Nasdaq"), ("USDCHF=X", "Dollar")):
        x = q.get(sym) or {}
        if x.get("price") and x.get("prev") and now_ms - x["time"] * 1000 < 80 * H:
            mk.append({"n": n, "c": round((x["price"] / x["prev"] - 1) * 100, 1)})
    if mk:
        w = [f"{'der ' if m['n'] != 'Dollar' else 'der '}{m['n']} " + ("bleibt praktisch gleich" if abs(m["c"]) < .1 else f"{'steigt' if m['c'] > 0 else 'verliert'} {'um ' if m['c'] > 0 else ''}{str(abs(m['c'])).replace('.', ',')} Prozent") for m in mk[:2]]
        sc.append({"k": "boerse", "x": "Kurz zur Börse: " + ", ".join(w).replace("der SMI", "Der SMI", 1) + ".", "m": mk})
    g = geschichte(now)
    if g:
        sc.append({"k": "geschichte", "y": g["y"], "t": g["t"], "x": f"Finanzgeschichte, {g['y']}. {g['x']}"})
    sc.append({"k": "depot", "x": "So steht dein Depot.", "min": 4.8})
    sc.append({"k": "tag", "x": "Und das steht bei dir an.", "min": 6.0})
    e = "Guten Rutsch" if (now.month, now.day) == (12, 31) and now.hour >= 11 else "Schönen Abend" if now.hour >= 17 else "Bis später"
    sc.append({"k": "ende", "x": f"Das war dein Tag. {e}!", "t": e, "min": 3.6})
    return sc


def words(t):
    """Zahlen und Kürzel ausschreiben, damit die Stimme sie richtig sagt."""
    from num2words import num2words as nw
    w = lambda n, **k: nw(n, lang="de", **k)
    t = re.sub(r"(Finanzgeschichte, )(\d{4})", lambda m: m[1] + w(int(m[2]), to="year"), B.speak(t))
    t = re.sub(r"\bS ?& ?P\b", "S und P", t)
    t = re.sub(r"(\d{1,2})[:.](\d{2}) Uhr", lambda m: f"{w(int(m[1]))} Uhr" + (f" {w(int(m[2]))}" if int(m[2]) else ""), t)
    t = re.sub(r"(\d{1,2})\. (?=(?:" + "|".join(B.MONTH) + r")\b)", lambda m: w(int(m[1]), to="ordinal") + "r ", t)
    t = re.sub(r"\b([Aa]m|[Vv]om|[Zz]um|[Bb]eim|[Bb]is) (\w+)r (?=(?:" + "|".join(B.MONTH) + r")\b)", r"\1 \2n ", t)
    t = re.sub(r"(\d+):(\d+)", lambda m: f"{w(int(m[1]))} zu {w(int(m[2]))}", t)
    t = re.sub(r"(\d)[ '’](?=\d{3}\b)", r"\1", t)
    t = re.sub(r"(\d+),(\d+)", lambda m: w(int(m[1])) + " Komma " + " ".join(w(int(c)) for c in m[2]), t)
    t = re.sub(r"\b(1[5-9]\d[1-9])\b", lambda m: w(int(m[1]), to="year"), t)
    t = re.sub(r"\d+", lambda m: w(int(m[0])), t)
    t = re.sub(r"\b(SMI|SNB|EZB|USA|UBS|EU|SVP|FDP|SP|HCD|ZSC|EHC|FC|SRF|KI|DAX|ETF|AHV|ETH|SBB)\b", lambda m: " ".join(m[0]) if m[0] != "DAX" else "Dax", t)
    return t.replace("ß", "ss")


# ---- Musik: selbst gerechnet, darum frei von fremden Rechten ----
def note(m):
    return 440 * 2 ** ((m - 69) / 12)


def lp(x, f):
    """Einfacher Tiefpass über die Frequenzen"""
    F = np.fft.rfft(x)
    fr = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(F / (1 + (fr / f) ** 4) ** .5, len(x))


def add(buf, s, at, g=1.0, pan=0.0):
    a = int(at * SR)
    n = min(len(s), buf.shape[1] - a)
    if n > 0 and a >= 0:
        buf[0, a:a + n] += s[:n] * g * (1 - max(0, pan))
        buf[1, a:a + n] += s[:n] * g * (1 + min(0, pan))


def music(dur, scenes):
    """Vier Akkorde, Bass, Schlagzeug. Bei traurigen Meldungen schweigt das Schlagzeug."""
    rng = np.random.default_rng(7)
    n = int(dur * SR)
    dr, me = np.zeros((2, n)), np.zeros((2, n))
    tt = lambda d: np.arange(int(d * SR)) / SR
    t = tt(.32)
    kick = np.sin(2 * np.pi * (46 * t + 105 * (1 - np.exp(-t * 34)) / 34)) * np.exp(-t * 11)
    t = tt(.2)
    clap = np.diff(rng.standard_normal(len(t) + 1)) * (np.exp(-t * 26) + .6 * np.exp(-np.abs(t - .012) * 300))
    clap = lp(clap, 5200) * .5
    t = tt(.06)
    hat = np.diff(rng.standard_normal(len(t) + 1)) * np.exp(-t * 85) * .32
    ch = [(57, 60, 64, 67), (53, 57, 60, 64), (48, 55, 60, 64), (55, 59, 62, 67)]
    root = [45, 41, 36, 43]
    bar = 4 * BEAT
    mode = lambda at: next((s["mu"] for s in scenes if s["a"] - .02 <= at < s["b"] - .02), "voll")
    for b in range(int(dur / bar) + 1):
        c, r = ch[b % 4], root[b % 4]
        t = tt(bar + .5)
        pad = sum(np.sin(2 * np.pi * note(m) * d * t + p) for m in c for d, p in ((1, 0), (1.004, 1.1), (.5, .4))) / 12
        env = np.minimum(1, t / .35) * np.minimum(1, np.maximum(0, (bar + .5 - t) / .5))
        add(me, lp(pad, 1500) * env, b * bar, .5)
        for e in range(8):  # gezupfte Töne in Achteln
            at = b * bar + e * BEAT / 2
            m = mode(at)
            if m != "still":
                t = tt(.5)
                f = note(c[(e * 3) % 4] + 12)
                pl = (np.sin(2 * np.pi * f * t) + .35 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 9)
                add(me, pl, at, .16, .5 if e % 2 else -.5)
                add(me, pl, at + BEAT * .75, .06, -.5 if e % 2 else .5)
            if m == "voll":
                t = tt(BEAT * .46)
                f = note(r)
                bs = np.tanh(2.2 * np.sin(2 * np.pi * f * t) + .5 * np.sin(4 * np.pi * f * t)) * np.minimum(1, t / .006) * np.exp(-t * 2.4)
                add(me, bs, at, .0 if e % 2 == 0 else .3)
                add(dr, hat, at + BEAT / 4, .55, .35)
                add(dr, hat, at, .4, -.35)
        for e in range(4):
            at = b * bar + e * BEAT
            if mode(at) == "voll":
                add(dr, kick, at, .85)
                if e % 2:
                    add(dr, clap, at, .5)
    for k, s in enumerate(scenes):  # Zischen beim Szenenwechsel, Tippen beim Hochzählen
        if k:
            t = tt(.55)
            z = lp(rng.standard_normal(len(t)), 3800) * (np.sin(np.pi * t / .55) ** 3)
            add(dr, z, s["a"] - .3, .2 if s["mu"] == "still" else .34, .3 if k % 2 else -.3)
        if s.get("num") or s["k"] in ("boerse", "depot"):
            t = tt(.03)
            tick = np.sin(2 * np.pi * 2100 * t) * np.exp(-t * 160)
            for j in range(14):
                add(me, tick, s["a"] + .25 + 1.15 * (j / 14) ** 1.7, .1)
    for s in scenes:
        geraeusch(dr, s, rng)
    return dr + me


def geraeusch(b, s, rng):
    """Geräusche zur gezeichneten Szene, alle selbst gerechnet."""
    tt = lambda d: np.arange(int(d * SR)) / SR
    rau = lambda d, f: lp(rng.standard_normal(int(d * SR)), f)
    k, a, d = s.get("c") or s["k"], s["a"], s["b"] - s["a"]

    def pop(at, f=520, g=.3):
        t = tt(.12)
        add(b, np.sin(2 * np.pi * (f * t + f * 1.6 * t ** 2 * 4)) * np.exp(-t * 30), at, g)

    def ding(at, f=1320, g=.16):
        t = tt(.7)
        add(b, (np.sin(2 * np.pi * f * t) + .4 * np.sin(2 * np.pi * f * 2.76 * t)) * np.exp(-t * 7), at, g)

    def schlag(at, f=95, g=.6):
        t = tt(.2)
        add(b, np.sin(2 * np.pi * f * t) * np.exp(-t * 26) + rau(.2, 2400) * np.exp(-t * 60) * 1.4, at, g)
    if s.get("still"):
        if k in ("lawine", "wetter", "feuer"):
            t = tt(min(d, 2.6))
            add(b, rau(len(t) / SR, 420) * np.sin(np.pi * t / t[-1]) ** 2, a, .5)
        return
    if k == "intro":
        for j, f in enumerate((523, 659, 784, 1047)):
            pop(a + .3 + j * .06, f, .2)
    elif k == "polizei":
        t = tt(1.5)
        f = np.where((t * 2.2).astype(int) % 2, 585, 435)
        add(b, lp(np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)), 1500) * np.minimum(1, (1.5 - t) * 2), a + .1, .1)
    elif k == "hockey":
        schlag(a + .75, 140, .8)
        t = tt(1.4)
        add(b, rau(1.4, 1500) * np.sin(np.pi * t / 1.4) ** .7, a + 1, .3)
    elif k in ("fussball", "sport", "ski"):
        schlag(a + .5, 90, .7)
        t = tt(1.6)
        add(b, rau(1.6, 1300) * np.sin(np.pi * t / 1.6) ** .7, a + .8, .3)
    elif k == "gericht":
        schlag(a + .7, 180, .8)
        schlag(a + 1.8, 180, .6)
    elif k in ("geld", "boerse", "depot"):
        for j in range(4):
            ding(a + .3 + j * .11, 1320 * 1.122 ** j)
    elif k in ("zug", "unfall", "medizin"):
        t = tt(1.2)
        add(b, lp(np.sign(np.sin(2 * np.pi * 311 * t)) + np.sign(np.sin(2 * np.pi * 370 * t)), 900) * np.sin(np.pi * t / 1.2) ** .5, a + .2, .08)
    elif k == "feier":
        for j in range(3):
            schlag(a + .4 + j * .8, 60, .5)
    elif k == "geschichte":
        for j in range(int(d * 2)):
            t = tt(.03)
            add(b, np.sin(2 * np.pi * (1900 if j % 2 else 1500) * t) * np.exp(-t * 170), a + .2 + j * .5, .13)
    elif k == "tag":
        for j in range(3):
            pop(a + .3 + j * .28, 420 + 90 * j)
    else:
        pop(a + .35)


def vorlage():
    """Sprachvorlage: Thorsten Müller hat seine Aufnahmen für genau solche Zwecke freigegeben (Thorsten-Voice, CC0).
    Gewählt wird eine lebendige, sauber gesprochene Aufnahme. Sie bleibt im Zwischenspeicher, damit die Stimme gleich bleibt."""
    import io, urllib.parse, urllib.request
    import librosa
    ort = Path.home() / ".cache/huggingface/vorlage"
    if (ort / "text.txt").exists():
        return ort / "vorlage.wav", (ort / "text.txt").read_text("utf-8")
    api, name = "https://datasets-server.huggingface.co/", urllib.parse.quote("Thorsten-Voice/TV-44kHz-Full", safe="")
    hol = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": N.UA}), timeout=60).read()
    kand = []
    for sp in json.loads(hol(api + "splits?dataset=" + name))["splits"][:6]:
        for off in (0, 200, 900):
            try:
                rows = json.loads(hol(api + f"rows?dataset={name}&config={urllib.parse.quote(sp['config'])}&split={sp['split']}&offset={off}&length=50"))["rows"]
            except Exception as e:
                print("  Vorlage:", sp["config"], str(e)[:60])
                continue
            for r in rows:
                r = r["row"]
                au = next((v[0]["src"] for v in r.values() if isinstance(v, list) and v and isinstance(v[0], dict) and "src" in v[0]), None)
                tx = next((v for k, v in r.items() if k in ("text", "transcription", "transcript", "sentence") and isinstance(v, str)), "")
                art = " ".join(str(v) for k, v in r.items() if k in ("style", "emotion", "subset", "dataset", "quality")) + " " + sp["config"]
                if au and 80 < len(tx) < 190 and not re.search(r"anger|angry|disgust|drunk|sleepy|whisper|hessi", art + au, re.I):
                    kand.append((tx, au, art))
    gut = []
    for tx, au, art in kand[:: max(1, len(kand) // 70)]:
        try:
            roh = hol(au)
            w, sr = librosa.load(io.BytesIO(roh), sr=24000)
        except Exception:
            continue
        d = len(w) / sr
        if not 5.5 < d < 13:
            continue
        rms = librosa.feature.rms(y=w)[0]
        f = librosa.yin(w, fmin=60, fmax=300, sr=sr)
        m = min(len(f), len(rms))
        f = f[:m][rms[:m] > rms.max() * .15]
        leben, ruhe, tempo = float(np.std(12 * np.log2(f / np.median(f)))), float(20 * np.log10(np.percentile(rms, 90) / (np.percentile(rms, 5) + 1e-6))), len(tx) / d
        gut.append((min(leben, 4.5) * .6 + min(ruhe, 50) * .05 - abs(tempo - 15) * .25, tx, roh, art, (round(leben, 1), round(ruhe), round(tempo, 1), round(d, 1))))
    gut.sort(key=lambda g: -g[0])
    for g in gut[:5]:
        print("  Vorlage:", round(g[0], 2), g[4], g[3], "|", g[1])
    ort.mkdir(parents=True, exist_ok=True)
    (ort / "roh").write_bytes(gut[0][2])
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(ort / "roh"), "-ac", "1", "-ar", "44100", str(ort / "vorlage.wav")], check=True)
    (ort / "text.txt").write_text(gut[0][1], "utf-8")
    return ort / "vorlage.wav", gut[0][1]


def gehoert(ohr, w, sr, soll):
    """Gegenhören: Versteht eine Spracherkennung dasselbe, was gesagt werden sollte? 1 heisst gleich."""
    import difflib
    from scipy.signal import resample_poly
    y = resample_poly(w, 16000 // 100, sr // 100).astype(np.float32)
    ist = " ".join(x.text for x in ohr.transcribe(y, language="de", beam_size=3)[0])
    f = lambda t: re.sub(r"[^a-zäöü]", "", words(t).lower())
    return difflib.SequenceMatcher(None, f(ist), f(soll), autojunk=False).ratio(), ist.strip()


def klon():
    """Beste Stimme: VoxCPM2 (Apache 2.0) spricht mit der freigegebenen Vorlage. Jeder Satz wird gegengehört."""
    import torch
    from voxcpm import VoxCPM
    from faster_whisper import WhisperModel
    torch.set_num_threads(4)
    ref, text = vorlage()
    m = VoxCPM.from_pretrained("openbmb/VoxCPM2", load_denoiser=False, optimize=False, device="cpu")
    ohr = WhisperModel("small", device="cpu", compute_type="int8")
    sr = int(m.tts_model.sample_rate)

    def say(t):
        best = (0, None)
        for _ in range(3):
            t0 = time.time()
            w = np.asarray(m.generate(text=t, prompt_wav_path=str(ref), prompt_text=text, reference_wav_path=str(ref), cfg_value=2.0, inference_timesteps=10), dtype=np.float64).squeeze()
            q, ist = gehoert(ohr, w, sr, t)
            print(f"  {len(w) / sr:.1f} s Ton in {time.time() - t0:.0f} s, verstanden {q:.2f}: {ist}", flush=True)
            if not 6 < len(t) / (len(w) / sr) < 26:
                q -= .5
            if q > best[0]:
                best = (q, w)
            if q > .9:
                break
        if best[0] < .7:
            raise RuntimeError("Unverständlich: " + t[:50])
        return best[1], sr
    return say


def stimme():
    from supertonic import TTS
    m = TTS(auto_download=True)
    st = m.get_voice_style(voice_name=STIMME)
    sr = getattr(m, "sample_rate", SR)

    def say(t):
        w = np.asarray(m.synthesize(text=t, voice_style=st, total_steps=16, speed=1.08, lang="de")[0], dtype=np.float64).squeeze()
        return w, sr
    return say


def piper(pfad):
    from piper_tts import PiperVoice, SynthesisConfig
    v = PiperVoice.load(str(pfad))
    c = SynthesisConfig(length_scale=.96, noise_scale=.6, noise_w_scale=.75)
    return lambda t: (np.concatenate([np.frombuffer(x.audio_int16_bytes, np.int16) for x in v.synthesize(t, c)]).astype(np.float64) / 32768, v.config.sample_rate)


def trim(w, sr):
    """Stille am Rand weg, auf unsere Rate bringen, Lautstärke angleichen"""
    e = np.abs(w) > .012 * max(1e-6, np.abs(w).max()) * 2
    if e.any():
        a, b = np.argmax(e), len(w) - np.argmax(e[::-1])
        w = w[max(0, a - int(.03 * sr)): b + int(.08 * sr)]
    if sr != SR:
        from scipy.signal import resample_poly
        g = np.gcd(SR, int(sr))
        w = resample_poly(w, SR // g, int(sr) // g)
    r = np.sqrt(np.mean(w ** 2)) or 1
    return np.clip(w * (.115 / r), -.98, .98)


def build(sc, say, out):
    t, wav = 0.0, []
    for s in sc:
        w = trim(*say(words(s["x"])))
        lead = .55 if s["k"] == "intro" else .16
        need = max(lead + len(w) / SR + .42, s.pop("min", 0))
        d = np.ceil(need / BEAT - .15) * BEAT  # Schnitt immer auf dem Schlag
        s["a"], s["b"], s["v"] = round(t, 3), round(t + d, 3), round(t + lead, 3)
        s["mu"] = "still" if s.get("still") else "halb" if s["k"] in ("ende",) else "voll"
        wav.append((t + lead, w))
        t += d
    dur = t
    mus = music(dur, sc)
    voice, duck = np.zeros(mus.shape[1]), np.ones(mus.shape[1])
    for at, w in wav:
        a = int(at * SR)
        n = min(len(w), len(voice) - a)
        voice[a:a + n] += w[:n]
        duck[max(0, a - int(.08 * SR)): a + n + int(.1 * SR)] = .33
    k = int(.09 * SR)
    duck = np.convolve(np.pad(duck, k, mode="edge"), np.ones(k) / k, "same")[k:-k]
    fade = np.minimum(1, np.arange(len(voice)) / (.15 * SR)) * np.minimum(1, np.arange(len(voice))[::-1] / (1.4 * SR))
    mix = np.tanh(mus * duck * fade * .3) + voice * .62  # die Stimme bleibt unverzerrt
    raw = (np.clip(mix.T, -1, 1) * 32767).astype("<i2").tobytes()
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "s16le", "-ar", str(SR), "-ac", "2", "-i", "-", "-af", "loudnorm=I=-15:TP=-1.5:LRA=11", "-ar", "44100", "-b:a", "112k", str(out)], input=raw, check=True)
    for s in sc:
        s.pop("mu")
    return round(dur, 2)


def main(state, voices=""):
    state = Path(state)
    rd = lambda n, d: json.loads((state / n).read_text("utf-8")) if (state / n).exists() else d
    now, now_ms = datetime.now(ZoneInfo("Europe/Zurich")), int(time.time() * 1000)
    fid = f"film-{now:%Y%m%d}-{slot(now)}-{STAND}"
    da, past = rd("film.json", {}), {i["id"] for i in rd("news.json", {"items": []})["items"] if i.get("rb")}
    if str(da.get("id", "")).startswith(fid):
        if not any(x.get("ref") in past for x in da["scenes"]):
            return print("Film ist schon da")
        fid += f"-{now:%H%M}"  # der alte erzählt Vergangenes als neu: ersetzen
    sc = plan(rd("news.json", {"items": []})["items"], rd("ki.json", {}), rd("market.json", {}).get("q", {}), now, now_ms, {x.get("ref") for x in da.get("scenes", [])} - {None})
    if not sc:
        return print("Zu wenig Stoff für einen Film")
    out = state / "film"
    out.mkdir(exist_ok=True)
    import copy, signal, traceback

    def zu_lang(*_):
        raise TimeoutError("rechnet zu lange")
    signal.signal(signal.SIGALRM, zu_lang)
    for name, mk in (("VoxCPM", klon), ("Supertonic", stimme), ("Piper", lambda: piper(Path(voices) / "de_DE-thorsten-high.onnx"))):
        try:
            t0, neu = time.time(), copy.deepcopy(sc)
            signal.alarm(2700 if name == "VoxCPM" else 600)
            dur = build(neu, mk(), out / (fid + ".mp3"))
            signal.alarm(0)
            sc = neu
            print(f"Stimme {name}, {time.time() - t0:.0f} s gerechnet")
            break
        except Exception as e:
            signal.alarm(0)
            print(name, "geht nicht:", type(e).__name__, str(e)[:200])
            traceback.print_exc(limit=-4)
    else:
        return print("Kein Film")
    for f in out.glob("*"):
        if f.stem != fid:
            f.unlink()
    (state / "film.json").write_text(json.dumps({"id": fid, "at": now_ms, "dur": dur, "bpm": BPM, "audio": f"film/{fid}.mp3", "scenes": sc}, ensure_ascii=False, separators=(",", ":")), "utf-8")
    print(f"Film {fid}: {dur} s, {len(sc)} Szenen")
    for s in sc:
        print(f"  {s['a']:6.2f} {s['k']:7} {s['x']}")


if __name__ == "__main__":
    main(*sys.argv[1:3])
