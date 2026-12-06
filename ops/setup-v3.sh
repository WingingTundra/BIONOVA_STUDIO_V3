#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
if [ ! -f .env ]; then cp .env.example .env; fi
if ! grep -Eq '^DATA_ENCRYPTION_KEY=[a-fA-F0-9]{64}$' .env; then
 if [ -f runtime/data/db.json ] && grep -q 'encryptedV3' runtime/data/db.json; then
  echo 'Encrypted database exists: restore its original DATA_ENCRYPTION_KEY; no new key generated.' >&2; exit 1
 fi
 secret_value=$(openssl rand -hex 32)
 printf '\nDATA_ENCRYPTION_KEY=%s\n' "$secret_value" >> .env
fi
chmod 600 .env
echo 'Configuration ready. Keep .env separately and privately. Never replace its key for an existing database.'
