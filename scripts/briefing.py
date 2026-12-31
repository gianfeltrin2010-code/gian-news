"""Briefing aus den stärksten Meldungen, regelbasiert. Drei Ausgaben pro Tag."""
import re
from datetime import datetime
import newslib as N

SLOTS = [("morgen", 6, 15, "Morgenbriefing"), ("mittag", 11, 40, "Mittagsbriefing"), ("abend", 16, 40, "Abendbriefing")]
SECT = [("schweiz", "Schweiz"), ("zuerich", "Zürich und Aargau"), ("welt", "Welt"), ("wirtschaft", "Wirtschaft und Märkte"), ("skandale", "Skandale und Leaks"), ("sport", "Sport")]
MONTH = "Januar Februar März April Mai Juni Juli August September Oktober November Dezember".split()
DAY = "Montag Dienstag Mittwoch Donnerstag Freitag Samstag Sonntag".split()

TALK = [
    ("Märkte und Wirtschaft", r"\bsmi\b|börse|leitzins|zinsentscheid|inflation|\bsnb\b|\bezb\b|\bfed\b|franken|dollar|konjunktur|quartalszahlen|nvidia|aktien",
     ["Was heisst das für Kunden, die stark in Franken oder in US-Titeln investiert sind?", "Haltet ihr das für eine kurze Bewegung oder für einen Trend?", "Worauf würdet ihr in den nächsten Wochen am meisten achten?"]),
    ("Steuern, Regulierung, Private Banking", r"steuer|finma|regulier|private banking|julius b(?:ä|ae)r|vermögensverwalt|geldwäsch|eigenkapital|too big to fail|\bubs\b|banken?\b|privatbank|sanktion|compliance",
     ["Merkt ihr davon etwas in eurer täglichen Arbeit?", "Was müssten wir einem Kunden dazu erklären können?", "Welche Abteilung betrifft das bei einer Bank zuerst?"]),
    ("Lockerer Gesprächsstoff", None, ["Habt ihr das auch gesehen, und was haltet ihr davon?", "Ist das bei euch auch ein Thema?", "Wer von euch hat das verfolgt?"]),
]


def due(now, done):
    """Neuster fälliger Slot, der heute noch fehlt. Nach drei Stunden wird nicht mehr nachgeholt."""
    m = now.hour * 60 + now.minute
    for s, h, mi, _ in reversed(SLOTS):
        if h * 60 + mi <= m < h * 60 + mi + 240:
            k = f"{now:%F}-{s}"
            return None if k in done else (s, k)
    return None


def heat(it, now):
    return it["imp"] * 2 + min(3, it["n"]) - (now - it["at"]) / 3600e3 * 0.12 + (0.6 if it.get("d") else 0) + (0.3 if it.get("img") else 0) - (2.5 if it.get("lang", "de") != "de" else 0.4 if it.get("foreign") else 0)


SPK = [(r"\bCHF\b", "Franken"), (r"\bUSD\b", "Dollar"), (r"\bEUR\b", "Euro"), (r"(\d)\s?%", r"\1 Prozent"), (r"\bMio\.?", "Millionen"), (r"\bMrd\.?", "Milliarden"), (r"\bz\. ?B\.", "zum Beispiel"),
       (r"\bSt\. ", "Sankt "), (r"\bNr\.", "Nummer"), (r"\bca\.", "zirka"), (r"\bDr\.", "Doktor"), (r"\bu\. ?a\.", "unter anderem"), (r"\bbzw\.", "beziehungsweise"), (r"&", " und "), (r"[«»„“”\"*_#|]", ""), (r"\s[–—-]\s", ", "),
       (r"(\d)['’](\d{3})", r"\1\2"), (r"\bAG\b(?=[:,.]|$)", "Aargau"), (r"\bZH\b", "Zürich"), (r"\bGR\b", "Graubünden"), (r"\bFCB\b", "F C B"), (r"\bSBB\b", "S B B"), (r"\s?\((?:[^()]*)\)", "")]


def speak(t):
    for a, b in SPK:
        t = re.sub(a, b, t)
    t = re.sub(r"\s+", " ", t).strip(" ,:;")
    t = re.sub(r"^[.!?]+\s*|(?<=[.!?])\s*\.(?=\s|$)", "", t)
    return t if not t or t[-1] in ".!?" else t + "."


def sentences(t, n=2, cap=260):
    out = ""
    for s in re.split(r"(?<=[.!?])\s+(?=[A-ZÄÖÜ«])", t or ""):
        if s.endswith("…") or len(out) + len(s) > cap or n == 0:
            break
        out += (" " if out else "") + s
        n -= 1
    return out


def markets(mk, now):
    q, out = mk.get("q", {}), []
    for s, n in (("^SSMI", "SMI"), ("^GSPC", "S&P 500"), ("^IXIC", "Nasdaq"), ("USDCHF=X", "Dollar in Franken"), ("EURCHF=X", "Euro in Franken"), ("GC=F", "Gold")):
        x = q.get(s)
        if x and x.get("prev") and now - x["time"] * 1000 < 80 * 3600e3:
            out.append({"sym": s, "n": n, "v": x["price"], "ch": x["price"] / x["prev"] - 1, "time": x["time"] * 1000})
    return out


def pct(v):
    return f"{abs(v) * 100:.1f}".replace(".", " Komma ") + " Prozent"


def talk(news, now, date):
    used, out = set(), []
    pool = sorted([i for i in news if i.get("lang", "de") == "de" and now - i["at"] < 30 * 3600e3], key=lambda i: -heat(i, now))
    for n, (lab, rx, qs) in enumerate(TALK):
        for i in pool:
            low = (i["t"] + " " + i.get("d", "")).lower()
            if i["id"] in used:
                continue
            if rx and (i["cat"] not in ("wirtschaft", "skandale", "schweiz") or not re.search(rx, low)):
                continue
            if not rx and (i.get("inc") or i["cat"] not in ("schweiz", "zuerich", "sport") or re.search(r"krieg|tote|opfer|mord|svp|\bsp\b|fdp|wahl|abstimm|initiative|missbrauch|gewalt|unfall|verletz|gestorben", low)):
                continue
            used.add(i["id"])
            out.append({"l": lab, "id": i["id"], "t": i["t"], "bg": sentences(i.get("d", ""), 2), "q": i.get("q") or qs[date.toordinal() % len(qs)], "u": i["u"], "s": i["s"]})
            break
    return out


def better(i, ki):
    """Übersetzung und Zusammenfassung einsetzen, falls vorhanden. Das Original bleibt für die Karte erhalten."""
    k = ki.get(i["id"]) or {}
    n = dict(i)
    if k.get("t") and i.get("lang", "de") != "de":
        n.update(t=k["t"], d=k.get("d", ""), lang="de", foreign=True)
    if len(k.get("s") or []) >= 2:
        n["d"] = " ".join(k["s"])
    if k.get("q"):
        n["q"] = k["q"]
    return n


def build(slot, key, news, alerts, mk, now, local, prev, ki=None):
    orig = {i["id"]: i for i in news}
    news = [better(i, ki or {}) for i in news]
    label = next(l for s, _, _, l in SLOTS if s == slot)
    span = {"morgen": 15, "mittag": 8, "abend": 13}[slot] * 3600e3
    told = {i for b in prev[:2] for s in b["sections"] for i in s["ids"]} if slot != "abend" else set()
    fresh = [i for i in news if now - i["at"] < span and i["id"] not in told]
    cards, secs = {}, []
    for k, title in SECT:
        rows = sorted([i for i in fresh if i["cat"] == k], key=lambda i: -heat(i, now))
        rows = [i for i in rows if not i.get("inc") or i["imp"] >= 3 or k == "zuerich"][: 4 if slot != "mittag" else 3]
        if rows:
            secs.append({"key": k, "title": title, "ids": [i["id"] for i in rows]})
        cards.update({i["id"]: i for i in rows})
    lage = sorted([i for i in news if i.get("inc") and i["inc"]["ct"] and now - i["at"] < 24 * 3600e3 and (i["inc"]["dead"] or i["inc"]["closed"] or i["inc"]["ct"] in ("AG", "ZH", "GR"))], key=lambda i: (-i["imp"], -i["at"]))[:6]
    cards.update({i["id"]: i for i in lage})
    order = sorted([i for i in cards.values() if i["cat"] != "sport"], key=lambda i: -heat(i, now))
    mks = markets(mk, now)
    # Vorlesetext in Abschnitten, damit die App springen kann. Nur deutsche Meldungen, sonst klingt es falsch.
    seg, spoken = [], set()
    hi = {"morgen": "Guten Morgen.", "mittag": "Hallo.", "abend": "Guten Abend."}[slot]
    seg.append({"t": label, "x": f"{hi} Es ist {DAY[local.weekday()]}, der {local.day}. {MONTH[local.month - 1]}. Hier ist dein {label}."})

    def add(i, intro=""):
        if i["id"] in spoken or i.get("lang", "de") != "de":
            return False
        spoken.add(i["id"])
        seg.append({"t": i["t"], "id": i["id"], "x": (intro + " " if intro else "") + speak(i["t"]) + " " + speak(sentences(i.get("d", ""), 2)) if i.get("d") else (intro + " " if intro else "") + speak(i["t"])})
        return True

    n = 0
    for i in order:
        if n >= (4 if slot != "mittag" else 3):
            break
        n += add(i, "Das Wichtigste zuerst." if n == 0 else "")
    for k, intro, mx in (("lage", "Aus den Polizeimeldungen.", 2), ("wirtschaft", "Zur Wirtschaft.", 2), ("skandale", "", 1), ("sport", "Und zum Sport.", 2)):
        rows = lage if k == "lage" else [cards[i] for s in secs if s["key"] == k for i in s["ids"]]
        c = 0
        for i in rows:
            if c >= mx:
                break
            c += add(i, intro if c == 0 else "")
    line = [f"{'Der ' if m['n'] in ('SMI', 'Nasdaq') else ''}{speak(m['n'])[:-1]} {'gewinnt' if m['ch'] >= 0 else 'verliert'} {pct(m['ch'])}" for m in mks[:3] if m["sym"] in ("^SSMI", "^GSPC", "^IXIC")]
    if line:
        seg.append({"t": "Börse", "x": "Ein Blick auf die Börse. " + ". ".join(line) + "."})
    seg.append({"t": "Schluss", "x": "Das war dein Überblick. Alle Quellen findest du in der App."})
    buzz = max((i for i in fresh if i["cat"] != "sport"), key=lambda i: (i["n"], i["imp"]), default=None)
    b = {"id": key, "slot": slot, "label": label, "at": now, "lead": order[0]["t"] if order else "Wenig Neues", "sections": secs, "lage": [i["id"] for i in lage],
         "buzz": buzz["id"] if buzz and buzz["n"] >= 2 else None, "markets": mks, "talk": talk(news, now, local.date()) if slot == "morgen" else [], "seg": seg, "audio": None}
    if buzz:
        cards[buzz["id"]] = buzz
    b["cards"] = [{k: i.get(k) for k in ("id", "t", "d", "u", "s", "img", "at", "cat", "lang", "n", "also", "imp", "inc", "teams")} for i in (orig[c] for c in cards)]
    return b


def run(state, news, alerts, mk, now, tz, load, save, ki=None):
    p = state / "public/briefings.json"
    bs = load(p, [])
    local = datetime.fromtimestamp(now / 1000, tz)
    d = due(local, {b["id"] for b in bs})
    if not bs and not d:  # Allererster Start: sofort ein Briefing, damit die App nicht leer ist
        d = ("abend" if local.hour >= 16 or local.hour < 5 else "mittag" if local.hour >= 11 else "morgen",) * 1
        d = (d[0], f"{local:%F}-{d[0]}")
    if not d or len(news) < 8:
        return None
    b = build(d[0], d[1], news, alerts, mk, now, local, bs, ki)
    bs = [b] + bs[:20]
    save(p, bs)
    save(state / "speech.json", {"id": b["id"], "seg": b["seg"]})
    return b["id"]
