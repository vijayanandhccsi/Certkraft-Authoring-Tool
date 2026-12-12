#!/bin/sh
set -eu

mysql -u root -p"$MYSQL_ROOT_PASSWORD" <<EOSQL
GRANT ALL PRIVILEGES ON \`prisma_migrate_shadow_db%\`.* TO '${MYSQL_USER}'@'%';
FLUSH PRIVILEGES;
EOSQL
