# syntax=docker/dockerfile:1
# The backend team's API, built straight from their GitHub repository. Nothing of theirs is copied
# into this repository and nothing of theirs is changed: this file only installs PHP, pulls their
# code and starts it (start.sh).
FROM php:8.3-cli

RUN apt-get update \
    && apt-get install -y --no-install-recommends unzip \
    && docker-php-ext-install pdo_mysql \
    && rm -rf /var/lib/apt/lists/*
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

ARG BACKEND_REPO=https://github.com/Mateo12346789/RivaMotors-Backend.git
ARG BACKEND_REF=main
ADD ${BACKEND_REPO}#${BACKEND_REF} /app
WORKDIR /app
RUN composer install --no-dev --no-interaction --prefer-dist --optimize-autoloader

COPY start.sh /usr/local/bin/riva-backend
RUN chmod +x /usr/local/bin/riva-backend
EXPOSE 8000
CMD ["riva-backend"]
