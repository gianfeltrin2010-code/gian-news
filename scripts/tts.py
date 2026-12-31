"""Vorlesen: freie Stimme «Thorsten» (Piper), läuft kostenlos in GitHub Actions.
Aufruf: python tts.py <state-ordner> <stimmen-ordner>"""
import json, subprocess, sys, wave
from pathlib import Path


def main(state, voices):
    state = Path(state)
    job = state / "speech.json"
    if not job.exists():
        return
    d = json.loads(job.read_text("utf-8"))
    from piper_tts import PiperVoice, SynthesisConfig
    voice = PiperVoice.load(str(Path(voices) / "de_DE-thorsten-high.onnx"))
    conf = SynthesisConfig(length_scale=1.04, noise_scale=0.6, noise_w_scale=0.75)
    out = state / "public/audio"
    out.mkdir(parents=True, exist_ok=True)
    wav, marks, frames = out / "tmp.wav", [], 0
    rate = voice.config.sample_rate
    with wave.open(str(wav), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate)
        for s in d["seg"]:
            marks.append(round(frames / rate, 2))
            for ch in voice.synthesize(s["x"], conf):
                b = ch.audio_int16_bytes + b"\0\0" * int(rate * 0.28)
                w.writeframes(b); frames += len(b) // 2
            pause = b"\0\0" * int(rate * 0.45)
            w.writeframes(pause); frames += len(pause) // 2
    name = d["id"] + ".mp3"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav), "-af", "loudnorm=I=-16:TP=-1.5", "-ac", "1", "-ar", "44100", "-b:a", "64k", str(out / name)], check=True)
    wav.unlink()
    p = state / "public/briefings.json"
    bs = json.loads(p.read_text("utf-8"))
    for b in bs:
        if b["id"] == d["id"]:
            b["audio"] = {"u": "audio/" + name, "marks": marks, "dur": round(frames / rate, 1)}
    keep = {b["id"] for b in bs[:4]}
    for f in out.glob("*.mp3"):
        if f.stem not in keep:
            f.unlink()
    for b in bs:
        if b["id"] not in keep:
            b["audio"] = None
    p.write_text(json.dumps(bs, ensure_ascii=False, separators=(",", ":")), "utf-8")
    job.unlink()
    print(f"Audio {name}: {frames / rate:.0f} Sekunden")


if __name__ == "__main__":
    main(*sys.argv[1:3])
