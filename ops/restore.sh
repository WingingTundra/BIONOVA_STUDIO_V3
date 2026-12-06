#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
archive="$(realpath "${1:?Usage: ./ops/restore.sh /path/to/bionova-backup.tar.gz}")"
[ -f "$archive" ] || { echo 'Backup not found'; exit 1; }
tar -tzf "$archive" | awk '$0 ~ /(^\/|(^|\/)\.\.($|\/))/ {bad=1} $0 !~ /^(runtime(\/|$)|BACKUP-MANIFEST.json$)/ {bad=1} END {exit bad}'
# Only normal files and directories are accepted; restore never follows archived links.
if tar -tvzf "$archive" | awk 'substr($0,1,1)!="-" && substr($0,1,1)!="d" {bad=1} END {exit !bad}'; then echo 'Links or special files in backup are rejected'; exit 1; fi
scratch="$(mktemp -d)"
swapped=0
completed=0
previous=""
cleanup() {
  rm -rf "$scratch"
  if [ "$swapped" = 1 ] && [ "$completed" = 0 ]; then
    if [ -d runtime ]; then mv runtime "runtime.failed-restore-$(date -u +%Y%m%dT%H%M%SZ)"; fi
    if [ -n "$previous" ] && [ -d "$previous" ]; then mv "$previous" runtime; fi
    docker compose up -d app || true
    echo 'Restore failed; previous runtime was preserved/restarted.' >&2
  fi
}
trap cleanup EXIT
tar -xzf "$archive" -C "$scratch" --no-same-owner
[ -f "$scratch/runtime/data/db.json" ] && [ -f "$scratch/runtime/data/questions.sqlite" ] || { echo 'Incomplete database backup'; exit 1; }
docker compose stop app
previous="runtime.before-restore-$(date -u +%Y%m%dT%H%M%SZ)"
if [ -d runtime ]; then mv runtime "$previous"; fi
mv "$scratch/runtime" runtime
swapped=1
# Revoke old sessions restored from an offline snapshot.
docker compose run --rm --no-deps --entrypoint node app --import tsx --input-type=module -e "import fs from 'node:fs';import {openCore,sealCore} from './backend/v3Vault.ts';const p='/app/data/db.json';const raw=JSON.parse(fs.readFileSync(p));if(!raw.encryptedV3)throw Error('Encrypted v3 backup required');const d=openCore(raw);d.sessions=[];fs.writeFileSync(p,JSON.stringify(sealCore(d)),{mode:0o600});"
docker compose up -d app
completed=1
echo "Restore completed. Previous data remains in $previous."
