#!/usr/bin/env bash
set -euo pipefail
echo 'This legacy v1 importer is disabled in v3. Use the prepared encrypted v3 runtime and its original DATA_ENCRYPTION_KEY. No existing service or data was changed.' >&2
exit 1
