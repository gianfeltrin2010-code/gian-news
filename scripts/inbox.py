"""Anmeldungen aus der App abholen. Die App öffnet dafür ein vorausgefülltes GitHub-Issue.
Nur Issues des Repository-Besitzers zählen. Push-Adressen kommen verschlüsselt an und bleiben es auch."""
import json, os, re, sys, urllib.request
from pathlib import Path

REPO, TOKEN = os.environ.get("GITHUB_REPOSITORY", ""), os.environ.get("GITHUB_TOKEN", "")


def api(method, path, body=None):
    r = urllib.request.Request(f"https://api.github.com/repos/{REPO}{path}", method=method, data=json.dumps(body).encode() if body is not None else None,
                               headers={"Authorization": "Bearer " + TOKEN, "Accept": "application/vnd.github+json", "Content-Type": "application/json", "User-Agent": "gian-news"})
    with urllib.request.urlopen(r, timeout=20) as x:
        return json.loads(x.read() or b"null")


def main(state):
    state = Path(state)
    owner = REPO.split("/")[0].lower()
    rd = lambda n, d: json.loads((state / n).read_text("utf-8")) if (state / n).exists() else d
    subs, extra, tests = rd("subs.json", []), rd("extra.json", []), []
    for i in api("GET", "/issues?state=open&per_page=50"):
        if "pull_request" in i or i["user"]["login"].lower() != owner:
            continue
        title, body, msg = i["title"].strip(), (i["body"] or "").strip(), None
        if title.startswith("push"):
            m = re.search(r"GN1\.([\w-]{8,40})\.([\w-]{80,100})\.([\w-]{16})\.([\w-]{100,4000})", body)
            if m:
                dev, epk, iv, ct = m.groups()
                subs = [s for s in subs if s["dev"] != dev][-9:] + [{"dev": dev, "epk": epk, "iv": iv, "ct": ct}]
                tests.append(dev)
                msg = "Dieses Gerät ist angemeldet. Gleich kommt eine Test-Mitteilung."
            else:
                msg = "Der Anmeldecode ist unvollständig. Bitte in der App nochmals auf «Mitteilungen einschalten» tippen."
        elif title.startswith("symbol"):
            m = re.search(r"\b([A-Z0-9^][A-Z0-9.\-=^]{0,14})\s*$", title)
            if m:
                extra = ([s for s in extra if s != m.group(1)] + [m.group(1)])[-40:]
                msg = f"{m.group(1)} wird ab jetzt abgefragt. Der Kurs steht in wenigen Minuten in der App."
        if msg:
            api("POST", f"/issues/{i['number']}/comments", {"body": msg})
            api("PATCH", f"/issues/{i['number']}", {"state": "closed"})
    (state / "subs.json").write_text(json.dumps(subs), "utf-8")
    (state / "extra.json").write_text(json.dumps(extra), "utf-8")
    (state / "tests.json").write_text(json.dumps(tests), "utf-8")
    print(f"{len(subs)} Geräte angemeldet, {len(tests)} neu")


if __name__ == "__main__":
    main(sys.argv[1])
