#!/usr/bin/env bash
# Builds the 3D viewer of the Dakar-style front into assets/front-3d/.
# Needs Node.js. Only run it after changing main.js or index.html here.
set -euo pipefail
cd "$(dirname "$0")"
npm install --no-package-lock --no-audit --no-fund
npx esbuild main.js --bundle --minify --format=esm --target=es2022 --outfile=../../assets/front-3d/app.js
cp index.html ../../assets/front-3d/index.html
