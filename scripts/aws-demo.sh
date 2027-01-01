#!/bin/bash
# Turns the "Demo: view as" bar on or off:  sudo /opt/skincheck/scripts/aws-demo.sh off
# Off also closes the demo accounts. Real accounts are not changed.
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Run this with sudo."; exit 1; }
cd "$(dirname "$0")/.."
case "${1:-}" in on) value=true ;; off) value=false ;; *) echo "Use: aws-demo.sh on   or   aws-demo.sh off"; exit 1 ;; esac
[ -f .env ] || { echo ".env is missing. Run scripts/aws-setup.sh first."; exit 1; }
tmp=$(mktemp .env.XXXXXX); chmod 600 "$tmp"
grep -v '^DEMO_MODE=' .env > "$tmp" || true
echo "DEMO_MODE=$value" >> "$tmp"
mv "$tmp" .env
docker compose up -d
echo "The demo bar is now $1."
