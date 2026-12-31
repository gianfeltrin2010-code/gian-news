"""«Dein Tag»: ein Film pro Ausgabe mit Stimme, eigener Musik und Szenenplan. Läuft nach ki.py.
Aufruf: python film.py <state-ordner>. Schreibt film.json und film/*.mp3.
Termine und Depot stehen nie in dieser Datei. Die Stimme sagt nur einen neutralen Satz, die Zahlen setzt die App auf dem Gerät ein."""
import json, re, subprocess, sys, time
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import briefing as B
import newslib as N

H, SR, BPM = 3600_000, 44100, 100
BEAT = 60 / BPM
STAND = 3  # erhöhen, wenn alle Filme neu gebaut werden sollen
STIMME = "M3"
TRAUER = re.compile(r"\btot\b|\btote[nr]?\b|tödlich|getötet|gestorben|sterben|stirbt|starb|verletzt|opfer|leiche|missbrauch|messer|schuss|anschlag|krieg|vermisst|todes", re.I)


def slot(now):
    return "abend" if now.hour >= 16 else "mittag" if now.hour >= 11 else "morgen"


def pick(news, ki, now_ms):
    """Vier starke Themen ohne Sport, aus jedem Bereich höchstens zwei, dazu einmal Sport."""
    pool = [i for i in news if not i.get("rb") and not N.AUFRUF.search(i["t"] + " " + i.get("d", "") + " " + (ki.get(i["id"]) or {}).get("v", "")) and now_ms - i["at"] < 20 * H and (i.get("lang", "de") == "de" or (ki.get(i["id"]) or {}).get("t"))]
    pool.sort(key=lambda i: -B.rank(B.better(i, ki), now_ms))
    per, out, seen = {}, [], []
    for i in pool:
        k = ki.get(i["id"]) or {}
        if i["cat"] == "sport" or not (len(k.get("s") or []) >= 2 or k.get("v")) or per.get(i["cat"], 0) >= 2:
            continue
        w = N.tokens(i["t"] + " " + " ".join(k.get("s") or [])[:300])
        if any(len(w & v) >= max(4, .3 * min(len(w), len(v))) for v in seen):
            continue  # dieselbe Geschichte aus anderer Quelle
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


def plan(news, ki, q, now, now_ms):
    rows = pick(news, ki, now_ms)
    if len([i for i in rows if i["cat"] != "sport"]) < 3:
        return []
    hi = {"morgen": "Guten Morgen!", "mittag": "Hallo!", "abend": "Guten Abend!"}[slot(now)]
    sc = [{"k": "intro", "x": f"{hi} {B.DAY[now.weekday()]}, {now.day}. {B.MONTH[now.month - 1]}. Das ist dein Tag."}]
    for i in rows:
        k = ki.get(i["id"]) or {}
        x = satz(i, k)
        img = i.get("img")
        try:
            if img and N.breite(img) < 500:  # unscharfe Bilder lieber weglassen
                img = None
        except Exception:
            pass
        s = {"k": "sport" if i["cat"] == "sport" else "news", "x": x, "cat": i["cat"], "ref": i["id"], "s": i["s"], "img": img}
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
    sc.append({"k": "depot", "x": "So steht dein Depot.", "min": 4.8})
    sc.append({"k": "tag", "x": "Und das steht bei dir an.", "min": 6.0})
    e = "Guten Rutsch" if (now.month, now.day) == (12, 31) and now.hour >= 11 else "Schönen Abend" if now.hour >= 17 else "Bis später"
    sc.append({"k": "ende", "x": f"Das war dein Tag. {e}!", "t": e, "min": 3.6})
    return sc


def words(t):
    """Zahlen und Kürzel ausschreiben, damit die Stimme sie richtig sagt."""
    from num2words import num2words as nw
    w = lambda n, **k: nw(n, lang="de", **k)
    t = B.speak(t)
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
    return dr + me


VORLAGE = "Schwerer Busunfall in der Türkei: Auf einer vereisten Strasse stürzt ein Reisebus fünfzig Meter in die Tiefe. Dreiundzwanzig Menschen sterben."


def klon():
    """Beste Stimme: Qwen3-TTS (Apache 2.0). Die Vorlage ist selbst künstlich erzeugt, sie gehört keiner echten Person."""
    import torch
    from qwen_tts import Qwen3TTSModel
    torch.set_num_threads(4)
    ref = "/tmp/vorlage.wav"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(Path(__file__).parent.parent / "config/stimme/vorlage.mp3"), ref], check=True)
    schnell = "bf16" in Path("/proc/cpuinfo").read_text()  # sonst wird bfloat16 nur nachgebildet und rechnet viel langsamer
    print("Rechner mit bf16:", schnell, flush=True)
    m = Qwen3TTSModel.from_pretrained("Qwen/Qwen3-TTS-12Hz-0.6B-Base", device_map="cpu", dtype=torch.bfloat16 if schnell else torch.float32, attn_implementation="sdpa")
    p = m.create_voice_clone_prompt(ref_audio=ref, ref_text=VORLAGE)

    def say(t):
        for _ in range(3):  # selten verhaspelt sich das Modell: dann passt die Länge nicht zum Text
            t0 = time.time()
            w, sr = m.generate_voice_clone(text=t, language="German", voice_clone_prompt=p)
            w = np.asarray(w[0], dtype=np.float64).squeeze()
            print(f"  {len(w) / sr:.1f} s Ton in {time.time() - t0:.0f} s", flush=True)
            if 7 < len(t) / (len(w) / sr) < 24:
                return w, sr
        raise RuntimeError("Tonlänge passt nicht: " + t[:40])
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
        w = np.interp(np.arange(int(len(w) * SR / sr)) * sr / SR, np.arange(len(w)), w)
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
        s["mu"] = "still" if s["k"] == "news" and TRAUER.search(s["x"]) else "halb" if s["k"] in ("ende",) else "voll"
        wav.append((t + lead, w))
        t += d
    dur = t
    mus = music(dur, sc)
    voice, duck = np.zeros(mus.shape[1]), np.ones(mus.shape[1])
    for at, w in wav:
        a = int(at * SR)
        n = min(len(w), len(voice) - a)
        voice[a:a + n] += w[:n]
        duck[max(0, a - int(.08 * SR)): a + n + int(.1 * SR)] = .4
    k = int(.09 * SR)
    duck = np.convolve(np.pad(duck, k, mode="edge"), np.ones(k) / k, "same")[k:-k]
    fade = np.minimum(1, np.arange(len(voice)) / (.15 * SR)) * np.minimum(1, np.arange(len(voice))[::-1] / (1.4 * SR))
    mix = np.tanh((mus * duck * fade * .34 + voice * 1.15) * 1.05)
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
    sc = plan(rd("news.json", {"items": []})["items"], rd("ki.json", {}), rd("market.json", {}).get("q", {}), now, now_ms)
    if not sc:
        return print("Zu wenig Stoff für einen Film")
    out = state / "film"
    out.mkdir(exist_ok=True)
    import copy, signal

    def zu_lang(*_):
        raise TimeoutError("rechnet zu lange")
    signal.signal(signal.SIGALRM, zu_lang)
    for name, mk in (("Qwen", klon), ("Supertonic", stimme), ("Piper", lambda: piper(Path(voices) / "de_DE-thorsten-high.onnx"))):
        try:
            t0, neu = time.time(), copy.deepcopy(sc)
            signal.alarm(1800 if name == "Qwen" else 600)
            dur = build(neu, mk(), out / (fid + ".mp3"))
            signal.alarm(0)
            sc = neu
            print(f"Stimme {name}, {time.time() - t0:.0f} s gerechnet")
            break
        except Exception as e:
            signal.alarm(0)
            print(name, "geht nicht:", type(e).__name__, str(e)[:200])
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
