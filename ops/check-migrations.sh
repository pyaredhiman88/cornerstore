#!/bin/sh
# A pull request's new migrations may only add. Dropping, renaming, emptying or changing a column's type
# needs a reason, on a line of the description that starts with "Destructive:".
set -eu
FILES=$(git diff --name-only --diff-filter=A "$BASE" HEAD -- 'apps/api/prisma/migrations/*/migration.sql')
if [ -z "$FILES" ]; then echo "No new migrations."; exit 0; fi

FOUND=$(grep -inE 'DROP (TABLE|COLUMN)|RENAME|TRUNCATE|ALTER COLUMN .* TYPE' $FILES || true)
if [ -z "$FOUND" ]; then echo "The new migrations only add. Good."; exit 0; fi

echo "Destructive migration:"
echo "$FOUND"
if printf '%s\n' "$BODY" | grep -q '^Destructive:'; then echo "Explained in the description. Allowed."; exit 0; fi
echo "::error::Destructive migration. Say why it's safe on a line starting with 'Destructive:' in the description."
exit 1
