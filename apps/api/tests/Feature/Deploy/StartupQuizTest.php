<?php

declare(strict_types=1);

/*
| ADR 0140: the start script imports the quiz from the pinned bank (--download, --defer-pack) after the word meanings rows and
| before the pack step. These tests read the deployment file; they do not run it.
*/

function quizStartFile(): string
{
    return (string) file_get_contents(base_path('docker/start-web.sh'));
}

it('the start script imports the quiz after word meanings and before the pack step (ADR 0140)', function (): void {
    $start = quizStartFile();

    $words = strpos($start, 'php artisan word-meanings:import --defer-pack');
    $quiz = strpos($start, 'php artisan quiz:import --download --defer-pack');
    $packs = strpos($start, 'php artisan content:ensure-packs');

    expect($quiz)->toBeInt()
        ->and($quiz)->toBeGreaterThan((int) $words)
        ->and($packs)->toBeGreaterThan($quiz)
        ->and($start)->toContain('if php artisan quiz:import --download --defer-pack; then')
        ->and($start)->toContain('start: quiz rows up to date')
        ->and($start)->toContain('WARNING: the quiz import did not finish')
        ->and($start)->toContain('the current quiz version keeps serving');
});
