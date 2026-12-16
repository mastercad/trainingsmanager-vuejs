#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/../.."
database=$(sed -n 's/^DATABASE_URL="\(.*\)"$/\1/p' .env.test)
case "$database" in
  mysql://*@mysql_tests:3306/trainingsmanager-vuejs_test\?*) ;;
  *) echo "Die Konfiguration verweist nicht auf die isolierte Testdatenbank." >&2; exit 1 ;;
esac
if [[ -z "${TRAINING_ADMIN_E2E_PASSWORD:-}" ]]; then
  TRAINING_ADMIN_E2E_PASSWORD=$(docker compose exec -T php-fpm cat /application/var/test-fixture-password)
fi
port=18778
temporary=$(docker compose exec -T php-fpm mktemp -d /tmp/tm-admin-e2e.XXXXXXXX)
temporary=${temporary//$'\r'/}
case "$temporary" in /tmp/tm-admin-e2e.*) ;; *) exit 1 ;; esac

cleanup() {
  docker compose exec -T php-fpm sh -c '
    dir=$1
    if test -r "$dir/pid"; then
      read -r pid < "$dir/pid"
      case "$(tr "\000" " " < "/proc/$pid/cmdline" 2>/dev/null)" in
        *"$dir/router.php"*) kill "$pid" ;;
      esac
    fi
    rm -rf -- "$dir"
  ' sh "$temporary"
}
trap cleanup EXIT

docker compose exec -T php-fpm sh -c 'cat > "$1/router.php"; mkdir "$1/public"' sh "$temporary" <<'PHP'
<?php
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$test = getenv('APP_ENV') === 'test'
    && preg_match('~@mysql_tests:3306/trainingsmanager-vuejs_test\?~', getenv('DATABASE_URL'));
if (!$test) {
    http_response_code(500);
    exit;
}
if ($path === '/__training_e2e') {
    header('Content-Type: application/json');
    echo '{"isolated":true}';
    return;
}
if (str_starts_with($path, '/uploads/') || str_starts_with($path, '/images/content/dynamic/')) {
    $root = getenv('TRAINING_E2E_PUBLIC_DIRECTORY');
    $file = realpath($root . rawurldecode($path));
    if ($file !== false && str_starts_with($file, $root . '/') && is_file($file)) {
        header('Content-Type: ' . mime_content_type($file));
        readfile($file);
        return;
    }
}
if ($path !== '/' && is_file('/application/public' . $path)) return false;
require '/application/public/index.php';
PHP

docker compose exec -T -e APP_ENV=test -e DATABASE_URL="$database" -e TEST_MAILER_DSN=smtp://mailhog:1025 \
  -e TRAINING_E2E_SIGN_IN="${TRAINING_E2E_SIGN_IN:-0}" -e KADERBLICK_SSO_ENABLED="${TRAINING_E2E_SIGN_IN:-0}" \
  -e SSO_GOOGLE_CLIENT_ID="${TRAINING_E2E_GOOGLE_ID:-}" -e SSO_GOOGLE_CLIENT_SECRET="${TRAINING_E2E_GOOGLE_SECRET:-}" \
  -e SSO_GOOGLE_REDIRECT_URI=https://trainingsmanager.org/api/auth/google/callback \
  -e TRAINING_E2E_PUBLIC_DIRECTORY="$temporary/public" php-fpm sh -c '
    echo $$ > "$1/pid"
    exec nice -n 12 php -d display_errors=0 -S "0.0.0.0:$2" -t public "$1/router.php"
  ' sh "$temporary" "$port" >/tmp/tm-admin-backend-server.log 2>&1 &

address=$(docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' "$(docker compose ps -q php-fpm)")
origin="http://$address:$port"
for attempt in $(seq 1 30); do
  if curl -sf "$origin/__training_e2e" >/dev/null; then break; fi
  sleep 1
done
curl -sf "$origin/__training_e2e" >/dev/null
TRAINING_ADMIN_E2E_URL="$origin" TRAINING_E2E_URL="$origin" \
  TRAINING_E2E_SMTP_URL="${TRAINING_E2E_SMTP_URL:-http://127.0.0.1:58001}" \
  TRAINING_ADMIN_E2E_USER="${TRAINING_ADMIN_E2E_USER:-test@example.com}" \
  TRAINING_ADMIN_E2E_PASSWORD="$TRAINING_ADMIN_E2E_PASSWORD" \
  TRAINING_E2E_CHROME="${TRAINING_E2E_CHROME:-/usr/bin/google-chrome}" \
  nice -n 12 npm run test:e2e -- "${TRAINING_E2E_SPEC:-tests/browser/admin-backend.spec.js}" --workers=1 "$@"
