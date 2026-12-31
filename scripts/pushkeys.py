"""Aus dem geheimen PUSH_KEYS die zwei öffentlichen Schlüssel für die App ableiten."""
import base64, json, os, sys
from pathlib import Path


def pub(d):
    from cryptography.hazmat.primitives import serialization as S
    from cryptography.hazmat.primitives.asymmetric import ec
    k = ec.derive_private_key(int.from_bytes(base64.urlsafe_b64decode(d + "=" * (-len(d) % 4)), "big"), ec.SECP256R1())
    raw = k.public_key().public_bytes(S.Encoding.X962, S.PublicFormat.UncompressedPoint)
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()


p = Path(sys.argv[1]) / "public/push.json"
try:
    k = json.loads(os.environ.get("PUSH_KEYS") or "")
    p.write_text(json.dumps({"vapid": pub(k["vapid"]), "box": pub(k["box"])}), "utf-8")
    print("Push ist eingerichtet")
except Exception as e:
    p.unlink(missing_ok=True)
    print("Push ist noch nicht eingerichtet:", type(e).__name__)
