#!/bin/sh
# Runs in the "backup" service of docker-compose.prod.yml: a dump of the database and an archive
# of the uploaded screenshots, once every BACKUP_INTERVAL_HOURS, kept for BACKUP_KEEP_DAYS.
# Files land in ./backups on the server; copy that folder off the machine as well (see
# docs/deployment.md), a backup on the same disk doesn't survive the disk.
#
# Run once by hand:  docker compose -f docker-compose.yml -f docker-compose.prod.yml run --rm backup once
set -eu

KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"
INTERVAL_HOURS="${BACKUP_INTERVAL_HOURS:-24}"
export PGPASSWORD="$POSTGRES_PASSWORD"

log() { echo "$(date -u +%Y-%m-%dT%H:%M:%SZ) backup: $*"; }

backup() {
  stamp="$(date -u +%Y%m%d-%H%M%S)"
  # Written under a temporary name first, so a half-written file is never taken for a backup
  pg_dump -h postgres -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom \
    --file="/backups/db-$stamp.dump.partial"
  mv "/backups/db-$stamp.dump.partial" "/backups/db-$stamp.dump"
  tar -C /uploads -czf "/backups/uploads-$stamp.tar.gz.partial" .
  mv "/backups/uploads-$stamp.tar.gz.partial" "/backups/uploads-$stamp.tar.gz"
  log "wrote db-$stamp.dump ($(du -h "/backups/db-$stamp.dump" | cut -f1)) and uploads-$stamp.tar.gz ($(du -h "/backups/uploads-$stamp.tar.gz" | cut -f1))"

  find /backups -maxdepth 1 \( -name 'db-*.dump' -o -name 'uploads-*.tar.gz' \) -mtime +"$KEEP_DAYS" -print -delete \
    | while read -r old; do log "removed $old (older than $KEEP_DAYS days)"; done
  find /backups -maxdepth 1 -name '*.partial' -mmin +60 -delete
}

if [ "${1:-}" = "once" ]; then
  backup
  exit 0
fi

log "every $INTERVAL_HOURS h, keeping $KEEP_DAYS days"
while true; do
  backup || log "FAILED, trying again next round"
  sleep "$((INTERVAL_HOURS * 3600))"
done
