<?php

declare(strict_types=1);

/*
| ADR 0124: the start script imports Itqan only when its committed manifest exists, after the Way2Quran import and before
| the Taybah timings, and never builds packs in the import. These tests read the deployment file; they do not run it.
*/

function itqanDeployFile(string $relative): string
{
    return (string) file_get_contents(base_path($relative));
}

it('the start script imports Itqan only when its manifest exists, after Way2Quran and before the Taybah timings (ADR 0124)', function (): void {
    $start = itqanDeployFile('docker/start-web.sh');

    $way2quran = strpos($start, 'php artisan way2quran:import --defer-pack');
    $guard = strpos($start, 'if [ -f resources/itqan/manifest.json ]; then');
    $itqan = strpos($start, 'php artisan itqan:import --defer-pack');
    $taybah = strpos($start, 'php artisan recitation-timings:import --defer-pack');

    expect($guard)->toBeInt()
        ->and($guard)->toBeGreaterThan($way2quran)
        ->and($itqan)->toBeGreaterThan($guard)
        ->and($taybah)->toBeGreaterThan($itqan)
        ->and($start)->toContain('if php artisan itqan:import --defer-pack; then')
        ->and($start)->toContain('WARNING: the Itqan import did not finish')
        ->and($start)->toContain('start: no Itqan manifest yet; the Itqan import is skipped')
        ->and($start)->toContain('ADR 0124')
        ->and($start)->not->toContain('itqan:import --defer-pack --build-packs');
});
