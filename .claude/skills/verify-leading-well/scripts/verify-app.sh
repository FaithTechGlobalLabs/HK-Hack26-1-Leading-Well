#!/usr/bin/env bash
# Leading Well verification harness: start, doctor and stop an isolated offline demo instance.
#
#   verify-app.sh start    build app/ and start a fresh production server with a seeded throwaway store
#   verify-app.sh doctor   read-only health check of the instance started by this run directory
#   verify-app.sh stop     stop the instance recorded in the run directory and remove scratch state
#
# Isolation: each run owns one port and one run directory. For a parallel run set both:
#   VERIFY_PORT=3311 VERIFY_RUN_DIR=/tmp/leading-well-verify-b verify-app.sh start
# Proof artifacts live outside the run directory (VERIFY_ARTIFACTS) and survive stop.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SKILL_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
REPO_DIR="$(cd "$SKILL_DIR/../../.." && pwd)"
APP_DIR="$REPO_DIR/app"

PORT="${VERIFY_PORT:-3310}"
RUN_DIR="${VERIFY_RUN_DIR:-/tmp/leading-well-verify}"
BASE="http://127.0.0.1:${PORT}"
DATA_FILE="$RUN_DIR/demo-db.json"
PID_FILE="$RUN_DIR/server.pid"
LOG_FILE="$RUN_DIR/server.log"
BUILD_LOG="$RUN_DIR/build.log"
STATE_FILE="$RUN_DIR/browser-state.json"
ARTIFACTS_DIR="${VERIFY_ARTIFACTS:-$APP_DIR/verify/proofs}"
RUN_ID="${VERIFY_RUN_ID:-$(date +%Y%m%d-%H%M%S)}"
PROOF_DIR="$ARTIFACTS_DIR/$RUN_ID"

usage() {
  echo "usage: $0 <start|doctor|stop>"
  echo "  env: VERIFY_PORT (default 3310), VERIFY_RUN_DIR (default /tmp/leading-well-verify),"
  echo "       VERIFY_ARTIFACTS (default app/verify/proofs), VERIFY_RUN_ID, VERIFY_SKIP_BUILD=1, VERIFY_KEEP_RUN=1"
}

alive() { [[ -n "${1:-}" ]] && kill -0 "$1" 2>/dev/null; }

# Is the port owned by one of our recorded server PIDs? Echoes the PID or nothing.
port_pid() { lsof -nP -iTCP:"$PORT" -sTCP:LISTEN -t 2>/dev/null | head -1 || true; }

recorded_pid() { [[ -f "$PID_FILE" ]] && cat "$PID_FILE" || true; }

# Next renames the process to "next-server (vX.Y.Z)", so identify our server by the
# next-server/next command plus ownership of the configured port (or the -p flag).
is_our_server() {
  local pid="$1"
  alive "$pid" || return 1
  local cmdline; cmdline="$(ps -p "$pid" -o command= 2>/dev/null | tr -s ' ' || true)"
  [[ "$cmdline" == *"next"* ]] || return 1
  [[ "$(port_pid)" == "$pid" || "$cmdline" == *"-p $PORT"* ]]
}

start() {
  local existing; existing="$(recorded_pid)"
  if alive "$existing"; then
    echo "FAIL: an instance is already running on port $PORT (pid $existing, run dir $RUN_DIR)." >&2
    echo "      Run '$0 stop' first, or choose another VERIFY_PORT and VERIFY_RUN_DIR." >&2
    exit 1
  fi
  local owner; owner="$(port_pid)"
  if [[ -n "$owner" ]]; then
    echo "FAIL: port $PORT is already in use by pid $owner (not started by this run dir)." >&2
    echo "      Set VERIFY_PORT to a free port and retry." >&2
    exit 1
  fi

  mkdir -p "$RUN_DIR" "$PROOF_DIR"
  rm -f "$PID_FILE" "$DATA_FILE" "$STATE_FILE" "$LOG_FILE" "$BUILD_LOG"

  if [[ "${VERIFY_SKIP_BUILD:-0}" != "1" ]]; then
    echo "Building app/ (production, offline demo env)…"
    if ! (cd "$APP_DIR" && env \
      NEXT_PUBLIC_SUPABASE_URL= NEXT_PUBLIC_SUPABASE_ANON_KEY= SUPABASE_SERVICE_ROLE_KEY= \
      OPENAI_API_KEY= MOCK_AI=1 NEXT_TELEMETRY_DISABLED=1 \
      npm run build >"$BUILD_LOG" 2>&1); then
      echo "FAIL: npm run build failed. Last lines of $BUILD_LOG:" >&2
      tail -n 30 "$BUILD_LOG" >&2
      exit 1
    fi
  fi

  (
    cd "$APP_DIR"
    nohup env \
      NEXT_PUBLIC_SUPABASE_URL= NEXT_PUBLIC_SUPABASE_ANON_KEY= SUPABASE_SERVICE_ROLE_KEY= \
      OPENAI_API_KEY= MOCK_AI=1 NEXT_TELEMETRY_DISABLED=1 \
      DEMO_DATA_FILE="$DATA_FILE" \
      node node_modules/next/dist/bin/next start -p "$PORT" \
      >"$LOG_FILE" 2>&1 &
    echo $! >"$PID_FILE"
  )
  local pid; pid="$(recorded_pid)"

  local ready=0
  for _ in $(seq 1 120); do
    if ! alive "$pid"; then
      echo "FAIL: server exited during startup. Last lines of $LOG_FILE:" >&2
      tail -n 30 "$LOG_FILE" >&2
      rm -f "$PID_FILE"
      exit 1
    fi
    if curl -fsS --max-time 2 "$BASE/api/health" 2>/dev/null | grep -q '"ok":true' \
      && curl -fsS --max-time 2 "$BASE/" 2>/dev/null | grep -q 'data-testid="demo-leader"' \
      && curl -fsS --max-time 2 "$BASE/care/demo-care" 2>/dev/null | grep -q 'data-testid="member-care-page"'; then
      ready=1
      break
    fi
    sleep 0.5
  done

  if [[ "$ready" != "1" ]]; then
    echo "FAIL: server did not become ready at $BASE within 60s. Last lines of $LOG_FILE:" >&2
    tail -n 30 "$LOG_FILE" >&2
    kill "$pid" 2>/dev/null || true
    rm -f "$PID_FILE"
    exit 1
  fi

  echo "READY base=$BASE"
  echo "pid=$pid"
  echo "run_dir=$RUN_DIR"
  echo "data_file=$DATA_FILE"
  echo "browser_state=$STATE_FILE"
  echo "proof_dir=$PROOF_DIR"
}

doctor() {
  local problems=0
  local pid; pid="$(recorded_pid)"

  if alive "$pid"; then
    echo "OK   process: pid $pid is alive"
  else
    echo "FAIL process: no live pid in $PID_FILE (start an instance first)"
    problems=$((problems + 1))
  fi

  if is_our_server "$pid"; then
    echo "OK   command: next server process on port $PORT (pid $pid)"
  elif alive "$pid"; then
    local cmdline; cmdline="$(ps -p "$pid" -o command= 2>/dev/null | tr -s ' ' || true)"
    echo "FAIL command: pid $pid is '$cmdline', not our next server on port $PORT"
    problems=$((problems + 1))
  fi

  local listener; listener="$(port_pid)"
  if [[ -n "$pid" && "$listener" == "$pid" ]]; then
    echo "OK   port $PORT: owned by pid $pid"
  else
    echo "FAIL port $PORT: listener is '${listener:-none}', expected pid '${pid:-none}'"
    problems=$((problems + 1))
  fi

  local health=""
  health="$(curl -fsS --max-time 3 "$BASE/api/health" 2>/dev/null || true)"
  if node -e 'const h=JSON.parse(process.argv[1]); process.exit(h.ok===true && h.storage==="demo" && h.ai==="mock" ? 0 : 1)' "$health" 2>/dev/null; then
    echo "OK   health: $health"
  else
    echo "FAIL health: ${health:-no response} (want {\"ok\":true,\"storage\":\"demo\",\"ai\":\"mock\"})"
    problems=$((problems + 1))
  fi

  local landing; landing="$(curl -fsS --max-time 5 "$BASE/" 2>/dev/null || true)"
  if [[ "$landing" == *'data-testid="demo-leader"'* && "$landing" == *'data-testid="demo-member-care"'* ]]; then
    echo "OK   landing: demo sign-in and member care entry rendered"
  else
    echo "FAIL landing: $BASE/ is not rendering the demo landing page"
    problems=$((problems + 1))
  fi

  if [[ -f "$DATA_FILE" ]] && node -e '
    const fs = require("fs");
    const d = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
    const ok = typeof d.version === "number" && Array.isArray(d.groups) && d.groups.length >= 2 &&
      Array.isArray(d.careLinks) && d.careLinks.some((l) => l.token === "demo-care");
    process.exit(ok ? 0 : 1);
  ' "$DATA_FILE" 2>/dev/null; then
    echo "OK   store: $DATA_FILE is seeded (groups + care link demo-care)"
  else
    echo "FAIL store: $DATA_FILE is missing, unreadable or not seeded"
    problems=$((problems + 1))
  fi

  if [[ -f "$APP_DIR/data/bibleproject.json" && -f "$APP_DIR/data/rightnow-sample.csv" ]]; then
    echo "OK   catalog data: bibleproject.json + rightnow-sample.csv present"
  else
    echo "FAIL catalog data: app/data seed files are missing"
    problems=$((problems + 1))
  fi

  if [[ -f "$APP_DIR/.next/BUILD_ID" ]]; then
    local newer; newer="$(find "$APP_DIR/src" "$APP_DIR/messages" "$APP_DIR/data" "$APP_DIR/package.json" "$APP_DIR/next.config.ts" \
      -newer "$APP_DIR/.next/BUILD_ID" -type f -print -quit 2>/dev/null || true)"
    if [[ -n "$newer" ]]; then
      echo "FAIL build: stale; $newer is newer than .next/BUILD_ID (run '$0 start' to rebuild)"
      problems=$((problems + 1))
    else
      echo "OK   build: current"
    fi
  else
    echo "FAIL build: app/.next/BUILD_ID missing (run '$0 start')"
    problems=$((problems + 1))
  fi

  echo "base=$BASE run_dir=$RUN_DIR proof_dir=$PROOF_DIR"
  if [[ "$problems" -gt 0 ]]; then
    echo "DOCTOR: $problems problem(s) — do not drive this instance." >&2
    exit 1
  fi
  echo "DOCTOR: OK"
}

stop() {
  local pid; pid="$(recorded_pid)"
  if alive "$pid"; then
    if is_our_server "$pid"; then
      kill "$pid" 2>/dev/null || true
      for _ in $(seq 1 50); do
        alive "$pid" || break
        sleep 0.2
      done
      if alive "$pid"; then kill -9 "$pid" 2>/dev/null || true; fi
      echo "Stopped pid $pid (port $PORT)."
    else
      local cmdline; cmdline="$(ps -p "$pid" -o command= 2>/dev/null | tr -s ' ' || true)"
      echo "Skipped pid $pid: '$cmdline' is not our next server on port $PORT." >&2
    fi
  else
    echo "No live instance recorded in $RUN_DIR."
  fi
  rm -f "$PID_FILE"
  if [[ "${VERIFY_KEEP_RUN:-0}" == "1" ]]; then
    echo "Kept run directory: $RUN_DIR"
  else
    rm -rf "$RUN_DIR"
    echo "Removed run directory: $RUN_DIR"
  fi
  echo "Proof artifacts kept at: $ARTIFACTS_DIR"
}

case "${1:-}" in
  start) start ;;
  doctor) doctor ;;
  stop) stop ;;
  *) usage >&2; exit 2 ;;
esac
