"""Push-Mitteilungen verschicken (Web Push). Läuft nach der Veröffentlichung, damit die App schon aktuell ist."""
import base64, json, os, re, sys, urllib.request
from datetime import datetime
from pathlib import Path
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo

HOSTS = re.compile(r"(^|\.)(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$")
KIND = {"unglueck": "Eilmeldung", "polizei": "Polizei", "bank": "Banken", "welt": "Eilmeldung", "markt": "Börse"}


def ub(s):
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


def decrypt(sub, priv):
    from cryptography.hazmat.primitives import hashes
    from cryptography.hazmat.primitives.asymmetric import ec
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    from cryptography.hazmat.primitives.kdf.hkdf import HKDF
    pub = ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), ub(sub["epk"]))
    key = HKDF(hashes.SHA256(), 32, b"", b"gian-news-push").derive(priv.exchange(ec.ECDH(), pub))
    return json.loads(AESGCM(key).decrypt(ub(sub["iv"]), ub(sub["ct"]), sub["dev"].encode()))


def wanted(p, a):
    t = p.get("topics", {})
    text = (a["t"] + " " + a.get("d", "")).lower()
    if any(len(w) > 2 and w.lower() in text for w in p.get("kw", [])):
        return True
    return t.get(a["k"], True)


def quiet(p, now, a):
    q = p.get("quiet")
    if not q or a["imp"] >= 5:
        return False
    a0, b0 = q
    return (now.hour >= a0 or now.hour < b0) if a0 > b0 else a0 <= now.hour < b0


def planner(hub, cache):
    """Fällige Hinweise beim privaten Google-Script abholen: Mails, Aufgaben, Prüfungen. Inhalte werden nie protokolliert."""
    u, k = (hub or {}).get("url", ""), (hub or {}).get("key", "")
    if not re.fullmatch(r"https://script\.google\.com/macros/s/[\w-]{20,200}/exec", u) or len(k) < 32:
        return []
    if u not in cache:
        try:
            r = urllib.request.Request(u, json.dumps({"k": k, "a": "push"}).encode(), {"Content-Type": "text/plain", "User-Agent": "news-portal/1.0"})
            j = json.load(urllib.request.urlopen(r, timeout=40))
            cache[u] = [{x: str(m.get(x, ""))[:240] for x in ("title", "body", "url", "tag")} for m in j.get("msgs", [])[:5]]
        except Exception as e:
            print("Planer antwortet nicht:", type(e).__name__)
            cache[u] = []
    return cache[u]


def main(state):
    state = Path(state)
    raw = os.environ.get("PUSH_KEYS", "")
    rd = lambda n, d: json.loads((state / n).read_text("utf-8")) if (state / n).exists() else d
    subs, box, tests = rd("subs.json", []), rd("outbox.json", {}), rd("tests.json", [])
    if not raw or not subs:
        print("Kein Versand:", "Schlüssel fehlt" if not raw else "noch kein Gerät angemeldet")
        return
    from cryptography.hazmat.primitives.asymmetric import ec
    from pywebpush import WebPushException, webpush
    keys = json.loads(raw)
    priv = ec.derive_private_key(int.from_bytes(ub(keys["box"]), "big"), ec.SECP256R1())
    now, sent, keep = datetime.now(ZoneInfo("Europe/Zurich")), 0, []
    brief = next((b for b in rd("public/briefings.json", []) if b["id"] == box.get("briefing")), None)
    cache = {}
    for s in subs:
        try:
            p = decrypt(s, priv)
            host = urlsplit(p["sub"]["endpoint"]).hostname or ""
        except Exception as e:
            print("Anmeldung unlesbar:", type(e).__name__)
            continue
        if not HOSTS.search(host):
            print("Unbekannter Push-Dienst, entfernt")
            continue
        msgs = []
        if s["dev"] in tests:
            msgs.append({"title": "Mitteilungen sind an", "body": "Ab jetzt kommen Eilmeldungen direkt aufs Gerät.", "url": "#heute", "tag": "test"})
        for a in box.get("alerts", []):
            if wanted(p, a) and not quiet(p, now, a):
                msgs.append({"title": KIND.get(a["k"], "Eilmeldung") + (": " + a["inc"]["place"] if a.get("inc") and a["inc"].get("place") else ""), "body": a["t"], "url": "#meldung/" + a["id"], "tag": a["id"]})
        if brief and p.get("topics", {}).get("briefing"):
            msgs.append({"title": brief["label"], "body": brief["lead"], "url": "#hoeren", "tag": "briefing"})
        if 7 <= now.hour < 22:
            msgs += planner(p.get("hub"), cache)
        alive = True
        for m in msgs:
            try:
                webpush(p["sub"], json.dumps(m, ensure_ascii=False), vapid_private_key=keys["vapid"], vapid_claims={"sub": "https://github.com/" + os.environ.get("GITHUB_REPOSITORY", "")}, ttl=6 * 3600, headers={"Urgency": "high"}, timeout=15)
                sent += 1
            except WebPushException as e:
                code = getattr(e.response, "status_code", 0)
                print("Push-Dienst antwortet", code)
                if code in (404, 410):
                    alive = False
                    break
        if alive:
            keep.append(s)
    (state / "subs.json").write_text(json.dumps(keep), "utf-8")
    (state / "outbox.json").write_text("{}", "utf-8")
    (state / "tests.json").write_text("[]", "utf-8")
    print(f"{sent} Mitteilungen an {len(keep)} Geräte")


if __name__ == "__main__":
    main(sys.argv[1])
