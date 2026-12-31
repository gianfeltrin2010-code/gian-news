"""Ein Lauf: Nachrichten, Videos und Kurse holen, Briefing bauen, Eilmeldungen vormerken.
Aufruf: python update.py <state-ordner>. Braucht keine KI und keine Zusatzpakete."""
import json, os, re, sys, time, urllib.parse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).parent))
import newslib as N
import briefing as B

ROOT = Path(__file__).parents[1]
TZ = ZoneInfo("Europe/Zurich")
NOW = int(time.time() * 1000)
H = 3600_000
BLOCK = {"KarloBag.eu", "TIKR.com", "Invezz", "Bild Sportwetten", "SportNews.bz", "Transfermarkt", "www.kicker.ch", "https://www.kicker.ch/", "Google News"}


def load(p, d):
    try:
        return json.loads(Path(p).read_text("utf-8"))
    except Exception:
        return d


def save(p, o):
    p = Path(p)
    p.parent.mkdir(parents=True, exist_ok=True)
    tmp = p.with_suffix(".tmp")
    tmp.write_text(json.dumps(o, ensure_ascii=False, separators=(",", ":")), "utf-8")
    tmp.replace(p)


# ---------- Nachrichten ----------
def fetch_news(cfg):
    jobs = [("rss", f) for f in cfg["feeds"]] + [("gn", g) for g in cfg["google"]]

    def run(job):
        k, f = job
        name = f.get("s") or "Google News"
        url = f["u"] if k == "rss" else N.google_url(f["q"])
        try:
            rows = N.parse_feed(N.get(url))
        except Exception as e:
            return {"s": name, "u": url, "ok": False, "err": f"{type(e).__name__}: {str(e)[:80]}"}, []
        out = []
        for r in rows[: 60 if k == "rss" else 30]:
            src = f.get("s")
            if k == "gn":
                r["t"] = re.sub(r"\s+[-–|]\s+[^-–|]{2,40}$", "", r["t"])
                src = src or r["src"] or "Google News"
                if r["t"].strip(" -–") == src:
                    continue
                r["d"] = ""
            r["t"] = N.clean_title(re.sub(r"\s+[-–|]\s+" + re.escape(src) + "$", "", r["t"]))
            if k == "gn" and not f.get("s") and (src in BLOCK or re.search(r"[^\x00-\u024f’–]", src)):
                continue
            at = r["at"]
            if not at or at > NOW + H or NOW - at > 48 * H or len(r["t"]) < 12 or N.JUNK.search(r["t"]):
                continue
            it = {"id": N.nid(r["u"]), "t": r["t"], "d": r["d"], "u": r["u"], "s": src, "img": r["img"], "at": min(at, NOW),
                  "cat": f["cat"], "lang": f.get("lang", "de")}
            for x in ("police", "top"):
                if f.get(x):
                    it[x] = True
            out.append(it)
        return {"s": name, "u": url, "ok": True, "n": len(out)}, out

    def run_google(job):  # nacheinander und mit Pause, sonst lehnt Google Anfragen ab
        r = run(job)
        if not r[0]["ok"] and "429" in r[0]["err"]:
            time.sleep(5)
            r = run(job)
        time.sleep(0.5)
        return r

    n = len(cfg["feeds"])
    with ThreadPoolExecutor(12) as ex, ThreadPoolExecutor(2) as gx:
        a, b = ex.map(run, jobs[:n]), gx.map(run_google, jobs[n:])
        res = list(a) + list(b)
    diag = [r[0] for r in res]
    seen, items = set(), []
    for _, rows in res:
        for it in rows:
            key = (it["s"], re.sub(r"\W+", "", it["t"].lower())[:80])
            if it["id"] in seen or key in seen:
                continue
            seen.update((it["id"], key))
            items.append(it)
    return diag, items


def shape(items):
    for it in items:
        it["cat0"] = it["cat"]
    cl = N.cluster(items)
    for it in cl:
        it["inc"] = N.incident(it)
        it["cat"] = N.category(it)
        it["imp"] = N.importance(it)
        it["teams"] = N.teams(it)
        for k in ("cat0", "top", "police"):
            it.pop(k, None)
    cl.sort(key=lambda x: -x["at"])
    return cl


# ---------- Videos ----------
def fetch_reels(cfg, old):
    def run(v):
        try:
            import xml.etree.ElementTree as ET
            root = ET.fromstring(N.get("https://www.youtube.com/feeds/videos.xml?playlist_id=UUSH" + v["id"]))
        except Exception as e:
            return {"s": v["s"], "ok": False, "err": str(e)[:80]}, []
        out = []
        for e in root.iter("{http://www.w3.org/2005/Atom}entry"):
            vid = e.findtext("{http://www.youtube.com/xml/schemas/2015}videoId") or ""
            t = N.strip(e.findtext("{http://www.w3.org/2005/Atom}title"))
            at = N.when(e.findtext("{http://www.w3.org/2005/Atom}published"))
            if not re.fullmatch(r"[\w-]{11}", vid) or not at or NOW - at > 10 * 24 * H:
                continue
            t = re.sub(r"\s*#\w+", "", t).strip(" |") or t
            t = re.sub(r"\s*\|\s*(SRF \w+|FT|NZZ|BBC News|Reuters|AP|" + re.escape(v["s"]) + r")\s*$", "", t) or t
            it = {"id": vid, "t": t, "s": v["s"], "at": at, "cat": v["cat"], "lang": v.get("lang", "de"), "d": ""}
            it["teams"] = N.teams(it)
            out.append(it)
        return {"s": v["s"], "ok": True, "n": len(out)}, out

    with ThreadPoolExecutor(6) as ex:
        res = list(ex.map(run, cfg["videos"]))
    ok = {r[0]["s"] for r in res if r[0]["ok"]}
    items = [i for _, r in res for i in r] + [i for i in old if i["s"] not in ok and NOW - i["at"] < 10 * 24 * H]
    items.sort(key=lambda x: -x["at"])
    return [r[0] for r in res], items


# ---------- Kurse ----------
def quote(r):
    """Kurs, Vortag und Jahresverlauf aus einer Yahoo-Antwort lesen."""
    m = r["meta"]
    ts, cl = r.get("timestamp") or [], (r["indicators"]["quote"][0].get("close") or [])
    pts = [(int(t // 86400), c) for t, c in zip(ts, cl) if c]
    price, ccy, f = m["regularMarketPrice"], m.get("currency") or "", 1
    if ccy == "GBp":
        ccy, f = "GBP", 0.01
    day = int(m["regularMarketTime"] // 86400)
    prev = next((c for d, c in reversed(pts) if d < day), None) or m.get("chartPreviousClose")
    dig = lambda x: float(f"{x * f:.6g}")
    return {"price": dig(price), "prev": dig(prev) if prev else None, "ccy": ccy, "time": m["regularMarketTime"], "exch": m.get("fullExchangeName") or ""}, \
        [[d for d, _ in pts], [dig(c) for _, c in pts]]


def quotes(syms):
    """Bis zu 15 Titel pro Anfrage. Gibt ({sym: (kurs, verlauf)}, {sym: fehler}) zurück."""
    got, err = {}, "keine Antwort"
    alias = {"ROG.SW": "ROP.SW"}
    for host in ("query1", "query2"):
        try:
            j = json.loads(N.get(f"https://{host}.finance.yahoo.com/v7/finance/spark?symbols={urllib.parse.quote(','.join(syms))}&range=1y&interval=1d", timeout=20))
            for r in j["spark"]["result"]:
                try:
                    got[r["symbol"]] = quote(r["response"][0])
                except Exception as e:
                    err = f"{type(e).__name__}: {str(e)[:60]}"
            break
        except Exception as e:
            err = f"{type(e).__name__}: {str(e)[:60]}"
            time.sleep(1)
    for s in [s for s in syms if s not in got][:4]:  # einzelne Ausfälle direkt nachfragen
        for name in filter(None, (s, alias.get(s))):
            try:
                j = json.loads(N.get(f"https://query1.finance.yahoo.com/v8/finance/chart/{urllib.parse.quote(name)}?range=1y&interval=1d", timeout=15))
                got[s] = quote(j["chart"]["result"][0])
                break
            except Exception as e:
                err = f"{type(e).__name__}: {str(e)[:60]}"
    return got, {s: err for s in syms if s not in got}


def fetch_market(cfg, state, extra):
    mk, hist = load(state / "public/market.json", {}), load(state / "public/hist.json", {})
    q = mk.get("q", {})
    now = datetime.now(TZ)
    # Börsenzeiten: tagsüber jeden Lauf, sonst alle drei Stunden
    is_open = now.weekday() < 5 and 8 <= now.hour <= 22
    if q and NOW - mk.get("at", 0) < (12 * 60_000 if is_open else 3 * H) and not extra - set(q):
        return mk, None
    syms = [s["sym"] for s in cfg["symbols"]] + [i["sym"] for i in cfg["indices"]] + [c + "CHF=X" for c in cfg["fx"]] + sorted(extra)
    syms = list(dict.fromkeys(syms))
    errs = {}

    with ThreadPoolExecutor(3) as ex:
        for got, bad in ex.map(quotes, [syms[i:i + 15] for i in range(0, len(syms), 15)]):
            errs.update(bad)
            for s, r in got.items():
                q[s] = r[0]
                if len(r[1][0]) > 1:
                    hist[s] = r[1]
    keep = set(syms)
    q = {k: v for k, v in q.items() if k in keep}
    hist = {k: v for k, v in hist.items() if k in keep}
    if len(errs) < len(syms):
        mk = {"at": NOW, "q": q, "errs": errs}
        save(state / "public/hist.json", hist)
    else:
        mk["errs"] = errs
    save(state / "public/market.json", mk)
    return mk, errs


# ---------- Heute vor Jahren (Wikipedia) ----------
def fetch_history(state):
    d = datetime.now(TZ)
    p = state / "public/onthisday.json"
    if load(p, {}).get("day") == d.strftime("%F"):
        return
    try:
        j = json.loads(N.get(f"https://de.wikipedia.org/api/rest_v1/feed/onthisday/events/{d:%m}/{d:%d}", headers={"User-Agent": "news-portal/1.0 (personal reader)"}))
        ev = []
        for e in j.get("events", []):
            pg = next((x for x in e.get("pages", []) if x.get("extract")), None)
            if not pg:
                continue
            u = pg.get("content_urls", {}).get("desktop", {}).get("page", "")
            ev.append({"y": e.get("year"), "t": N.strip(e.get("text")), "x": N.strip(pg.get("extract"), 320), "n": pg.get("titles", {}).get("normalized", ""),
                       "u": u if u.startswith("https://") else "", "img": (pg.get("thumbnail") or {}).get("source")})
        w = re.compile(r"schweiz|bank|börse|vertrag|gründ|wirtschaft|währung|konzern|unternehmen|euro|dollar", re.I)
        ev.sort(key=lambda e: (-len(w.findall(e["t"] + e["x"])), -(e["y"] or 0)))
        save(p, {"day": d.strftime("%F"), "events": ev[:8]})
    except Exception as e:
        print("Wikipedia:", type(e).__name__, e)


# ---------- Eilmeldungen ----------
def make_alerts(news, mk, state):
    seen = load(state / "seen.json", {"ids": {}, "init": False})
    old = [a for a in load(state / "public/alerts.json", []) if NOW - a["at"] < 7 * 24 * H]
    ids, fresh = seen["ids"], []
    otk = [N.tokens(a["t"]) for a in old if NOW - a["at"] < 72 * H]
    for it in sorted(news, key=lambda x: (-x["imp"], -x["at"])):
        k = N.alert_kind(it)
        if not k or it["id"] in ids or NOW - it["at"] > (6 * H if seen["init"] else 24 * H):
            continue
        tk = N.tokens(it["t"])
        place = (it.get("inc") or {}).get("place")
        dup = any(N.similar(tk, o) for o in otk) or (place and place[:6] != "Kanton" and any((a.get("inc") or {}).get("place") == place and NOW - a["at"] < 24 * H for a in old + fresh))
        ids[it["id"]] = NOW
        if dup:
            continue
        otk.append(tk)
        fresh.append({"id": it["id"], "t": it["t"], "d": it["d"], "u": it["u"], "s": it["s"], "at": it["at"], "k": k, "imp": it["imp"], "inc": it["inc"], "found": NOW})
    # Börseneinbruch: ab minus 3 Prozent
    for s, n in (("^SSMI", "SMI"), ("^GSPC", "S&P 500"), ("^IXIC", "Nasdaq")):
        x = mk.get("q", {}).get(s)
        if x and x.get("prev") and NOW - x["time"] * 1000 < 3 * H:
            ch = x["price"] / x["prev"] - 1
            key = f"idx-{s}-{x['time'] // 86400}"
            if ch <= -0.03 and key not in ids:
                ids[key] = NOW
                fresh.append({"id": key.replace("^", ""), "t": f"{n} fällt um {abs(ch) * 100:.1f} Prozent", "d": f"Der Index steht bei {x['price']:,.0f} Punkten.".replace(",", "'"), "u": "https://finance.yahoo.com/quote/" + urllib.parse.quote(s),
                              "s": "Yahoo Finance", "at": x["time"] * 1000, "k": "markt", "imp": 5, "inc": None, "found": NOW})
    push = [] if not seen["init"] else fresh[:3]
    alerts = sorted(old + fresh, key=lambda a: -a["at"])[:60]
    seen = {"init": True, "ids": {k: v for k, v in ids.items() if NOW - v < 10 * 24 * H}}
    save(state / "public/alerts.json", alerts)
    save(state / "seen.json", seen)
    return alerts, push


def main(state):
    state = Path(state)
    (state / "public/audio").mkdir(parents=True, exist_ok=True)
    feeds, sy = load(ROOT / "config/feeds.json", {}), load(ROOT / "config/symbols.json", {})
    diag, items = fetch_news(feeds)
    old = load(state / "public/news.json", {}).get("items", [])
    news = shape(items)
    if len(news) < 20 and old:  # Netzproblem: alten Stand behalten
        news = old
    save(state / "public/news.json", {"at": NOW, "items": news[:420]})
    vd, reels = fetch_reels(feeds, load(state / "public/reels.json", {}).get("items", []))
    save(state / "public/reels.json", {"at": NOW, "items": reels[:160]})
    extra = set(load(state / "extra.json", []))
    mk, errs = fetch_market(sy, state, extra)
    save(state / "public/symbols.json", {**sy, "extra": sorted(extra)})
    fetch_history(state)
    alerts, push = make_alerts(news, mk, state)
    new_brief = B.run(state, news, alerts, mk, NOW, TZ, load, save, load(ROOT / "ki/ki.json", {}))
    save(state / "public/status.json", {"at": NOW, "feeds": diag, "videos": vd, "market": {"at": mk.get("at"), "n": len(mk.get("q", {})), "errs": mk.get("errs", {})}})
    box = load(state / "outbox.json", {})  # Rest eines Laufs, der vor dem Versand abgebrochen ist
    late = [a for a in box.get("alerts", []) if NOW - a["found"] < 3 * H]
    save(state / "outbox.json", {"alerts": late + push, "briefing": new_brief or box.get("briefing")})
    bad = [d for d in diag + vd if not d["ok"]]
    print(f"{len(items)} Meldungen, {len(news)} nach Zusammenfassen, {len(reels)} Videos, {len(mk.get('q', {}))} Kurse, {len(push)} neue Eilmeldungen, Briefing: {new_brief}")
    for d in bad:
        print("  ohne Antwort:", d["s"], d.get("u", ""), d["err"])
    if errs:
        print("  Kurse ohne Antwort:", dict(list(errs.items())[:12]))
    if os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a") as f:
            f.write(f"speech={'1' if (state / 'speech.json').exists() else ''}\n")


if __name__ == "__main__":
    main(sys.argv[1])
