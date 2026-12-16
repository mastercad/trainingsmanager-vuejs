#!/usr/bin/env bash
set -euo pipefail
umask 077

cd /var/www/trainingsmanager.org
export APP_IMAGE=${1:?expected an immutable image reference}
[[ "$APP_IMAGE" =~ ^ghcr\.io/mastercad/trainingsmanager-vuejs@sha256:[a-f0-9]{64}$ ]]
compose=(docker compose --project-name trainingsmanager --env-file .env -f compose.production.yml)
current=$("${compose[@]}" ps --status running -q app)
[[ -n "$current" ]]
temporary=$(mktemp -d)
trap 'rm -rf -- "$temporary"' EXIT

"${compose[@]}" config --quiet
if ! "${compose[@]}" config --format json | jq -e '
  .services.app.environment |
  (.SSO_GOOGLE_CLIENT_ID // "" | length > 0) and
  (.SSO_GOOGLE_CLIENT_SECRET // "" | length > 0) and
  .SSO_GOOGLE_REDIRECT_URI == "https://trainingsmanager.org/api/auth/google/callback" and
  ((.KADERBLICK_SSO_ENABLED | tostring) == "1" or (.KADERBLICK_SSO_ENABLED | tostring) == "true")
' >/dev/null; then
    echo "Production Google and Kaderblick sign-in must be configured before this release." >&2
    exit 1
fi
"${compose[@]}" config --format json | jq -e --arg image "$APP_IMAGE" '
  .services.app | .image == $image and
  (.environment.MAILER_DSN // "" | length > 0) and
  (.environment.MAILER_DSN | startswith("null:") | not) and
  (.environment.ACCOUNT_MAIL_FROM // "" | length > 0) and
  .environment.ACCOUNT_RESET_ORIGIN == "https://trainingsmanager.org"
' >/dev/null

# Read database credentials only inside the server and keep them off command lines.
docker exec "$current" php -r '
    $parts = parse_url((string) getenv("DATABASE_URL"));
    $name = rawurldecode(ltrim($parts["path"] ?? "", "/"));
    if (($parts["scheme"] ?? "") !== "mysql" || !preg_match("/^[A-Za-z0-9_-]+$/D", $name)) {
        exit(1);
    }
    $host = trim((string) ($parts["host"] ?? ""), "[]");
    $addresses = filter_var($host, FILTER_VALIDATE_IP) ? [$host] : gethostbynamel($host);
    if (!is_array($addresses) || count($addresses) !== 1) {
        fwrite(STDERR, "Cannot identify a unique database address from DATABASE_URL.\n");
        exit(1);
    }
    echo $name, PHP_EOL, $addresses[0], PHP_EOL, "[client]", PHP_EOL;
    foreach (["host" => "host", "port" => "port", "user" => "user", "pass" => "password"] as $key => $option) {
        if (isset($parts[$key])) {
            $value = rawurldecode((string) $parts[$key]);
            echo $option, "=", json_encode($value, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE), PHP_EOL;
        }
    }
' >"$temporary/mysql"
{
    read -r database
    read -r database_ip
} <"$temporary/mysql"

networks=$(docker inspect "$current" | jq -er '.[0].NetworkSettings.Networks | keys[]')
mapfile -t app_networks <<<"$networks"
database_container=$(docker network inspect "${app_networks[@]}" | jq -er --arg ip "$database_ip" '
    [ .[].Containers // {} | to_entries[]
      | select([.value.IPv4Address, .value.IPv6Address] | map((. // "") | split("/")[0]) | index($ip))
      | .key ] | unique
    | if length == 1 then .[0] else error("Cannot identify a unique database container on the app networks") end
')

mkdir -p -m 700 state/backups
backup=$(mktemp "state/backups/before-release-$(date -u +%Y%m%dT%H%M%SZ).XXXXXXXX.sql.gz")
if ! { printf '[client]\nhost=127.0.0.1\n'; tail -n +4 "$temporary/mysql" | sed '/^host=/d'; } | docker exec -i "$database_container" sh -ec '
    umask 077
    config=$(mktemp)
    trap '\''rm -f -- "$config"'\'' EXIT
    cat >"$config"
    mysqldump --defaults-extra-file="$config" --single-transaction --no-tablespaces --set-gtid-purged=OFF -- "$1"
' sh "$database" | gzip >"$backup"; then
    rm -f -- "$backup"
    exit 1
fi
gzip -t "$backup"
echo "Production database backup verified: $backup"

"${compose[@]}" run --rm --no-deps --pull never --user www-data app sh -ec '
    php bin/console doctrine:migrations:migrate --no-interaction --allow-no-migration --env=prod
    php bin/console doctrine:schema:validate --no-interaction --env=prod
    php bin/console app:initialize-training-catalog --no-interaction --env=prod
    php bin/console cache:warmup --env=prod
'
"${compose[@]}" run --rm --no-deps --pull never --user www-data app php -r '
    require "vendor/autoload.php";
    $kernel = new App\Kernel("prod", false);
    $response = $kernel->handle(Symfony\Component\HttpFoundation\Request::create(
        "https://trainingsmanager.org/api/training-workspace/starters"
    ));
    foreach (["google", "kaderblick"] as $provider) {
        $availability = $kernel->handle(Symfony\Component\HttpFoundation\Request::create(
            "https://trainingsmanager.org/api/auth/" . $provider . "/availability"
        ));
        if ($availability->getStatusCode() !== 200 || (json_decode((string) $availability->getContent(), true)["available"] ?? null) !== true) {
            fwrite(STDERR, "Production sign-in availability check failed for " . $provider . ".\n");
            exit(1);
        }
    }
    $exercises = json_decode((string) $response->getContent(), true);
    if ($response->getStatusCode() !== 200 || !is_array($exercises) || $exercises === []) {
        fwrite(STDERR, "Published training starters are unavailable.\n");
        exit(1);
    }
'
