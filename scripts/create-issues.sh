#!/usr/bin/env bash
# Creates labels + GitHub issues from .github/issues/*.md (front matter: title, labels, owner).
# Usage: REPO=osmnmlh/milestoneX ./scripts/create-issues.sh   (requires gh auth)
set -euo pipefail
REPO="${REPO:-osmnmlh/milestoneX}"
cd "$(dirname "$0")/.."
for l in "area:contracts:5319e7" "area:web:1d76db" "area:live:0e8a16" "area:demo:fbca04" \
         "P0:b60205" "P1:d93f0b" "P2:c5def5" "needs-decision:ffd84a" "owner:goktug:bfdadc"; do
  name="${l%:*}"; color="${l##*:}"
  gh label create "$name" --repo "$REPO" --color "$color" --force >/dev/null
done
for f in .github/issues/*.md; do
  title=$(sed -n 's/^title: "\(.*\)"$/\1/p' "$f" | head -1)
  labels=$(sed -n 's/^labels: //p' "$f" | head -1 | tr -d ' ')
  body=$(awk 'BEGIN{c=0} /^---$/{c++; next} c>=2' "$f")
  gh issue create --repo "$REPO" --title "$title" --label "$labels" --body "$body"
done
