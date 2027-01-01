#!/bin/bash
# Saves the website address and the Google keys in .env on the server, then restarts SkinCheck.
# Press Enter at any question to keep the value that is already saved.
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Run this with sudo."; exit 1; }
cd "$(dirname "$0")/.."
[ -f .env ] || { echo ".env is missing. Run scripts/aws-setup.sh first."; exit 1; }

save() { # name, value
  local tmp; tmp=$(mktemp .env.XXXXXX); chmod 600 "$tmp"
  grep -v "^$1=" .env > "$tmp" || true
  printf '%s=%s\n' "$1" "$2" >> "$tmp"
  mv "$tmp" .env
}
bad() { echo "$1 Nothing was changed."; exit 1; }

read -rp "CloudFront address (https://....cloudfront.net): " url
read -rp "Google client ID: " id
read -rsp "Google client secret (stays hidden while you paste): " secret; echo
read -rp "Your own Gmail address, to become admin: " admin

url=${url// /}; id=${id// /}; secret=${secret// /}; admin=${admin// /}
if [ -n "$url" ]; then
  url=${url#http://}; url=https://${url#https://}; url=${url%%/}
  [[ $url =~ ^https://[A-Za-z0-9.-]+\.[a-z]+$ ]] || bad "That address does not look right."
fi
[ -z "$id" ] || [[ $id == *.apps.googleusercontent.com ]] || bad "The client ID should end with .apps.googleusercontent.com."
[ -z "$secret" ] || [[ $secret =~ ^[A-Za-z0-9_-]+$ ]] || bad "The client secret does not look right."
[ -z "$admin" ] || [[ $admin =~ ^[A-Za-z0-9._%+,@-]+$ ]] || bad "That email address does not look right."

[ -z "$url" ] || { save PUBLIC_URL "$url"; save TRUST_PROXY 1; }
[ -z "$id" ] || save GOOGLE_CLIENT_ID "$id"
[ -z "$secret" ] || save GOOGLE_CLIENT_SECRET "$secret"
[ -z "$admin" ] || save ADMIN_EMAILS "$admin"

docker compose up -d
address=$(grep '^PUBLIC_URL=' .env | cut -d= -f2-)
echo
echo "Saved. In Google, the authorized redirect URI must be exactly:"
echo "  $address/api/auth/google/callback"
