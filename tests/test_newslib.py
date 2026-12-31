import sys, pathlib, time
sys.path.insert(0, str(pathlib.Path(__file__).parents[1] / "scripts"))
from newslib import *

def mk(t, d="", cat="schweiz", s="SRF", **k):
    return {"t": t, "d": d, "cat": cat, "s": s, "u": "https://x.ch/" + nid("https://x/" + t), "at": int(time.time()*1000), "n": 1, **k}
def alert(t, d="", **k):
    i = mk(t, d, **k); i["inc"] = incident(i); i["cat"] = category(i); return alert_kind(i)

def test_deaths():
    assert deaths("Leverkusen: Wohnhaus eingestürzt, zwei Tote") == 2
    assert deaths("Baum stürzt auf Waldarbeiter, 61-Jähriger stirbt") == 1
    assert deaths("Es entstand mutmasslich Totalschaden, verletzt wurde niemand") is None
    assert deaths("Zum Glück keine Todesopfer") is None
    assert deaths("Erdbeben fordert 1200 Tote") == 1200
def test_alerts():
    assert alert("Bäretswil ZH: 61-jähriger Waldarbeiter tödlich verunglückt", police=True) == "unglueck"
    assert alert("Lawinenunfall in Samnaun GR: Zwei Personen verschüttet, 28-Jähriger verstorben") == "unglueck"
    assert alert("Aesch BL: Garagenbetrieb in Vollbrand, Hauptstrasse gesperrt", police=True) == "unglueck"
    assert alert("Berikon AG: Auffahrunfall mit alkoholisiertem Lenker", police=True) is None
    assert alert("Zürich: Feuerwerksverbot an Silvester", police=True) is None
    assert alert("Julius Bär: Finma eröffnet Verfahren", cat="wirtschaft") == "bank"
    assert alert("Julius Bär: Analyst senkt Kursziel, Finma", cat="wirtschaft") is None
    assert alert("ZSC Lions siegen in Davos", cat="sport") is None
    assert alert("Erdbeben in Japan: 40 Tote", cat="welt", n=5) == "welt"
    assert alert("Erdbeben in Japan: 40 Tote", cat="welt", n=1) is None
def test_place():
    i = incident(mk("Wohlen AG: Schopf brennt vollständig nieder", police=True))
    assert i["place"] == "Wohlen, AG" and i["kind"] == "brand" and i["dead"] is None
def test_cluster():
    a = mk("Leverkusen: Achtes Todesopfer nach Hauseinsturz geborgen", "Text", "welt")
    b = mk("Nach Hauseinsturz in Leverkusen: Achtes Todesopfer geborgen", "", "welt", "Nau", img="https://i.ch/a.jpg")
    c = mk("SNB lässt Leitzins unverändert", "", "wirtschaft", "NZZ")
    r = cluster([a, b, c]); assert len(r) == 2
    x = next(z for z in r if "Lever" in z["t"]); assert x["n"] == 2 and x["img"] and x["s"] == "SRF"
def test_category():
    assert category(mk("Zwei Tote bei Brand in Bad Zurzach AG")) == "zuerich"
    assert category(mk("UBS zahlt Busse von 125 Millionen Dollar", cat="wirtschaft")) == "skandale"
    assert category(mk("Odermatt gewinnt Abfahrt", cat="auto")) == "sport"
def test_feed():
    x = b'''<?xml version="1.0"?><rss xmlns:media="http://search.yahoo.com/mrss/"><channel><title>k</title><item><title>A &amp; B</title><link>http://a.ch/x?utm_source=1</link><description>&lt;p&gt;Hallo &lt;b&gt;Welt&lt;/b&gt;.&lt;/p&gt;</description><pubDate>Thu, 31 Dec 2026 10:00:00 +0100</pubDate><media:content url="https://a.ch/i.jpg" type="image/jpeg" width="800"/></item></channel></rss>'''
    r = parse_feed(x)[0]; assert r["t"] == "A & B" and r["d"] == "Hallo Welt." and r["img"] and r["at"] == 1798707600000 and r["u"].startswith("https")
    assert nid("https://www.a.ch/x?utm_source=1") == nid("https://a.ch/x/")
def test_rueckblick():
    j = 1798738382000  # 31. Dezember 2026
    r = lambda t, d="", **k: rueckblick({"t": t, "d": d, "at": j, **k})
    e = "Ereignis vom 1. Januar 2026"
    ticker = "In der Bar «Le Constellation» in Crans-Montana im Wallis ist es in der Neujahrsnacht zu einem verheerenden Brand gekommen. 41 Personen sind ums Leben gekommen."
    assert r("Crans-Montana: Feuerwehrkommandant von Crans-Montana tritt zurück", ticker) == e
    assert r("Crans-Montana: se souvenir, c’est rester proche") == e
    assert r("Crans-Montana: Odermatt gewinnt die Abfahrt") is None
    assert r("Brand in Bar", ticker, at=1767250000000) is None
    assert r("Ein Jahr nach der Tragödie: So geht es den Familien") == "Rückblick"
    assert r("Zehn Jahre nach dem Mord: Täter verhaftet") is None
    assert r("Lawine in Davos GR: Zwei Tote") is None
    i = mk("Crans-Montana: Feuerwehrkommandant tritt zurück", ticker, cat="welt"); i["rb"] = rueckblick(i); i["inc"] = incident(i); i["cat"] = category(i)
    assert i["cat"] == "schweiz" and i["inc"] is None and alert_kind(i) is None and importance(i) <= 2
    assert alert("Stadtpräsident von Chur GR tritt zurück", "Beim Brand im Herbst kamen drei Menschen ums Leben. Drei Tote.") is None
    assert category(mk("Schweizer Rega fliegt Verletzte heim", cat="welt")) == "schweiz" and category(mk("Wahl in Frankreich", cat="welt")) == "welt"
if __name__ == "__main__":
    import traceback
    bad = 0
    for k, f in list(globals().items()):
        if k.startswith("test_"):
            try: f(); print("ok", k)
            except Exception: bad += 1; print("FEHLER", k); traceback.print_exc()
    sys.exit(bad)
