#!/bin/bash
set -e

while true; do
    PORT=$(( RANDOM % 16384 + 49152 ))

    if ! lsof -nP -iTCP:"$PORT" -sTCP:LISTEN > /dev/null; then
        break
    fi
done

TONHALLE_LISTEN_PORT="${PORT}" mise run dev > /dev/null 2>&1 &
PID=$!

trap 'kill $PID' EXIT

COUNT=0
LIMIT=30
until curl -f localhost:${PORT}/health > /dev/null 2>&1; do
  echo "Waiting for Tonhalle to start..."

  COUNT=$((COUNT + 1))
  if [ $COUNT -gt $LIMIT ]; then
    echo "Tonhalle did not start within $LIMIT seconds. Exiting."
    exit 1
  fi

  sleep 1
done

echo "Tonhalle is up and running! Starting Schemathesis tests..."

PYTHONDONTWRITEBYTECODE=1 schemathesis run ../../contracts/api/openapi.yaml --url http://localhost:${PORT}/api/v0
