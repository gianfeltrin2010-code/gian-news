#!/bin/bash
# Stand des Ordners ki veröffentlichen, ohne die Arbeitsdateien anzutasten
set -e
rm -rf /tmp/ki && cp -r ki /tmp/ki && cd /tmp/ki
rm -rf news.json reels.json market.json .git
git init -q -b ki
git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git add -A
git commit -qm "Stand $(TZ=Europe/Zurich date '+%d.%m.%Y %H:%M')"
git push -qf "https://x-access-token:${GITHUB_TOKEN}@github.com/${GITHUB_REPOSITORY}.git" ki
GH_TOKEN="$GITHUB_TOKEN" gh api -X POST "repos/${GITHUB_REPOSITORY}/actions/workflows/update.yml/dispatches" -f ref=main
