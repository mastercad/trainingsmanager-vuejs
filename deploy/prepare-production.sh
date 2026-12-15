#!/usr/bin/env bash
set -euo pipefail
umask 077

cd "$DEPLOY_PATH"
compose=(docker compose --project-name trainingsmanager --env-file .env -f "$DEPLOY_COMPOSE_FILE")
current=$("${compose[@]}" ps --status running -q app)
[[ -n "$current" ]]
docker inspect --format '{{.State.Running}}' "$DEPLOY_DB_CONTAINER" | grep -Fxq true

docker_host=$(docker context inspect "$(docker context show)" --format '{{.Endpoints.docker.Host}}')
[[ "$docker_host" == unix://* ]]
temporary=$(mktemp -d)
trap 'rm -rf -- "$temporary"' EXIT
unset DOCKER_CONTEXT
export DOCKER_HOST="$docker_host"
export DOCKER_CONFIG="$temporary/docker"
mkdir -p "$DOCKER_CONFIG"

export APP_IMAGE="$RELEASE_IMAGE"
"${compose[@]}" config --quiet
"${compose[@]}" config --format json | jq -e --arg image "$RELEASE_IMAGE" '
  .services.app | .image == $image and
  (.environment.MAILER_DSN // "" | length > 0) and
  (.environment.MAILER_DSN | startswith("null:") | not) and
  (.environment.ACCOUNT_MAIL_FROM // "" | length > 0) and
  .environment.ACCOUNT_RESET_ORIGIN == "https://trainingsmanager.org"
' >/dev/null

printf '%s\n' "$GHCR_TOKEN" | docker login ghcr.io -u "$GHCR_USER" --password-stdin
docker pull "$RELEASE_IMAGE"

# Read database credentials only inside the server and keep them off command lines.
docker exec "$current" php -r '
    $parts = parse_url((string) getenv("DATABASE_URL"));
    $name = rawurldecode(ltrim($parts["path"] ?? "", "/"));
    if (($parts["scheme"] ?? "") !== "mysql" || !preg_match("/^[A-Za-z0-9_-]+$/D", $name)) {
        exit(1);
    }
    echo $name, PHP_EOL, "[client]", PHP_EOL;
    foreach (["host" => "host", "port" => "port", "user" => "user", "pass" => "password"] as $key => $option) {
        if (isset($parts[$key])) {
            $value = rawurldecode((string) $parts[$key]);
            echo $option, "=", json_encode($value, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE), PHP_EOL;
        }
    }
' >"$temporary/mysql"
read -r database <"$temporary/mysql"

mkdir -p -m 700 backups
backup=$(mktemp "backups/before-release-$(date -u +%Y%m%dT%H%M%SZ).XXXXXXXX.sql.gz")
if ! tail -n +2 "$temporary/mysql" | docker exec -i "$DEPLOY_DB_CONTAINER" sh -ec '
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

"${compose[@]}" run --rm --no-deps --pull never --user www-data app \
    php bin/console doctrine:migrations:migrate --no-interaction --allow-no-migration --env=prod
"${compose[@]}" run --rm --no-deps --pull never --user www-data app \
    php bin/console doctrine:schema:validate --no-interaction --env=prod
"${compose[@]}" run --rm --no-deps --pull never --user www-data app \
    php bin/console cache:warmup --env=prod
"${compose[@]}" run --rm --no-deps --pull never --user www-data app php -r '
    require "vendor/autoload.php";
    $kernel = new App\Kernel("prod", false);
    $response = $kernel->handle(Symfony\Component\HttpFoundation\Request::create(
        "https://trainingsmanager.org/api/training-workspace/starters"
    ));
    $exercises = json_decode((string) $response->getContent(), true);
    if ($response->getStatusCode() !== 200 || !is_array($exercises) || $exercises === []) {
        fwrite(STDERR, "Published training starters are unavailable.\n");
        exit(1);
    }
'
