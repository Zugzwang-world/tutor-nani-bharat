#!/bin/bash
# G2: the no-keys Docker check, on a fresh clone of a git ref.
#
#   scripts/selftest/docker-check.sh <git-ref> [port]        (port defaults to 3000)
#
# 1. A fresh `git clone` of this repo's origin (its local path if there is no origin) into out/docker-check/ and a checkout of <git-ref>.
#    A fresh clone has no .env, so this is the no-keys build: the app runs from content/ in memory, every keyed feature says "key not set".
# 2. `docker compose up --build -d` under its own project name and image tag (tnb-check-<pid>), so nothing of the founder's is touched.
#    The clone's compose file gets that image tag and the port you asked for; nothing else changes.
# 3. Waits for http://localhost:<port>, then runs docker-pages.mjs (Playwright, from scripts/selftest/.cache/pw): the six pages
#    (/, /stage, /toy, /home-base, /presenter, /pitch.html) render with no page errors and the "Running without keys" note, and on
#    /stage a typed line plus Enter and a simulated Flow paste each answer "key not set".
# 4. Always, even on failure: `docker compose down --rmi all -v` for that project only, the image tag, and the clone. No system-wide prune
#    (the BuildKit cache and the node base image stay, as they do after any build).
#
# One line per check: PASS or FAIL, then the name and the detail. Exit 0 only if every check passed (2: it refused to start, or never got going).
# Refuses to start below 6 GB free on the home volume. macOS bash 3.2, no `timeout` (perl's alarm).
set -u

REF="${1:-}"
PORT="${2:-3000}"
if [ -z "$REF" ]; then
  echo "usage: scripts/selftest/docker-check.sh <git-ref> [port]" >&2
  exit 2
fi
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
export PATH="/Applications/Docker.app/Contents/Resources/bin:$PATH"   # docker, and the credential helper the build calls
if ! command -v docker >/dev/null 2>&1; then
  echo "FAIL docker | the docker CLI was not found (install or start Docker Desktop)"
  exit 2
fi
NAME="tnb-check-$$"
WORK="$ROOT/out/docker-check/$NAME"
CLONE="$WORK/repo"
PW_DIR="$ROOT/scripts/selftest/.cache/pw"
PW_VERSION="1.64.1"
FAILS=0
UP=0
T0=$(date +%s)

line() { echo "$1 $2 | $3"; }
pass() { line PASS "$1" "$2"; }
fail() { line FAIL "$1" "$2"; FAILS=$((FAILS + 1)); }
free_gb() { df -k "$HOME" | awk 'NR==2 { printf "%d", $4 / 1048576 }'; }
compose() { (cd "$CLONE" && env -u NEXT_PUBLIC_SUPABASE_URL -u NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY docker compose -p "$NAME" "$@"); }

cleanup() {
  if [ -d "$CLONE" ]; then
    compose down --rmi all -v --remove-orphans >"$WORK/down.log" 2>&1
    docker image rm -f "$NAME" >/dev/null 2>&1
  fi
  rm -rf "$WORK"
  rmdir "$ROOT/out/docker-check" 2>/dev/null
  echo "cleanup | removed project $NAME (containers, volumes, image) and the clone; free space now $(free_gb) GB"
}
trap cleanup EXIT
trap 'exit 2' INT TERM

FREE=$(free_gb)
if [ "$FREE" -lt 6 ]; then
  echo "FAIL disk | only $FREE GB free on the home volume; the build needs 6 GB. Free some space and run it again."
  trap - EXIT
  exit 2
fi
mkdir -p "$WORK"
# ~/.docker/config.json names a credential helper (docker-credential-desktop) that needs the macOS keychain and hangs forever in an
# unattended or sandboxed shell (the build then sits at "resolve image config" for good). A public build needs no login, so use a private
# config that has the same context and plugins and no credential helper. DOCKER_CHECK_USER_CONFIG=1 keeps your own.
if [ -z "${DOCKER_CONFIG:-}" ] && [ "${DOCKER_CHECK_USER_CONFIG:-0}" != "1" ]; then
  mkdir -p "$WORK/dockercfg"
  CTX="$(docker context show 2>/dev/null || echo default)"
  printf '{"auths":{},"currentContext":"%s"}\n' "$CTX" >"$WORK/dockercfg/config.json"
  [ -d "$HOME/.docker/cli-plugins" ] && ln -s "$HOME/.docker/cli-plugins" "$WORK/dockercfg/cli-plugins"
  [ -d "$HOME/.docker/contexts" ] && ln -s "$HOME/.docker/contexts" "$WORK/dockercfg/contexts"
  export DOCKER_CONFIG="$WORK/dockercfg"
fi
if ! perl -e 'alarm shift; exec @ARGV' 60 docker info >/dev/null 2>&1; then
  echo "FAIL docker | the Docker daemon is not answering (start Docker Desktop)"
  trap - EXIT
  rm -rf "$WORK"
  exit 2
fi
if curl -s -o /dev/null --max-time 2 "http://localhost:$PORT/"; then
  echo "FAIL port | something already answers on port $PORT; pass another port as the second argument"
  trap - EXIT
  exit 2
fi
echo "start | ref $REF, port $PORT, project $NAME, $FREE GB free"

# ---- 1. a fresh clone
URL="$(git -C "$ROOT" remote get-url origin 2>/dev/null || true)"
[ -n "$URL" ] || URL="$ROOT"
mkdir -p "$WORK"
if ! git clone --quiet "$URL" "$CLONE" >"$WORK/clone.log" 2>&1; then
  fail clone "git clone of $URL failed: $(tail -n 2 "$WORK/clone.log" | tr '\n' ' ')"
  exit 2
fi
if ! (cd "$CLONE" && { git checkout --quiet --detach "origin/$REF" 2>/dev/null || git checkout --quiet --detach "$REF" 2>/dev/null; }); then
  fail checkout "ref $REF is not on origin (push the branch, or pass a commit that is)"
  exit 2
fi
SHA="$(cd "$CLONE" && git rev-parse --short HEAD)"
if [ -e "$CLONE/.env" ] || [ -e "$CLONE/apps/web/.env.local" ]; then
  fail clone "the clone has an env file: not a no-keys build"
  exit 2
fi
pass clone "fresh clone at $SHA ($REF), no env file"

# ---- 2. the compose file: this run's image tag and port, nothing else
sed -e "s|image: tutor-nani-bharat-web|image: $NAME|" -e "s|\"3000:3000\"|\"$PORT:3000\"|" "$CLONE/docker-compose.yml" >"$WORK/compose.out" && cp "$WORK/compose.out" "$CLONE/docker-compose.yml"
if ! grep -q "image: $NAME" "$CLONE/docker-compose.yml" || ! grep -q "\"$PORT:3000\"" "$CLONE/docker-compose.yml"; then
  fail compose "docker-compose.yml in $SHA no longer has the image and port lines this script rewrites; update docker-check.sh"
  exit 2
fi

echo "build | docker compose up --build -d (a few minutes the first time) ..."
B0=$(date +%s)
if ! perl -e 'alarm shift; exec @ARGV' 1500 bash -c "cd '$CLONE' && env -u NEXT_PUBLIC_SUPABASE_URL -u NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY docker compose -p '$NAME' up --build -d" >"$WORK/up.log" 2>&1; then
  fail build "docker compose up --build failed after $(( $(date +%s) - B0 )) s: $(tail -n 6 "$WORK/up.log" | tr '\n' ' ' | cut -c1-600)"
  exit 2
fi
UP=1
pass build "image $NAME built and started in $(( $(date +%s) - B0 )) s; $(free_gb) GB free after the build"

# ---- 3. wait for the server, then the pages
W0=$(date +%s)
CODE=000
while [ $(( $(date +%s) - W0 )) -lt 120 ]; do
  CODE="$(curl -s -o /dev/null -w '%{http_code}' --max-time 3 "http://localhost:$PORT/" || true)"
  [ "$CODE" = "200" ] && break
  sleep 2
done
if [ "$CODE" != "200" ]; then
  fail serve "http://localhost:$PORT/ answered $CODE after 120 s; container log: $(compose logs --tail 8 web 2>&1 | tr '\n' ' ' | cut -c1-500)"
  exit 2
fi
pass serve "http://localhost:$PORT/ answered 200 after $(( $(date +%s) - W0 )) s"

if [ ! -d "$PW_DIR/node_modules/playwright" ]; then
  echo "playwright | installing playwright@$PW_VERSION into $PW_DIR (once)"
  mkdir -p "$PW_DIR" && npm install --prefix "$PW_DIR" "playwright@$PW_VERSION" --no-audit --no-fund --silent
fi
PAGES_OUT="$WORK/pages.out"
node "$HERE/docker-pages.mjs" "$PW_DIR" "http://localhost:$PORT" >"$PAGES_OUT" 2>"$WORK/pages.err"
PAGES_RC=$?
cat "$PAGES_OUT"
FAILS=$((FAILS + $(grep -c '^FAIL ' "$PAGES_OUT")))
if [ "$PAGES_RC" -ne 0 ] && ! grep -q '^FAIL ' "$PAGES_OUT"; then
  fail pages "docker-pages.mjs exited $PAGES_RC: $(tail -n 3 "$WORK/pages.err" | tr '\n' ' ' | cut -c1-300)"
fi

# ---- 4. the verdict (the cleanup runs on exit)
echo "done | $FAILS failed check(s) in $(( $(date +%s) - T0 )) s"
if [ "$FAILS" -eq 0 ]; then exit 0; else exit 1; fi
