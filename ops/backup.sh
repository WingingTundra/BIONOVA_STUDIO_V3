#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
mkdir -p backups
name="backups/bionova-offline-$(date -u +%Y%m%dT%H%M%SZ).tar.gz"
[ -f runtime/data/db.json ] && [ -f runtime/data/questions.sqlite ] || { echo 'No initialized runtime data.'; exit 1; }
docker compose stop app
trap 'docker compose up -d app >/dev/null' EXIT
tar --exclude='runtime/data/full-backups' --exclude='runtime/data/question-backups' -czf "$name.tmp" runtime
mv "$name.tmp" "$name"
echo "Backup saved: $name"
