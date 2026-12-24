<?php

declare(strict_types=1);

use Illuminate\Support\Facades\Route;

/*
| Quiz rooms socket (ADR 0152, step R1): the deploy files that carry Reverb. Reverb listens only on 127.0.0.1:8081 in
| the API container; Caddy passes /app/* to it and never /apps/* (Reverb's publishing path). A failed Reverb must not
| stop the web server, so the web_fatal listener keeps acting on `web` alone. These tests read the files; they do not
| run Railway or Caddy.
*/

it('supervisord runs reverb on loopback port 8081 with the same restart style as horizon (ADR 0152)', function (): void {
    $supervisord = (string) file_get_contents(base_path('docker/supervisord.conf'));

    $start = strpos($supervisord, '[program:reverb]');
    expect($start)->toBeInt();

    $block = substr($supervisord, (int) $start, (int) strpos($supervisord, '[eventlistener:web_fatal]') - (int) $start);

    expect($block)->toContain('command=php /app/artisan reverb:start --host=127.0.0.1 --port=8081')
        ->and($block)->toContain('autorestart=true')
        ->and($block)->toContain('stopsignal=TERM')
        ->and($block)->toContain('stopwaitsecs=10')
        ->and($block)->toContain('stdout_logfile=/dev/stdout')
        ->and($block)->toContain('redirect_stderr=true')
        ->and($block)->not->toContain('0.0.0.0');
});

it('the web_fatal listener still acts on the web program only, so a failed reverb never stops the web server', function (): void {
    $supervisord = (string) file_get_contents(base_path('docker/supervisord.conf'));
    $listener = (string) file_get_contents(base_path('docker/supervisor-web-fatal.sh'));

    expect($supervisord)->toContain('[eventlistener:web_fatal]')
        ->and($supervisord)->toContain('events=PROCESS_STATE_FATAL')
        ->and($listener)->toContain('*processname:web\\ *)')
        ->and($listener)->not->toContain('reverb');
});

it('Caddy passes /app/* to reverb on 127.0.0.1:8081 and never passes /apps/*', function (): void {
    $caddy = (string) file_get_contents(base_path('docker/quiz-socket.caddy'));

    // Comments may name /apps/* to explain why it is not passed on; only the directives are checked.
    $directives = implode("\n", array_filter(
        explode("\n", $caddy),
        static fn (string $line): bool => ! str_starts_with(trim($line), '#') && trim($line) !== '',
    ));

    expect($directives)->toBe("@quizSocket path /app/*\nreverse_proxy @quizSocket 127.0.0.1:8081")
        ->and($directives)->not->toContain('/apps');
});

it('no registered route or public file uses the /app/* path that Reverb now takes', function (): void {
    $uris = array_map(
        static fn (Illuminate\Routing\Route $route): string => $route->uri(),
        Route::getRoutes()->getRoutes(),
    );

    expect($uris)->not->toBeEmpty();

    foreach ($uris as $uri) {
        expect(preg_match('#^/?app/#', $uri))->toBe(0, sprintf('The route [%s] takes the /app/* path that Reverb uses.', $uri));
    }

    expect(is_dir(base_path('public/app')))->toBeFalse();
});

it('the Dockerfile copies the Caddy snippet and imports it through CADDY_SERVER_EXTRA_DIRECTIVES', function (): void {
    $dockerfile = (string) file_get_contents(base_path('Dockerfile'));

    expect($dockerfile)->toContain('COPY docker/quiz-socket.caddy /etc/caddy/quiz-socket.caddy')
        ->and($dockerfile)->toContain('ENV CADDY_SERVER_EXTRA_DIRECTIVES="import /etc/caddy/quiz-socket.caddy"');
});

it('the web_fatal comment sits directly above its listener, and no minfds is set (a lower hard limit could stop supervisord)', function (): void {
    $supervisord = (string) file_get_contents(base_path('docker/supervisord.conf'));

    expect($supervisord)->toContain("; Horizon, the scheduler or reverb failing (for example, Redis down) never stops the web server.\n[eventlistener:web_fatal]")
        ->and($supervisord)->not->toContain('minfds');
});

it('supervisord runs the quiz clock as its own program, restarted like reverb, and stops it on TERM', function (): void {
    $supervisord = (string) file_get_contents(base_path('docker/supervisord.conf'));

    $start = strpos($supervisord, '[program:quiz_clock]');
    expect($start)->toBeInt();

    $block = substr($supervisord, (int) $start, (int) strpos($supervisord, '[eventlistener:web_fatal]') - (int) $start);

    expect($block)->toContain('command=php /app/artisan quiz:run-rooms')
        ->and($block)->toContain('directory=/app')
        ->and($block)->toContain('autorestart=true')
        ->and($block)->toContain('stopsignal=TERM')
        ->and($block)->toContain('stopwaitsecs=10')
        ->and($block)->toContain('redirect_stderr=true');
});
