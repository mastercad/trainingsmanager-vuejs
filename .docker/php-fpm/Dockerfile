FROM php:8.5.12-fpm-trixie

WORKDIR /application

RUN apt-get update \
    && apt-get install -y --no-install-recommends git libicu-dev libzip-dev unzip \
    && docker-php-ext-install -j"$(nproc)" intl pdo_mysql zip \
    && pecl install pcov \
    && docker-php-ext-enable pcov \
    && apt-get clean \
    && find /var/lib/apt/lists -mindepth 1 -delete

COPY --from=composer:2 /usr/bin/composer /usr/local/bin/composer
