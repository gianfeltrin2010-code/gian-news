"""Stimmenvergleich: python tts.py <art>. Schreibt out/<art>-*.wav und out/<art>.json"""
import json, sys, time, os
from pathlib import Path
import numpy as np, soundfile as sf

art = sys.argv[1]
out = Path("out"); out.mkdir(exist_ok=True)
T = ["Donnerstag, einunddreissigster Dezember. Das ist dein Tag!",
     "Schwerer Busunfall in der Türkei: Auf einer vereisten Strasse stürzt ein Reisebus fünfzig Meter in die Tiefe. Dreiundzwanzig Menschen sterben.",
     "Und jetzt zur Börse. Der S M I bleibt praktisch gleich, der Nasdaq verliert ein Komma ein Prozent.",
     "So steht dein Depot gerade.",
     "Und das steht heute bei dir an."]
res, wavs = [], {}


def put(name, k, wav, sr, dt):
    wav = np.asarray(wav, dtype=np.float32).squeeze()
    p = out / f"{art}-{name}-{k}.wav"
    sf.write(p, wav, sr)
    res.append({"v": name, "k": k, "dur": round(len(wav) / sr, 2), "s": round(dt, 1), "p": str(p)})
    print(res[-1], flush=True)


t0 = time.time()
if art == "supertonic":
    from supertonic import TTS
    m = TTS(auto_download=True)
    for v in ("M1", "M3", "F1", "F3"):
        st = m.get_voice_style(voice_name=v)
        for k, t in enumerate(T):
            a = time.time(); w, d = m.synthesize(text=t, voice_style=st, total_steps=12, speed=1.05, lang="de"); put(v, k, w, getattr(m, "sample_rate", 44100), time.time() - a)
elif art == "pocket":
    import inspect
    from pocket_tts import TTSModel
    print(inspect.signature(TTSModel.load_model), inspect.getdoc(TTSModel.load_model))
    import pocket_tts, pkgutil
    base = Path(pocket_tts.__file__).parent
    for f in base.rglob("*.yaml"):
        print(f.name)
    m = None
    for lang in ("german", "german_24l", "de"):
        try:
            m = TTSModel.load_model(language=lang); print("geladen", lang); break
        except Exception as e:
            print(lang, type(e).__name__, str(e)[:300])
    for v in ("juergen", "alba", "marius", "javert"):
        try:
            st = m.get_state_for_audio_prompt(v)
        except Exception as e:
            print(v, type(e).__name__, str(e)[:300]); continue
        for k, t in enumerate(T):
            a = time.time(); w = m.generate_audio(st, t).numpy(); put(v, k, w, m.sample_rate, time.time() - a)
else:
    import torch
    torch.set_num_threads(4)
    from qwen_tts import Qwen3TTSModel
    if art.startswith("klon"):
        G = "0.6B" if art == "klon06" else "1.7B"
        m = Qwen3TTSModel.from_pretrained(f"Qwen/Qwen3-TTS-12Hz-{G}-Base", device_map="cpu", dtype=torch.bfloat16, attn_implementation="sdpa")
        import subprocess
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", "ton/design-er-1.mp3", "/tmp/ref.wav"], check=True)
        pr = m.create_voice_clone_prompt(ref_audio="/tmp/ref.wav", ref_text=T[1])
        for k, t in enumerate(T):
            a = time.time(); w, sr = m.generate_voice_clone(text=t, language="German", voice_clone_prompt=pr); put("er", k, w[0], sr, time.time() - a)
    elif art == "design":
        m = Qwen3TTSModel.from_pretrained("Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign", device_map="cpu", dtype=torch.bfloat16, attn_implementation="sdpa")
        V = {"er": "Junger deutscher Moderator, Muttersprachler, etwa 28 Jahre alt, warme, klare Stimme, locker und lebendig wie in einem gut gemachten Instagram-Reel, natürliche Betonung, zügiges Tempo.",
             "sie": "Junge deutsche Moderatorin, Muttersprachlerin, etwa 28 Jahre alt, warme, klare Stimme, locker und lebendig wie in einem gut gemachten Instagram-Reel, natürliche Betonung, zügiges Tempo."}
        for n, ins in V.items():
            for k, t in list(enumerate(T))[:3]:
                a = time.time(); w, sr = m.generate_voice_design(text=t, language="German", instruct=ins); put(n, k, w[0], sr, time.time() - a)
    else:
        m = Qwen3TTSModel.from_pretrained("Qwen/Qwen3-TTS-12Hz-0.6B-CustomVoice", device_map="cpu", dtype=torch.bfloat16, attn_implementation="sdpa")
        for sp in ("Ryan", "Aiden", "Serena"):
            for k, t in list(enumerate(T))[:3]:
                a = time.time(); w, sr = m.generate_custom_voice(text=t, language="German", speaker=sp); put(sp, k, w[0], sr, time.time() - a)
print("Synthese", round(time.time() - t0), "s")
import re
from difflib import SequenceMatcher
from faster_whisper import WhisperModel
import subprocess
pcm = lambda p: np.frombuffer(subprocess.run(["ffmpeg", "-loglevel", "error", "-i", p, "-ar", "16000", "-ac", "1", "-f", "s16le", "-"], capture_output=True, check=True).stdout, np.int16).astype(np.float32) / 32768
wm = WhisperModel("small", device="cpu", compute_type="int8")
n = lambda s: re.sub(r"[^a-zäöüß0-9 ]", "", s.lower())
for r in res:
    seg, inf = wm.transcribe(pcm(r["p"]), language="de")
    seg = list(seg); h = " ".join(s.text.strip() for s in seg)
    r["h"], r["ok"] = h, round(SequenceMatcher(None, n(T[r["k"]]), n(h)).ratio(), 3)
    r["lp"] = round(float(np.mean([s.avg_logprob for s in seg])) if seg else -9, 2)
    print(r["v"], r["k"], r["dur"], "s Ton in", r["s"], "| Treffer", r["ok"], r["lp"], "|", h, flush=True)
(out / f"{art}.json").write_text(json.dumps(res, ensure_ascii=False))
