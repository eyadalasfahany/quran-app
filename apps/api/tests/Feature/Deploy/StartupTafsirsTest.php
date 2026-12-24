<?php

declare(strict_types=1);

it('the start script imports the committed tafsirs before the pack step (ADR 0144)', function (): void {
    $start = (string) file_get_contents(base_path('docker/start-web.sh'));
    $import = strpos($start, 'if php artisan tafsirs:import --defer-pack; then');

    expect($import)->toBeInt()
        ->and(strpos($start, 'php artisan content:ensure-packs; then'))->toBeGreaterThan($import);
});
