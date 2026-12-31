"""Nachrichten einlesen, ordnen und bewerten. Nur Standardbibliothek, keine KI."""
import hashlib, html, json, re, time, urllib.parse, urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path

UA = "news-portal/1.0 (personal RSS reader)"


def get(url, timeout=20, limit=6_000_000, headers=None):
    h = {"User-Agent": UA, "Accept": "*/*", "Accept-Language": "de-CH,de;q=0.9,en;q=0.6"}
    h.update(headers or {})
    with urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=timeout) as r:
        return r.read(limit)


def strip(s, n=None):
    s = html.unescape(re.sub(r"<[^>]+>", " ", html.unescape(s or "")))
    s = re.sub(r"\s+", " ", s).strip().replace("ß", "ss")
    s = re.sub(r"\s+([.,;:!?])", r"\1", s)
    if n and len(s) > n:
        cut = s[:n]
        m = re.match(r"(.*[.!?])\s", cut + " ", re.S)
        s = m.group(1) if m and len(m.group(1)) > n * 0.45 else cut.rsplit(" ", 1)[0] + " …"
    return s


def clean_title(t):
    """Rubriken und Reste entfernen, die nicht zur Schlagzeile gehören. Leer = unbrauchbar."""
    t = re.sub(r"^(?:[A-ZÄÖÜ][A-ZÄÖÜ /-]{7,}|Liveticker|Live|Video|Podcast)\s*[-–|:]\s+(?=\S)", "", t or "").strip(" -–|")
    t = re.sub(r"\s+(?:--|[-–—])\s+", "\u00a0– ", t)
    if len(t) < 14 or len(re.findall(r"[A-Za-zÀ-ÿ]", t)) < len(t) * 0.5:
        return ""
    return t


def tag(e):
    return e.tag.rsplit("}", 1)[-1].lower()


def when(s):
    if not s:
        return None
    try:
        d = parsedate_to_datetime(s)
    except Exception:
        try:
            d = datetime.fromisoformat(s.strip().replace("Z", "+00:00"))
        except Exception:
            return None
    if d.tzinfo is None:
        d = d.replace(tzinfo=timezone.utc)
    return int(d.timestamp() * 1000)


def parse_feed(raw):
    raw = raw.lstrip(b"\xef\xbb\xbf \r\n\t")
    root = ET.fromstring(raw)
    out = []
    for e in root.iter():
        if tag(e) not in ("item", "entry"):
            continue
        d = {"t": "", "d": "", "u": "", "at": None, "img": None, "src": None}
        best = 0
        for c in e.iter():
            k, txt = tag(c), (c.text or "").strip()
            if c is e:
                continue
            if k == "title" and not d["t"]:
                d["t"] = strip(txt)
            elif k in ("description", "summary", "content", "encoded") and txt:
                if k == "description" or not d["d"]:
                    d["d"] = txt
                m = re.search(r'<img[^>]+src="(https://[^"]+)"', html.unescape(txt))
                if m and not d["img"]:
                    d["img"] = m.group(1)
            elif k == "link" and not d["u"]:
                href = c.get("href") if c.get("rel", "alternate") == "alternate" else None
                d["u"] = (href or txt or "").strip()
            elif k in ("pubdate", "published", "date") and not d["at"]:
                d["at"] = when(txt)
            elif k == "updated" and not d["at"]:
                d["at"] = when(txt)
            elif k == "source" and txt:
                d["src"] = strip(txt)
            elif k == "guid" and not d["u"] and txt.startswith("https://"):
                d["u"] = txt
            if k in ("content", "thumbnail", "enclosure", "image"):
                u = c.get("url") or ""
                ty = (c.get("type") or c.get("medium") or "")
                try:
                    w = int(float(c.get("width") or 1))
                except ValueError:
                    w = 1
                if u.startswith("https://") and (ty.startswith("image") or k in ("thumbnail", "image") or re.search(r"\.(jpe?g|png|webp|avif)", u, re.I)):
                    if not d["img"] or best < w <= 1400:
                        d["img"], best = u, w
        d["d"] = strip(d["d"], 300)
        if d["t"] and d["u"].startswith("http"):
            d["u"] = re.sub(r"^http://", "https://", d["u"])
            out.append(d)
    return out


def google_url(q, days=2):
    return "https://news.google.com/rss/search?q=" + urllib.parse.quote(f"{q} when:{days}d") + "&hl=de&gl=CH&ceid=CH:de"


def norm_url(u):
    p = urllib.parse.urlsplit(u)
    q = [(k, v) for k, v in urllib.parse.parse_qsl(p.query) if not re.match(r"utm_|at_|mktcid|traffic|partner|oc$|ns_", k)]
    return urllib.parse.urlunsplit(("https", p.netloc.replace("www.", ""), p.path.rstrip("/"), urllib.parse.urlencode(q), ""))


def nid(u):
    return hashlib.sha1(norm_url(u).encode()).hexdigest()[:10]


# ---------- Ähnlichkeit ----------
STOP = set("""der die das den dem des ein eine einer eines einem einen und oder aber in im an am auf aus bei mit nach von vom zu zum zur für über unter vor
ist sind war wird werden wurde hat haben hatte nicht kein keine auch noch nur schon mehr wie was wer wo so es er sie ihr wir ich du sich dass als wenn
heute gestern neue neuer neues neuen jetzt gegen durch bis um ab laut nun kann will soll muss the a an of to in on for and is are was with as at by from it its
has have after over new says say will be who how why that this les des une est dans pour sur avec live ticker news schweiz schweizer video update""".split())


def tokens(t):
    ws = re.findall(r"[a-zäöüéèàâç0-9]{2,}", t.lower().replace("ß", "ss"))
    return {w[:7] for w in ws if w not in STOP and (len(w) > 2 or w.isdigit())}


def similar(a, b):
    if not a or not b:
        return False
    c = len(a & b)
    return c >= 3 and c / min(len(a), len(b)) >= 0.5 or c >= 2 and c / len(a | b) >= 0.6


# ---------- Bilder ----------
GROSS = [(r"(img-msp-prod\.nzz\.ch/.*width=)200(&height=)200", r"\g<1>1000\g<2>1000"), (r"(www\.srf\.ch/static/cms/images//?)320ws/", r"\g<1>1280ws/"),
         (r"(ichef\.bbci\.co\.uk/ace/standard/)240/", r"\g<1>976/"), (r"(letemps-\d+\.kxcdn\.com/photos/[\w-]+/)medium$", r"\g<1>large")]


def breite(url):
    """Breite eines Bildes in Pixeln, 0 wenn es sich nicht laden lässt."""
    b = get(url, timeout=12, limit=3_000_000)
    if b[:4] == b"\x89PNG":
        return int.from_bytes(b[16:20], "big")
    if b[:4] == b"RIFF" and b[8:12] == b"WEBP":
        if b[12:16] == b"VP8X":
            return int.from_bytes(b[24:27], "little") + 1
        if b[12:16] == b"VP8L":
            return (int.from_bytes(b[21:23], "little") & 0x3FFF) + 1
        return int.from_bytes(b[26:28], "little") & 0x3FFF
    i = 2
    while b[:2] == b"\xff\xd8" and i + 9 < len(b):
        if b[i + 1] in (0xC0, 0xC1, 0xC2):
            return int.from_bytes(b[i + 7:i + 9], "big")
        i += 2 + int.from_bytes(b[i + 2:i + 4], "big")
    return 0


def groesser(items):
    """Quellen liefern in den Feeds oft Briefmarken. Je Quelle wird einmal geprüft, ob es das Bild auch scharf gibt."""
    ok = {}
    for it in items:
        for n, (a, b) in enumerate(GROSS):
            u = re.sub(a, b, it.get("img") or "")
            if u == (it.get("img") or ""):
                continue
            if n not in ok:
                try:
                    ok[n] = breite(u) >= 500
                except Exception as e:
                    ok[n] = False
                    print("  Bildgrösse:", type(e).__name__, str(e)[:60])
                print("  Bilder gross", u.split("/")[2], ok[n])
            if ok[n]:
                it["img"] = u
            break


# ---------- Rückblicke ----------
MON = "Januar Februar März April Mai Juni Juli August September Oktober November Dezember".split()
VERGANGEN = json.loads((Path(__file__).resolve().parent.parent / "config/vergangen.json").read_text("utf-8"))
ZAHL = r"(\d{1,3}|ein|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|zwanzig|fünfzig|hundert)"
RUECK = re.compile(r"jahrestag|jahresrückblick|\brückblick|das war (das jahr )?20\d\d|\bun an après|\bans après|\banniversaire d|\bone year (on|after)\b|\byears after\b|\b(first|one-year) anniversary", re.I)
RUECK_T = re.compile(r"\b" + ZAHL + r" jahre? (nach|danach|später)\b|\bheute vor \w+ jahr", re.I)
NEUES = re.compile(r"verhaft|festgenommen|gefasst|verurteil|urteil|gefunden|aufgeklärt", re.I)


def rueckblick(it, now=None):
    """Handelt die Meldung von etwas, das schon lange vorbei ist? Gibt die Beschriftung zurück oder None."""
    text = it["t"] + " " + it.get("d", "")
    if re.search("rückblick", it["t"], re.I):
        return "Rückblick"
    at = datetime.fromtimestamp((now or it["at"]) / 1000, timezone.utc)
    for e in VERGANGEN:
        d = datetime.fromisoformat(e["datum"]).replace(tzinfo=timezone.utc)
        if (at - d).days > 14 and re.search(e["re"], text, re.I) and re.search(e["dazu"], text, re.I):
            return f"Ereignis vom {d.day}. {MON[d.month - 1]} {d.year}"
    if RUECK.search(text) or (RUECK_T.search(it["t"]) and not NEUES.search(it["t"])):
        return "Rückblick"
    return None


# ---------- Unglücke und Polizei ----------
CANT = {"AG": "AG", "ZH": "ZH", "GR": "GR", "BE": "BE", "LU": "LU", "UR": "UR", "SZ": "SZ", "OW": "OW", "NW": "NW", "GL": "GL", "ZG": "ZG", "FR": "FR", "SO": "SO",
        "BS": "BS", "BL": "BL", "SH": "SH", "AR": "AR", "AI": "AI", "SG": "SG", "TG": "TG", "TI": "TI", "VD": "VD", "VS": "VS", "NE": "NE", "GE": "GE", "JU": "JU"}
CNAME = {"aargau": "AG", "graubünden": "GR", "wallis": "VS", "tessin": "TI", "st. gallen": "SG", "thurgau": "TG", "luzern": "LU", "solothurn": "SO",
         "basel-landschaft": "BL", "basel-stadt": "BS", "schwyz": "SZ", "glarus": "GL", "freiburg": "FR", "waadt": "VD", "schaffhausen": "SH", "bern": "BE", "zürich": "ZH", "zürcher": "ZH", "aargauer": "AG", "bündner": "GR"}
NUM = {"ein": 1, "eine": 1, "einen": 1, "zwei": 2, "drei": 3, "vier": 4, "fünf": 5, "sechs": 6, "sieben": 7, "acht": 8, "neun": 9, "zehn": 10, "elf": 11, "zwölf": 12}
KINDS = [
    ("lawine", r"\blawine|schneebrett"),
    ("brand", r"\bbrand\b|brände|\bbrenn(t|en)|brannte|vollbrand|feuer (in|im|zerst)|flammen|[a-zäöü]brand\b|brandfall"),
    ("unwetter", r"unwetter|hochwasser|überschwemm|erdrutsch|murgang|felssturz|steinschlag|sturm(tief|böen|schäden)?\b|orkan|erdbeben|hagel"),
    ("unfall", r"unfall|unfälle|kollision|kollidier|verunglück|abgestürzt|absturz|überschl[aä]g|prallt|frontal|entgleis|ertrunken|verschüttet|selbstunfall|angefahren|erfasst"),
    ("verkehr", r"(piste|pass|strasse|autobahn|bahnlinie|bahnstrecke|strecke|tunnel|gotthard|\ba\d{1,2}\b)[^.]{0,60}(gesperrt|sperrung|unterbrochen)|(gesperrt|sperrung|unterbruch)[^.]{0,60}(piste|pass|strasse|autobahn|bahn|strecke|tunnel|\ba\d{1,2}\b)"),
    ("polizei", r"polizei|verhaft|festgenommen|raubüberfall|tötungsdelikt|messer|schüsse|schuss|erschoss|einbrecher|einbruch|vermisst|fahndung|drogen|betrug|leiche|überfall|täter|zeugenaufruf"),
]
CLOSED = re.compile(KINDS[4][1])
DEADW = re.compile(r"\btote[rsn]?\b|todesopfer|tödlich|gestorben|\bstirbt\b|\bstarb(en)?\b|\bsterben\b|ums leben|getötet|verstorben|\btot\b (aufgefunden|geborgen|gefunden)|\btot\b|leiche")
NODEAD = re.compile(r"(keine?n?|ohne|nicht) (\w+ )?(tote|todesopfer|tödlich)|todesursache unklar|totalschaden|nicht lebensgefähr")
FOREIGN = re.compile(r"deutschland|österreich|italien|frankreich|spanien|usa|ukrain|russland|iran|israel|türkei|china|japan|indien|\bnrw\b|münchen|berlin|london|paris|leverkusen|belgrad|gaza|kashmir|griechenland|brasilien|mexiko|thailand|polen|südtirol|tirol|vorarlberg|bayern|baden-württemberg|niederlande|belgien|dänemark|schweden|england|schottland|grossbritannien|hessen|sachsen|saarland|rheinland|brandenburg|thüringen|hamburg|bremen|holstein|frankfurt|stuttgart", re.I)


def canton(text):
    m = re.search(r"\b([A-ZÄÖÜ][\wäöüéèâ.\-]+(?: (?:am|an der|bei|im) [A-ZÄÖÜ][\wäöü]+)?)[ ,]+\(?(" + "|".join(CANT) + r")\b", text)
    if m and m.group(1).lower() not in ("kanton", "kantonspolizei", "kapo"):
        return m.group(1) + ", " + m.group(2), m.group(2)
    m = re.search(r"\b(?:Kanton|Kantonspolizei|Kapo) (" + "|".join(CANT) + r")\b", text)
    if m:
        return "Kanton " + m.group(1), m.group(1)
    low = text.lower()
    for k, c in CNAME.items():
        if re.search(r"\b" + re.escape(k) + r"\b", low):
            return "Kanton " + c, c
    return None, None


def deaths(text):
    low = text.lower()
    clean = NODEAD.sub(" ", low)
    if not DEADW.search(clean):
        return None
    n = 0
    for m in re.finditer(r"\b(\d{1,5}|" + "|".join(NUM) + r")\s+(?:\w+\s+){0,1}?(tote[rsn]?|todesopfer|menschen (?:sterben|starben|kamen ums)|personen (?:sterben|starben|kamen ums)|leichen)\b", clean):
        v = m.group(1)
        n = max(n, int(v) if v.isdigit() else NUM[v])
    return n or 1


def incident(it):
    """Unglück oder Polizeimeldung in der Schweiz? Gibt kind, place, canton, dead, closed oder None zurück."""
    text = it["t"] + ". " + it.get("d", "")
    low = text.lower()
    place, ct = canton(text)
    if not ct and slug_ct(it):
        ct = slug_ct(it)
        place = "Kanton " + ct
    if not ct and not it.get("police"):
        return None
    if it.get("lang", "de") != "de" or it.get("s") in ("DIE ZEIT", "Bild", "Spiegel", "WELT", "FAZ") or re.search(r"neus?ten? (polizei)?meldungen", low):
        return None
    if not ct and FOREIGN.search(it.get("d", "")[:140]):
        return None
    if FOREIGN.search(it["t"]) and not re.search(r"\b(" + "|".join(CANT) + r")\b", it["t"]):
        return None
    if it.get("cat") == "sport" or it.get("rb"):
        return None
    kind = next((k for k, rx in KINDS if re.search(rx, low)), None)
    if not kind:
        return None
    return {"kind": kind, "place": place, "ct": ct, "dead": deaths(text), "closed": bool(CLOSED.search(low))}


SERIOUS = re.compile(r"tötungsdelikt|schüsse|erschoss|messer(attacke|stich|angriff)|geisel|raubüberfall|bombe|explosion|evakuier|grossbrand|vollbrand|grosseinsatz|amok|leiche|terror|entführ|schwer verletzt|lebensgefähr")
WORLD = re.compile(r"erdbeben|anschlag|attentat|terror|krieg|invasion|rakete|atom|tsunami|flugzeugabsturz|putsch|staatsstreich|tritt zurück|rücktritt|gestorben|ist tot|\btote\b|ausnahmezustand|earthquake|attack|killed|\bdead\b|dies\b|resigns|missile|explosion|crash|coup|invades|evacuat|bundesrat|notenbank|leitzins|zinsentscheid")
SCANDAL = re.compile(r"skandal|madoff|klage gegen|busse gegen|affäre|geldwäsch|korrupt|betrugs|betrug\b|veruntreu|datenleck|\bleak|hackerangriff|cyberangriff|insider|busse von|millionenbusse|strafverfahren|razzia|ermittl|finma|anklage|sanktion|bestech|untersuchungshaft|scandal|fraud|launder|bribe|data breach")
JB = re.compile(r"julius b(ä|ae)r", re.I)
ECON = re.compile(r"börse|aktie|smi\b|dax\b|nasdaq|wall street|zins|inflation|snb|ezb|\bfed\b|franken|dollar|euro\b|konjunktur|bip\b|quartalszahlen|gewinn(warnung|einbruch)|umsatz|bank\b|banken|ubs|nestl|novartis|roche|stocks?|markets?|shares|economy|tariff|zoll|zölle|ölpreis|bitcoin", re.I)
ZH = re.compile(r"zürich|zürcher|winterthur|aargau|\bbaden\b|zurzach|gebenstorf|brugg|wettingen|aarau|kloten|dietikon|uster|\b(ZH|AG)\b")
SPORT = re.compile(r"fussball|eishockey|\bnati\b|super league|national league|champions league|\btor(e|schütze)\b|trainer|skirennen|slalom|abfahrt|riesenslalom|tennis|formel 1|olympi|weltcup|spengler|barça|barcelona|zsc|hcd\b|hc davos|playoff|derby|handball|odermatt|premier league", re.I)
SWISS = re.compile(r"schweiz|bundesrat|nationalrat|ständerat|bern\b|basel|luzern|genf|lausanne|st\. gallen|sbb|kanton|gemeinde|volksabstimmung|initiative|svp|\bsp\b|fdp|grüne|mitte-", re.I)
CHORT = re.compile(r"\b(schweiz(er(in|innen|ische[nrs]?)?)?|bundesrat|nationalrat|ständerat|basel|luzern|genf|lausanne|winterthur|sbb|wallis(er)?|suisse|valais)\b", re.I)
TEAMS = {"FC Barcelona": r"\bbarça\b|\bbarcelona\b|\bbarca\b", "HC Davos": r"hc davos|\bhcd\b", "ZSC Lions": r"\bzsc\b|zsc lions", "EHC Kloten": r"ehc kloten|\bkloten\b.*(eishockey|spiel|sieg|tor|playoff|trainer|liga)"}
JUNK = re.compile(r"horoskop|^statistiken \||gewinnspiel|zu gewinnen|bildstrecke|kreditkarte beantragen|rabatt|gutschein|prospekt|wettquoten|sudoku|kreuzworträtsel|anzeige:|sponsored|black friday|aktie kaufen oder|kursziel|deals?\b.*prozent", re.I)


AUFRUF = re.compile(r"möchte wissen|sagt? (es )?uns|erzählt? uns|schreibt? uns|schickt? uns|verrat(e|et)? uns|community|umfrage|stimm(e|t)? ab|\bmach(t|e)? mit\b|(wie|was|wo|wer) \w+ (ihr|du) .*\?", re.I)


def slug_ct(it):
    """20 Minuten schreibt den Kanton oft nur in die Adresse, zum Beispiel /story/ibach-sz-nach-…"""
    m = re.search(r"20min\.ch/story/[a-z]+(?:-[a-z]+)?-(ag|zh|gr|lu|ur|sz|ow|nw|gl|zg|bs|bl|sh|sg|tg|ti|vd|vs)-", it.get("u") or "")
    return m.group(1).upper() if m else None


def category(it):
    c, text = it["cat"], it["t"] + " " + it.get("d", "")
    if str(it.get("rb")).startswith("Ereignis"):
        return next(e["cat"] for e in VERGANGEN if re.search(e["re"], text, re.I))
    if c == "sport" or (c == "auto" and SPORT.search(it["t"])):
        return "sport"
    if (JB.search(it["t"]) or re.search(r"bank|konzern|firma|manager|ceo|bundesrat|krypto|milliard|million", text, re.I)) and SCANDAL.search(it["t"].lower()):
        return "skandale"
    if JB.search(it["t"]):
        return "wirtschaft"
    if c == "skandale":
        return "wirtschaft"
    if c in ("schweiz", "auto") and not canton(text)[1] and not slug_ct(it) and FOREIGN.search(it["t"] + it.get("d", "")[:140]) and not SWISS.search(it["t"]):
        return "welt"
    if c == "welt" and not FOREIGN.search(it["t"]) and (slug_ct(it) or (it.get("lang", "de") == "de" and canton(it["t"])[1]) or CHORT.search(it["t"])):
        c = "schweiz"
    if c in ("schweiz", "auto") and ZH.search(it["t"]):
        return "zuerich"
    if c != "auto":
        return c
    if ECON.search(it["t"]):
        return "wirtschaft"
    if SWISS.search(text) or slug_ct(it) or canton(it["t"])[1] or (re.search(r"\bA\d{1,2}\b|autobahn|gotthard", it["t"], re.I) and not FOREIGN.search(text)):
        return "schweiz"
    return "welt"


def teams(it):
    low = (it["t"] + " " + it.get("d", "")).lower()
    return [k for k, rx in TEAMS.items() if re.search(rx, low)]


RANK = ["SRF", "SRF Sport", "NZZ", "Tages-Anzeiger", "Aargauer Zeitung", "Polizeiticker", "Polizei.news", "Südostschweiz", "20 Minuten", "Reuters", "AP", "BBC", "Financial Times", "Bloomberg", "New York Times", "Le Temps"]


def rank(s):
    return RANK.index(s) if s in RANK else 50


def cluster(items):
    """Gleiche Ereignisse aus mehreren Quellen zu einer Meldung zusammenfassen."""
    items = sorted(items, key=lambda x: (rank(x["s"]), -(x["at"] or 0)))
    groups = []
    for it in items:
        tk = tokens(it["t"])
        for g in groups:
            if abs(g["at0"] - it["at"]) < 36 * 3600e3 and similar(tk, g["tk"]):
                g["m"].append(it)
                break
        else:
            groups.append({"tk": tk, "at0": it["at"], "m": [it]})
    out = []
    for g in groups:
        m = g["m"]
        # deutschsprachige Hauptquelle mit Text und Bild bevorzugen
        p = dict(min(m, key=lambda x: (x.get("lang", "de") != "de", not x.get("d"), rank(x["s"]))))
        if not p.get("img"):
            p["img"] = next((x["img"] for x in m if x.get("img")), None)
        seen, also = {p["s"]}, []
        for x in m:
            if x["s"] not in seen:
                seen.add(x["s"])
                also.append({"s": x["s"], "u": x["u"]})
        p["also"], p["n"] = also[:6], len(seen)
        p["first"] = min(x["at"] for x in m)
        p["at"] = max(x["at"] for x in m if x["s"] == p["s"])
        p["police"] = any(x.get("police") for x in m)
        p["top"] = any(x.get("top") for x in m)
        out.append(p)
    return out


def importance(it):
    low = (it["t"] + " " + it.get("d", "")).lower()
    ticker = re.search(r"neus?ten? (polizei)?meldungen|jahresrückblick|rückblick", low)
    v = 1 + (0 if ticker else min(3, (it["n"] - 1) * 0.8)) + (0.6 if it.get("top") else 0)
    if it.get("inc"):
        i = it["inc"]
        v += (1.5 if i["dead"] else 0) + (0.5 if i["closed"] else 0) + (0.7 if SERIOUS.search(low) else 0)
    if WORLD.search(it["t"].lower()):
        v += 0.9
    if it["cat"] == "skandale":
        v += 0.8
    if JB.search(it["t"]):
        v += 1.2
    return max(1, min(2 if it.get("rb") or AUFRUF.search(it["t"]) else 5, round(v)))


def alert_kind(it):
    """Regeln für Eilmeldungen. Gibt den Mitteilungstyp zurück oder None."""
    low = (it["t"] + " " + it.get("d", "")).lower()
    i = it.get("inc")
    if it["cat"] == "sport" or it.get("rb") or JUNK.search(it["t"]):
        return None
    if i and i["ct"]:
        if i["dead"] and (DEADW.search(it["t"].lower()) or any(re.search(rx, it["t"].lower()) for _, rx in KINDS) or SERIOUS.search(it["t"].lower())) and i["kind"] in ("lawine", "brand", "unwetter", "unfall", "polizei") and not re.search(r"urteil|prozess|gericht|rückblick|vor \w+ jahren|jahrestag|statistik", low):
            return "unglueck"
        if i["closed"] and i["kind"] in ("lawine", "brand", "unwetter", "unfall", "verkehr") and not re.search(r"baustelle|sanierung|fahrplan|wintersperre|bauarbeiten", low):
            return "unglueck"
        if i["ct"] in ("AG", "ZH", "GR") and SERIOUS.search(low) and not re.search(r"urteil|prozess|gericht", low):
            return "polizei"
    if JB.search(it["t"]) and (SCANDAL.search(low) or it["n"] >= 2) and not re.search(r"kursziel|analyst|rating|belässt|stuft", low):
        return "bank"
    if it["cat"] == "skandale" and it["n"] >= 3:
        return "bank"
    if it["n"] >= 4 and WORLD.search(it["t"].lower()):
        return "welt"
    return None
