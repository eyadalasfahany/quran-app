<?php

declare(strict_types=1);

namespace App\Domains\Fiqh;

use App\Domains\Fiqh\Http\Middleware\EnsureFiqhAgentEnabled;
use App\Integrations\FiqhAgent\FiqhAgentGateway;
use App\Integrations\FiqhAgent\HttpFiqhAgentGateway;
use App\Support\ProblemDetails\ProblemDetails;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Routing\Router;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\ServiceProvider;

/**
 * Registers the fiqh assistant proxy (ADR 0107): the gateway to the Python service, the gate middleware, the fiqh
 * limiter and the routes. Closure bindings, so a test that changes config gets a fresh gateway.
 */
final class FiqhServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->bind(FiqhAgentGateway::class, fn (): FiqhAgentGateway => new HttpFiqhAgentGateway(
            baseUrl: (string) config('fiqh.url', ''),
            key: (string) config('fiqh.key', ''),
            timeoutSeconds: (int) config('fiqh.timeout', 5),
        ));
    }

    public function boot(Router $router): void
    {
        $router->aliasMiddleware('fiqh-agent-enabled', EnsureFiqhAgentEnabled::class);

        RateLimiter::for('fiqh', function (Request $request): Limit {
            return Limit::perMinute((int) config('fiqh.limits.per_ip_minute', 6))
                ->by('ip:'.($request->ip() ?? 'unknown'))
                ->response(fn (Request $request, array $headers) => (new ProblemDetails(
                    status: 429,
                    code: 'fiqh_agent_busy',
                    title: __('problems.fiqh_agent_busy'),
                    headers: array_map(strval(...), $headers),
                ))->toResponse());
        });

        Route::middleware('api')
            ->prefix('api/v1')
            ->name('v1.')
            ->group(__DIR__.'/routes.php');
    }
}
