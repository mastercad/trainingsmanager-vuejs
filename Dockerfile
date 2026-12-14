FROM node:24-bookworm-slim AS assets
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --legacy-peer-deps --no-audit --no-fund
COPY webpack.config.mjs babel.config.js ./
COPY assets/ ./assets/
RUN npm run build

FROM php:8.5.12-apache-trixie AS app
ENV APP_ENV=prod APP_DEBUG=0 APP_CACHE_DIR=/app/var/cache
RUN apt-get update \
    && DEBIAN_FRONTEND=noninteractive apt-get upgrade -y --no-install-recommends \
    && apt-get install -y --no-install-recommends libicu-dev libzip-dev unzip \
    && docker-php-ext-install -j2 intl pdo_mysql zip \
    && apt-mark manual libicu76 libzip5 \
    && apt-get purge -y --auto-remove autoconf dpkg-dev file g++ gcc libc6-dev make pkg-config re2c libicu-dev libzip-dev \
    && a2enmod headers \
    && mv "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini" \
    && rm -rf /var/lib/apt/lists/*
COPY deploy/apache.conf /etc/apache2/sites-available/000-default.conf
COPY --from=composer:2 /usr/bin/composer /usr/local/bin/composer
WORKDIR /app
COPY composer.json composer.lock symfony.lock ./
RUN COMPOSER_ALLOW_SUPERUSER=1 composer install --no-dev --no-scripts --prefer-dist --no-interaction
RUN touch .env && printf 'variables_order="EGPCS"\n' > "$PHP_INI_DIR/conf.d/environment.ini"
COPY bin/ ./bin/
COPY config/ ./config/
COPY migrations/ ./migrations/
COPY public/ ./public/
COPY src/ ./src/
COPY templates/ ./templates/
COPY --from=assets /app/public/build/ ./public/build/
RUN mkdir -p var/cache var/log /var/lib/php/sessions public/uploads public/images/content/dynamic \
    && chown -R www-data:www-data var /var/lib/php/sessions public/uploads public/images/content/dynamic \
    && COMPOSER_ALLOW_SUPERUSER=1 composer dump-autoload --no-dev --no-scripts --optimize \
    && printf 'session.save_path="/var/lib/php/sessions"\n' > "$PHP_INI_DIR/conf.d/session-path.ini" \
    && rm /usr/local/bin/composer
EXPOSE 80
