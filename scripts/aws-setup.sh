#!/bin/bash
# Installs and starts SkinCheck on a new Ubuntu server (AWS EC2).
# Safe to run again: it keeps your .env file and your database.
set -euo pipefail
REPO=https://github.com/Final-Innovation-ASS/skincheck.git
DIR=/opt/skincheck

[ "$(id -u)" = 0 ] || { echo "Run this with sudo."; exit 1; }
export DEBIAN_FRONTEND=noninteractive

# Extra memory on disk, so a small server can build the website.
if [ ! -f /swapfile ]; then
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile \
    && echo '/swapfile none swap sw 0 0' >> /etc/fstab || echo "No extra memory added. Continuing."
fi

# A new server may still be installing its own updates, so wait for them.
apt-get -o DPkg::Lock::Timeout=600 update
apt-get -o DPkg::Lock::Timeout=600 install -y git openssl curl ec2-instance-connect docker.io docker-compose-v2 docker-buildx

if [ -d "$DIR/.git" ]; then git -C "$DIR" pull --ff-only; else git clone "$REPO" "$DIR"; fi
cd "$DIR"

# First time only: make .env with a random database password. Nobody has to see or type it.
if [ ! -f .env ]; then
  (umask 077; sed "s/change-me/$(openssl rand -hex 24)/g" .env.example > .env)
fi
chmod 600 .env

docker compose up -d --build

for _ in $(seq 60); do
  if curl -fs http://localhost/api/health >/dev/null; then echo "SkinCheck is running."; exit 0; fi
  sleep 2
done
echo "SkinCheck did not start. See why with: cd $DIR && sudo docker compose logs app"
exit 1
