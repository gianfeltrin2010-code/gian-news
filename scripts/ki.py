"""Zusammenfassen und Übersetzen mit einem offenen Sprachmodell (Qwen3.5-35B-A3B, Apache 2.0), das direkt im GitHub-Lauf rechnet.
Kein Anbieter, kein Schlüssel, keine Tokens. Ergebnisse werden pro Meldung gespeichert und nie zweimal gerechnet.
Aufruf: python ki.py <state-ordner> <llama-server> <modell.gguf> [minuten]"""
import html, json, re, subprocess, sys, time, urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import newslib as N

PORT = 8099
H = 3600_000
REGEL = "Du bist Redaktor einer Schweizer Zeitung. Schreibe einfaches, korrektes Deutsch mit ss statt ß. Benutze nur Fakten aus dem Text. Erfinde nichts, rechne nichts um, werte nicht. Prüfe Grammatik und Fälle, bevor du antwortest."


def ask(system, user, props, n=320):
    body = {"messages": [{"role": "system", "content": system}, {"role": "user", "content": user}], "temperature": 0.1, "max_tokens": n,
            "chat_template_kwargs": {"enable_thinking": False},
            "response_format": {"type": "json_schema", "json_schema": {"name": "a", "strict": True, "schema": {"type": "object", "properties": props, "required": list(props), "additionalProperties": False}}}}
    r = urllib.request.Request(f"http://127.0.0.1:{PORT}/v1/chat/completions", json.dumps(body).encode(), {"Content-Type": "application/json"})
    return json.loads(json.load(urllib.request.urlopen(r, timeout=240))["choices"][0]["message"]["content"])


STR = {"type": "string"}
WORDS = {"zwei": 2, "drei": 3, "vier": 4, "fünf": 5, "sechs": 6, "sieben": 7, "acht": 8, "neun": 9, "zehn": 10, "elf": 11, "zwölf": 12}


def digits(t):
    return {re.sub(r"\D", "", x) for x in re.findall(r"\d[\d'’.,\u202f\xa0 ]*\d|\d", t)}


def sound(out, src):
    """Prüft die Antwort gegen die Quelle: jede Zahl muss dort stehen, keine fremden Schriftzeichen, keine Floskeln."""
    if not out or re.search(r"[^\x00-\u024f’‘“”„«»–…€\u202f\xa0]", out) or re.search(r"der (text|artikel)|laut text|keine (informationen|angaben)", out, re.I):
        return False
    have, all_ = digits(src), re.sub(r"\D", "", src)
    return all(d in have or (len(d) > 1 and d in all_) for d in digits(out))


def clean(t):
    t = N.strip(t).replace("ß", "ss").replace(" – ", ", ").replace(" — ", ", ").replace(" - ", ", ")
    return re.sub(r"\s+", " ", t).strip()


def body_text(u):
    """Öffentlich lesbarer Anfang eines Artikels. Bezahlschranken werden nicht umgangen."""
    if "news.google." in u:
        return ""
    try:
        raw = N.get(u, timeout=12)
        raw = raw.decode("utf-8", "replace") if isinstance(raw, bytes) else raw
    except Exception:
        return ""
    raw = re.sub(r"(?is)<(script|style|nav|footer|aside|form|figure|header)\b.*?</\1>", " ", raw)
    ps = [html.unescape(re.sub(r"<[^>]+>", "", p)).strip() for p in re.findall(r"(?is)<p\b[^>]*>(.*?)</p>", raw)]
    ps = [re.sub(r"\s+", " ", p) for p in ps]
    ps = [p for p in ps if len(p) > 70 and not re.search(r"cookie|newsletter|abonn|javascript|copyright|subscribe|anmelden", p, re.I)]
    out = ""
    for p in dict.fromkeys(ps):
        if len(out) + len(p) > 1900:
            break
        out += p + "\n"
    return out.strip()


def translate(i):
    src = i["t"] + "\n" + i.get("d", "")
    a = ask(REGEL + " Übersetze Schlagzeile und Kurztext sinngemäss in flüssiges Zeitungsdeutsch, nicht Wort für Wort. Eigennamen bleiben, Länder und Orte auf Deutsch. Achte auf die genaue Bedeutung: verschoben ist nicht abgesagt, verletzt ist nicht tot. Ist unklar, ob eine Person Mann oder Frau ist, formuliere neutral. Ist kein Kurztext da, lass das Feld leer.",
            f"Schlagzeile: {i['t']}\nKurztext: {i.get('d', '')}", {"schlagzeile": STR, "kurztext": STR})
    t, d = clean(a["schlagzeile"]), clean(a["kurztext"]) if i.get("d") else ""
    if not sound(t, src) or len(t) < 8 or len(t) > 200:
        return None
    return {"t": t.rstrip("."), "d": d if d and sound(d, src) else ""}


def wahr(saetze, src):
    """Zweiter Durchgang: Das Modell vergleicht jeden Satz mit der Quelle. Nur bestätigte Sätze bleiben, im Zweifel fällt einer weg."""
    saetze = [x for x in saetze if x]
    if not saetze:
        return []
    a = ask("Du prüfst Sätze streng gegen eine Quelle. Schreibe zu jedem Satz zuerst kurz, was die Quelle dazu sagt: wer etwas tut, wem es geschieht, wer es meldet, wo und wann. Setze stimmt nur auf true, wenn der Satz genau das sagt. Sind Täter und Betroffene vertauscht, ist etwas dazuerfunden, wird eine Behauptung als Tatsache erzählt oder steht es nicht in der Quelle, ist es false.",
            "Quelle:\n" + src[:3500] + "\n\nSätze:\n" + "\n".join(f"{n}. {x}" for n, x in enumerate(saetze, 1)),
            {"pruefung": {"type": "array", "minItems": len(saetze), "maxItems": len(saetze), "items": {"type": "object", "properties": {"quelle_sagt": STR, "stimmt": {"type": "boolean"}}, "required": ["quelle_sagt", "stimmt"], "additionalProperties": False}}}, 480)["pruefung"]
    for x, p in zip(saetze, a):
        if not p["stimmt"]:
            print("   gestrichen:", x, "| Quelle:", p["quelle_sagt"])
    return [x for x, p in zip(saetze, a) if p["stimmt"]]


def summary(i, txt):
    src = f"{i['t']}\n{i.get('d', '')}\n{txt}"
    if i.get("rb"):
        src = f"Hinweis: {i['rb']}. Das ist lange her. Schreib das Datum dazu und erzähle zuerst, was heute neu ist.\n" + src
    a = ask(REGEL + " Fasse nur die Meldung der Schlagzeile zusammen, andere Meldungen im Text lässt du weg. Neu ist, was in der Schlagzeile steht. Liegt ein Ereignis aus dem Text schon länger zurück, ist es Vorgeschichte: Sag klar dazu, wann es war, und stelle es nie als heutige Neuigkeit dar. Schreibe für einen jungen Leser: drei kurze Sätze mit dem Wichtigsten (was, wo, wer, wie weiter). Dann ein Satz, warum das zählt oder was jetzt folgt, nur wenn es im Text steht, sonst leer. Dann eine konkrete, natürliche Frage, die man Kollegen beim Kaffee zu dieser Meldung stellen kann. Sie fragt nach Meinung oder Folgen («Was haltet ihr davon, dass …?», «Glaubt ihr, dass …?»), nie, ob jemand dabei war oder etwas gesehen hat. Bei Toten, Verletzten oder Verbrechen lässt du sie leer.",
            src, {"saetze": {"type": "array", "items": STR, "minItems": 2, "maxItems": 3}, "folge": STR, "frage": STR}, 420)
    s = [clean(x) for x in a["saetze"]]
    core = N.tokens(i["t"] + " " + i.get("d", "") + " " + txt[:500])
    s = [x for x in s if 20 < len(x) < 260 and sound(x, src) and N.tokens(x) & core]
    f, q = clean(a["folge"]), clean(a["frage"])
    if len(s) < 2:
        return None
    gut = wahr(s + [f], src)
    s, f = [x for x in s if x in gut], f if f in gut else ""
    if len(s) < 2:
        return None
    return {"gp": 1, "s": s, "f": f if 20 < len(f) < 260 and sound(f, src) and f not in s else "", "q": q if q.endswith("?") and not LEID.search(i["t"] + " " + " ".join(s)) and not re.search(r"\b(gesehen|gehört|erlebt|dabei)\b", q) and len(q) < 200 and sound(q, src) else ""}


def film(i, k):
    """Ein gesprochener Satz für den Film «Dein Tag», dazu die eindrücklichste Zahl."""
    src = f"{i['t']}\n{i.get('d', '')}\n{k.get('t', '')}\n{' '.join(k.get('s') or [])}"
    a = ask(REGEL + " Du schreibst für einen kurzen Nachrichtenfilm. Neu ist, was in der Schlagzeile steht. Liegt ein Ereignis aus dem Text schon länger zurück, ist es Vorgeschichte: Sag klar dazu, wann es war, und stelle es nie als heutige Neuigkeit dar. Sag die Meldung in einem oder zwei kurzen Sätzen, zusammen 12 bis 22 Wörter, so wie ein junger Moderator sie einem Freund erzählt: zuerst was passiert ist und wo, klar und lebendig, ohne Floskeln, ohne Übertreibung, ohne Fragen. Nenne dann die eine Zahl aus deinem Satz, die am meisten auffällt, als reine Ziffern, und das Wort dazu, zum Beispiel «Tote», «Millionen Franken» oder «Meter». Jahre, Daten, Uhrzeiten und Altersangaben zählen nicht. Gibt es keine auffällige Zahl, lass beide Felder leer.",
            src, {"satz": STR, "zahl": STR, "wort": STR}, 160)
    v, z, w = clean(a["satz"]), re.sub(r"['’ ]", "", a["zahl"].strip()), clean(a["wort"]).strip(".")
    if not 40 < len(v) < 230 or not 7 <= len(v.split()) <= 30 or not sound(v, src) or not wahr([v], src):
        return None
    out = {"v": v}
    if re.fullmatch(r"\d{1,7}", z) and int(z) > 2 and re.sub(r"['’ ]", "", v).find(z) >= 0 and 2 < len(w) < 26 and not re.search(r"\d|jahr|uhr|alt", w, re.I) and sound(w, src):
        out["z"] = {"n": int(z), "u": w}
    return out


LEID = re.compile(r"\btot\b|tote[nr]?\b|tödlich|getötet|gestorben|verletzt|opfer|leiche|missbrauch|messer|schuss|geschlagen|angriff|anschlag|massaker|lawine|vermisst|unfall|terror", re.I)
AUFRUF = re.compile(r"whatsapp|schick(t|en|e)? uns|schickt?\b.*(bild|foto|video)|deine meinung|umfrage|ticker|quiz|horoskop|gewinnspiel|liveticker", re.I)


def score(i, now):
    return i["imp"] * 2 + min(3, i["n"]) - (now - i["at"]) / H * 0.12


def main(state, server, model, minutes=9):
    end, now = time.time() + float(minutes) * 60, int(time.time() * 1000)
    p = Path(state) / "ki.json"
    try:
        old = json.loads(p.read_text("utf-8"))
    except Exception:
        old = {}
    news = json.loads((Path(state) / "news.json").read_text("utf-8"))["items"]
    for i in news:  # Texte zu Rückblicken ohne Datum und alle ungeprüften neu schreiben
        if i.get("rb") and i["id"] in old and old[i["id"]].get("rb") != i["rb"] or (old.get(i["id"]) or {}).get("s") and not old[i["id"]].get("gp"):
            old[i["id"]] = {k: v for k, v in old[i["id"]].items() if k in ("t", "d", "at")}
    reels = json.loads((Path(state) / "reels.json").read_text("utf-8"))["items"]
    rank = sorted([i for i in news if now - i["at"] < 30 * H], key=lambda i: -score(i, now))
    jobs = []
    foreign = [i for i in rank if i.get("lang", "de") != "de" and i["id"] not in old][:24]
    own = [i for i in rank if i.get("lang", "de") == "de" and i["cat"] != "sport" and "news.google." not in i["u"] and "s" not in old.get(i["id"], {}) and not AUFRUF.search(i["t"] + " " + i.get("d", ""))]
    tops = [i for i in own if i["cat"] in ("welt", "wirtschaft", "schweiz")][:10] + [i for i in own if i["cat"] in ("zuerich", "skandale")][:4]
    vids = [dict(r, d="", imp=1, n=1) for r in reels if r.get("lang", "de") != "de" and r["id"] not in old and now - r["at"] < 72 * H][:12]
    for a in range(max(len(foreign), len(tops), len(vids))):
        jobs += [("t", foreign[a])] if a < len(foreign) else []
        jobs += [("s", tops[a])] if a < len(tops) else []
        jobs += [("t", vids[a])] if a < len(vids) else []
    done = {"t": 0, "s": 0, "x": 0}
    if jobs or news:
        srv = subprocess.Popen([server, "-m", model, "--port", str(PORT), "-c", "4096", "-np", "1", "--no-webui", "--reasoning-budget", "0"], stdout=subprocess.DEVNULL, stderr=open("/tmp/llama.log", "w"))
        try:
            for _ in range(120):
                try:
                    urllib.request.urlopen(f"http://127.0.0.1:{PORT}/health", timeout=2)
                    break
                except Exception:
                    if srv.poll() is not None:
                        raise SystemExit(open("/tmp/llama.log").read()[-1500:])
                    time.sleep(1)
            for k, i in jobs:
                if time.time() > end - 25:
                    break
                t0 = time.time()
                try:
                    if k == "t":
                        r = translate(i)
                    else:
                        txt = body_text(i["u"])
                        r = summary(i, txt) if len(txt) + len(i.get("d", "")) > 220 else None
                except Exception as e:
                    print("Fehler:", type(e).__name__, str(e)[:100])
                    r = None
                done[k if r else "x"] += 1
                old[i["id"]] = {**old.get(i["id"], {}), **(r or ({"s": []} if k == "s" else {})), **({"rb": i["rb"]} if i.get("rb") else {}), "at": now}
                if "--zeigen" in sys.argv:
                    print(f"[{time.time() - t0:.0f}s] {k} {i['s']}: {i['t']}\n   {json.dumps(r, ensure_ascii=False)}")
            import film as F
            for i in F.pick(news, old, now):
                k = old.setdefault(i["id"], {"at": now})
                if k.get("v") or time.time() > end + 60:
                    continue
                try:
                    r = film(i, k)
                except Exception as e:
                    print("Fehler:", type(e).__name__, str(e)[:100])
                    r = None
                k.update(r or {})
                print("Film:", i["t"], "\n  ", json.dumps(r, ensure_ascii=False))
        finally:
            srv.terminate()
    ids = {i["id"] for i in news} | {r["id"] for r in reels}
    old = {k: v for k, v in old.items() if k in ids or now - v["at"] < 4 * 24 * H}
    p.write_text(json.dumps(old, ensure_ascii=False, separators=(",", ":")), "utf-8")
    (Path(state) / "lauf.json").write_text(json.dumps({"at": int(time.time() * 1000), **done}), "utf-8")
    print(f"{done['t']} übersetzt, {done['s']} zusammengefasst, {done['x']} verworfen, {len(old)} gespeichert")


if __name__ == "__main__":
    a = [x for x in sys.argv[1:] if not x.startswith("--")]
    main(*a)
