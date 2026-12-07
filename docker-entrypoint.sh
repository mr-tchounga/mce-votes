#!/bin/bash
set -euo pipefail
cd /app
exec >> /app/app.log 2>&1
echo "----- $(date -Is) Node $(node -v) -----"
if [ ! -x node_modules/.bin/next ] || [ ! -f .next/BUILD_ID ]; then
  npm install
fi
if [ ! -f .next/BUILD_ID ]; then
  echo "Building Next.js"
  npm run build -- --webpack
fi
echo "Serving on 0.0.0.0:3000"
exec npm start -- -H 0.0.0.0 -p 3000
