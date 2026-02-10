#!/usr/bin/env bash
set -euo pipefail

CONTAINER_NAME="payroll-mysql"
DB_NAME="payroll_db"
DB_ROOT_PASSWORD="${DB_ROOT_PASSWORD:-rootpassword}"
DB_USER="${DB_USER:-payroll_user}"
DB_PASSWORD="${DB_PASSWORD:-payroll_password}"
HOST_PORT="${HOST_PORT:-3306}"
VOLUME_NAME="${VOLUME_NAME:-payroll_mysql_data}"

echo "Checking Docker availability..."
command -v docker >/dev/null 2>&1 || { echo "Docker is not installed. Install Docker and try again."; exit 1; }

if docker ps -a --format '{{.Names}}' | grep -Eq "^${CONTAINER_NAME}$"; then
  if docker ps --format '{{.Names}}' | grep -Eq "^${CONTAINER_NAME}$"; then
    echo "Container ${CONTAINER_NAME} is already running."
  else
    echo "Starting existing container ${CONTAINER_NAME}..."
    docker start "${CONTAINER_NAME}"
  fi
else
  echo "Creating new MySQL container ${CONTAINER_NAME}..."
  docker run -d --name "${CONTAINER_NAME}" \
    -e MYSQL_ROOT_PASSWORD="${DB_ROOT_PASSWORD}" \
    -e MYSQL_DATABASE="${DB_NAME}" \
    -e MYSQL_USER="${DB_USER}" \
    -e MYSQL_PASSWORD="${DB_PASSWORD}" \
    -p "${HOST_PORT}:3306" \
    -v "${VOLUME_NAME}":/var/lib/mysql \
    mysql:8
fi

echo "Waiting for MySQL to initialize..."
sleep 15
echo "Ensuring user authentication plugin compatibility (mysql_native_password)..."
docker exec "${CONTAINER_NAME}" mysql -u root -p"${DB_ROOT_PASSWORD}" -e "ALTER USER '${DB_USER}'@'%' IDENTIFIED WITH mysql_native_password BY '${DB_PASSWORD}';FLUSH PRIVILEGES;" >/dev/null 2>&1 || true

if [ -f ".env" ]; then
  if grep -q '^DATABASE_URL=' .env; then
    sed -i '/^DATABASE_URL=/d' .env || true
  fi
  echo "DATABASE_URL=\"mysql://${DB_USER}:${DB_PASSWORD}@127.0.0.1:3306/${DB_NAME}\"" >> .env
  echo ".env updated with DATABASE_URL"
fi

echo "Docker-based MySQL setup complete."
exit 0
