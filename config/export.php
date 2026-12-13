<?php

/*
| Static export for GitHub Pages (spatie/laravel-export). Crawling is off
| because links carry the Pages base path; every page is listed instead.
*/

$slugs = array_column(require __DIR__.'/../resources/data/cars.php', 'slug');

$carPages = array_merge(...array_map(fn ($slug) => [
    "cars/{$slug}",
    "cars/{$slug}/extras",
    "cars/{$slug}/pay",
    // API: saved as real .json files, so GitHub Pages serves them as JSON
    "api/v1/cars/{$slug}.json",
    "api/v1/cars/{$slug}/additions.json",
    "api/v1/cars/{$slug}/finance.json",
], $slugs));

return [

    'crawl' => false,

    'use_streaming' => false,

    'paths' => array_merge([
        '/',
        'cars',
        'compare',
        'order-confirmed',
        'sell-your-car',
        'login',
        'scan',
        'account',
        'photo-credits',
        'not-found',
        'api-docs',
        'api/v1/index.json',
        'api/v1/cars.json',
        'api/v1/additions.json',
        'api/v1/filters.json',
        'sales',
        'sales/cars',
        'sales/cars/new',
        'sales/cars/edit',
        'sales/orders',
        'admin',
        'admin/cars',
        'admin/cars/new',
        'admin/cars/edit',
        'admin/sales',
        'admin/users',
        'admin/extras',
        'admin/logs',
    ], $carPages),

    'include_files' => [
        'public' => '',
    ],

    'exclude_file_patterns' => [
        '/\.php$/',
        '/mix-manifest\.json$/',
        '/\.htaccess$/',
        '/hot$/',
    ],

    'clean_before_export' => true,

    'disk' => null,

    'before' => [],

    'after' => [],

];
