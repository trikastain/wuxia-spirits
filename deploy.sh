#!/usr/bin/env bash
# Deploy Wuxia Spirits ke GitHub Pages.
# Butuh: GITHUB_TOKEN (classic token scope: repo) dan GH_REPO=owner/repo.
# Contoh:
#   GITHUB_TOKEN=*** GH_REPO=username/wuxia-spirits ./deploy.sh
set -euo pipefail
cd "$(dirname "$0")"

: "${GITHUB_TOKEN:?set GITHUB_TOKEN dulu}"
: "${GH_REPO:?set GH_REPO=owner/repo dulu}"

python3 tools/build_single.py
mkdir -p docs
cp -f wuxia-spirits.html docs/index.html
touch docs/.nojekyll

git init -q
git checkout -B main 2>/dev/null || git checkout main 2>/dev/null || true
git add .
git -c user.name="Wuxia Spirits" \
    -c user.email="wuxia-spirits@users.noreply.github.com" \
    commit -m "Deploy Wuxia Spirits" || true

git remote remove origin 2>/dev/null || true
git remote add origin "https://github.com/${GH_REPO}.git"
git -c http.extraHeader="AUTHORIZATION: basic $(printf 'x-access-token:%s' "$GITHUB_TOKEN" | base64 -w0)" \
  push -u origin main

# Aktifkan Pages dari folder /dist (abaikan jika sudah aktif).
curl -fsSL \
  -H "Authorization: Bearer ${GITHUB_TOKEN}" \
  -H "Accept: application/vnd.github+json" \
  -X POST \
  "https://api.github.com/repos/${GH_REPO}/pages" \
  -d '{"source":{"branch":"main","path":"/docs"}}' >/dev/null 2>&1 || true

echo "Live: https://${GH_REPO%%/*}.github.io/${GH_REPO#*/}/"