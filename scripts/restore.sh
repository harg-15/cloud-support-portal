#!/bin/sh
# Puts a backup from ./backups back: the database and the uploaded screenshots.
# Everything written since that backup is lost, so stop and think first.
#
#   scripts/restore.sh 20261213-020000            (the stamp in the file names)
#
# Uses the same compose files as the running system; set COMPOSE to change them, e.g.
#   COMPOSE="docker compose" scripts/restore.sh 20261213-020000   (development)
set -eu

stamp="${1:?usage: scripts/restore.sh <stamp>, e.g. 20261213-020000 (see ls backups/)}"
dump="backups/db-$stamp.dump"
files="backups/uploads-$stamp.tar.gz"
COMPOSE="${COMPOSE:-docker compose -f docker-compose.yml -f docker-compose.prod.yml}"
[ -f "$dump" ] || { echo "No $dump"; exit 1; }
[ -f "$files" ] || { echo "No $files"; exit 1; }

printf 'This replaces ALL tickets and screenshots with the backup from %s. Type "restore" to go on: ' "$stamp"
read -r answer
[ "$answer" = "restore" ] || { echo "Nothing changed."; exit 1; }

# The API stays down while the data is swapped, so nobody writes into a half-restored database
$COMPOSE --profile app stop backend
$COMPOSE exec -T postgres sh -c 'pg_restore --clean --if-exists --no-owner -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < "$dump"
$COMPOSE --profile app run --rm --no-deps -T --entrypoint sh -v "$PWD/backups:/backups:ro" backend \
  -c "find /app/uploads -mindepth 1 -delete && tar -C /app/uploads -xzf /backups/uploads-$stamp.tar.gz"
$COMPOSE --profile app start backend
echo "Restored $stamp."
