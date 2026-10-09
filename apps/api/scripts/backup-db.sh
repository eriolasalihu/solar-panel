#!/bin/bash
# A full copy of the database (pg_dump, custom format), kept 14 days.
#
#   npm run db:backup                 make one now
#   BACKUP_DIR=/path npm run db:backup
#
# Restore one copy (replaces the database's contents; stop the API first):
#   pg_restore --clean --if-exists -d "<DATABASE_URL>" ~/Backups/solar-panel/acsolar-<date>.dump
#
# Run daily by ~/Library/LaunchAgents/com.acsolar.db-backup.plist.
set -euo pipefail

cd "$(dirname "$0")/.."
URL=$(grep '^DATABASE_URL=' .env | cut -d= -f2- | tr -d '"')
URL=${URL%%\?*} # pg_dump doesn't take Prisma's ?schema=public
DIR=${BACKUP_DIR:-$HOME/Backups/solar-panel}
KEEP_DAYS=14
PG_DUMP=$(command -v pg_dump || echo /opt/homebrew/opt/postgresql@17/bin/pg_dump)

mkdir -p "$DIR"
FILE="$DIR/$(basename "$URL")-$(date +%Y%m%d-%H%M%S).dump"
"$PG_DUMP" --format=custom --no-owner --file="$FILE.part" "$URL"
mv "$FILE.part" "$FILE"
find "$DIR" -name '*.dump' -mtime +$KEEP_DAYS -delete
echo "Backup: $FILE ($(du -h "$FILE" | cut -f1))"
