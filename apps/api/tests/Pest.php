<?php

declare(strict_types=1);

use Tests\TestCase;

pest()->extend(TestCase::class)->in('Feature');

// laravel/pint (dev) registers its own App\ => vendor/laravel/pint/app root. pest-plugin-arch globs every
// App\ root for the Domains wildcards and throws on pint's folder, so App\ is pinned to this app's folder.
$loader = require __DIR__.'/../vendor/autoload.php';
$loader->setPsr4('App\\', [__DIR__.'/../app']);
