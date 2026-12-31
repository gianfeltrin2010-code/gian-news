"""Eigene Kurzfilme: Bild, Text und Stimme aus den Zusammenfassungen. Läuft nach ki.py.
Aufruf: python shorts.py <state-ordner> <stimmen-ordner>. Schreibt shorts.json und shorts/*.mp3."""
import json, re, subprocess, sys, time, wave
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).parent))
import briefing as B

H = 3600_000
KEEP = 14  # so viele Filme bleiben höchstens stehen
NEW = 5  # neue Filme pro Lauf


def short(i, k):
    """Ein Film zu einer Meldung: Schlagzeile, drei Sätze, was folgt."""
    t = k.get("t") or i["t"]
    lines = [{"x": t if t[-1] in ".!?" else t + "."}] + [{"x": s} for s in k["s"][:3]]
    if k.get("f"):
        lines.append({"x": k["f"]})
    for l in lines:
        l["img"] = i.get("img")
    return {"id": "k-" + i["id"], "t": t, "cat": i["cat"], "s": i["s"], "u": i["u"], "ref": i["id"], "lines": lines}


def boerse(q, now_ms):
    """Ein Satz zur Börse, nur mit frischen Kursen."""
    out = []
    for sym, name in (("^SSMI", "Der SMI"), ("^GSPC", "der S&P 500")):
        x = q.get(sym) or {}
        if x.get("price") and x.get("prev") and now_ms - x["time"] * 1000 < 14 * H:
            c = round((x["price"] / x["prev"] - 1) * 100, 1)
            out.append(f"{name} " + ("bleibt praktisch gleich" if abs(c) < 0.1 else f"{'steigt' if c > 0 else 'fällt'} um {str(abs(c)).replace('.', ',')} %"))
    t = ", ".join(out) + "."
    return t[0].upper() + t[1:] if out else ""


def digest(rows, now, mk=""):
    """Der Tag in einer Minute: die stärksten Meldungen, je ein Satz, dazu die Börse."""
    slot, label = ("abend", "Dein Abend") if now.hour >= 16 else ("mittag", "Dein Mittag") if now.hour >= 11 else ("morgen", "Dein Morgen")
    lines = [{"x": f"{label} in einer Minute. {B.DAY[now.weekday()]}, {now.day}. {B.MONTH[now.month - 1]}.", "img": rows[0][0].get("img"), "s": "Gian News"}]
    for i, k in rows:
        s = k["s"][0]
        lines.append({"x": s, "img": i.get("img"), "ref": i["id"], "s": i["s"]})
    if mk:
        lines.append({"x": mk, "s": "Börse"})
    return {"id": f"tag-{now:%Y%m%d}-{slot}", "t": f"{label} in einer Minute", "cat": "schweiz", "s": "mehrere Quellen", "u": "", "ref": rows[0][0]["id"], "lines": lines}


def pick(news, ki, old, now_ms, now, q={}):
    pool = [i for i in news if now_ms - i["at"] < 20 * H and len((ki.get(i["id"]) or {}).get("s") or []) >= 2]
    pool.sort(key=lambda i: -B.heat(i, now_ms))
    have, out = {s["id"] for s in old}, []
    per = {}
    top = []
    for i in pool:
        if per.get(i["cat"], 0) < 2:
            per[i["cat"]] = per.get(i["cat"], 0) + 1
            top.append(i)
    if len(top) >= 4 and 5 <= now.hour <= 22:
        d = digest([(i, ki[i["id"]]) for i in top[:6]], now, boerse(q, now_ms))
        if d["id"] not in have:
            out.append(d)
    out += [short(i, ki[i["id"]]) for i in pool if i.get("img") and "k-" + i["id"] not in have][: NEW - len(out)]
    return out


def speak(films, voices, out):
    from piper_tts import PiperVoice, SynthesisConfig
    voice = PiperVoice.load(str(Path(voices) / "de_DE-thorsten-high.onnx"))
    conf = SynthesisConfig(length_scale=0.98, noise_scale=0.6, noise_w_scale=0.75)
    rate = voice.config.sample_rate
    for f in films:
        wav, n = out / "tmp.wav", 0
        with wave.open(str(wav), "wb") as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate)
            for l in f["lines"]:
                l["a"] = round(n / rate, 2)
                for ch in voice.synthesize(B.speak(l["x"]), conf):
                    w.writeframes(ch.audio_int16_bytes)
                    n += len(ch.audio_int16_bytes) // 2
                gap = b"\0\0" * int(rate * 0.34)
                w.writeframes(gap)
                n += len(gap) // 2
                l["b"] = round(n / rate, 2)
        name = re.sub(r"[^\w-]", "", f["id"]) + ".mp3"
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav), "-af", "loudnorm=I=-16:TP=-1.5", "-ac", "1", "-ar", "44100", "-b:a", "56k", str(out / name)], check=True)
        wav.unlink()
        f["audio"], f["dur"] = "shorts/" + name, round(n / rate, 2)


def silent(films):
    """Ohne Stimme: Lesezeit pro Satz schätzen."""
    for f in films:
        t = 0
        for l in f["lines"]:
            l["a"], t = round(t, 2), t + max(2.4, len(l["x"]) / 15)
            l["b"] = round(t, 2)
        f["audio"], f["dur"] = "", round(t, 2)


def main(state, voices=""):
    state = Path(state)
    rd = lambda n, d: json.loads((state / n).read_text("utf-8")) if (state / n).exists() else d
    now_ms = int(time.time() * 1000)
    news, ki, old = rd("news.json", {"items": []})["items"], rd("ki.json", {}), rd("shorts.json", [])
    old = [s for s in old if now_ms - s["at"] < 40 * H]
    films = pick(news, ki, old, now_ms, datetime.now(ZoneInfo("Europe/Zurich")), rd("market.json", {}).get("q", {}))
    out = state / "shorts"
    out.mkdir(exist_ok=True)
    if films:
        try:
            speak(films, voices, out) if voices else silent(films)
        except Exception as e:
            print("Stimme fehlt:", type(e).__name__, str(e)[:120])
            silent(films)
    for f in films:
        f["at"] = now_ms
    # Von den Tagesfilmen bleibt nur der neuste
    al = films + old
    first = next((s for s in al if s["id"].startswith("tag-")), None)
    al = [s for s in al if s is first or not s["id"].startswith("tag-")]
    al = ([first] if first else []) + [s for s in al if s is not first]
    al = al[:KEEP]
    keep = {s["audio"].split("/")[-1] for s in al if s["audio"]}
    for f in out.glob("*"):
        if f.name not in keep:
            f.unlink()
    (state / "shorts.json").write_text(json.dumps(al, ensure_ascii=False, separators=(",", ":")), "utf-8")
    print(f"{len(films)} neue Kurzfilme, {len(al)} insgesamt")


if __name__ == "__main__":
    main(*sys.argv[1:3])
