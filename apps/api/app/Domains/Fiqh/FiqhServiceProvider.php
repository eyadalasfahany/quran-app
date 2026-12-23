<?php

declare(strict_types=1);

namespace App\Domains\Fiqh;

use App\Domains\Fiqh\Http\Middleware\EnsureFiqhAgentEnabled;
use App\Domains\Fiqh\Repositories\Contracts\FiqhAttestKeyRepository;
use App\Domains\Fiqh\Repositories\Eloquent\EloquentFiqhAttestKeyRepository;
use App\Domains\Fiqh\Services\AppAttestVerifier;
use App\Domains\Fiqh\Services\PlayIntegrityVerifier;
use App\Integrations\FiqhAgent\FiqhAgentGateway;
use App\Integrations\FiqhAgent\HttpFiqhAgentGateway;
use App\Integrations\PlayIntegrity\HttpPlayIntegrityGateway;
use App\Integrations\PlayIntegrity\PlayIntegrityGateway;
use App\Support\ProblemDetails\ProblemDetails;
use Carbon\CarbonImmutable;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Routing\Router;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\ServiceProvider;

/**
 * Registers the fiqh assistant proxy (ADR 0107): the gateway to the Python service, the gate middleware, the fiqh
 * limiters and the routes, and the device attestation checks (ADR 0133). Closure bindings, so a test that changes
 * config gets a fresh gateway and fresh verifiers.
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

        $this->app->bind(FiqhAttestKeyRepository::class, EloquentFiqhAttestKeyRepository::class);

        $this->app->bind(AppAttestVerifier::class, fn (): AppAttestVerifier => new AppAttestVerifier(
            rootCaPath: (string) config('fiqh.attestation.apple_root_ca', ''),
            teamId: (string) config('fiqh.attestation.apple_team_id', ''),
            bundleId: (string) config('fiqh.attestation.bundle_id', ''),
            environment: (string) config('fiqh.attestation.apple_environment', 'production'),
            now: static fn (): CarbonImmutable => CarbonImmutable::now(),
        ));

        $this->app->bind(PlayIntegrityGateway::class, fn (): PlayIntegrityGateway => new HttpPlayIntegrityGateway(
            serviceAccount: (string) config('fiqh.attestation.play_service_account', ''),
            packageName: (string) config('fiqh.attestation.bundle_id', ''),
            timeoutSeconds: (int) config('fiqh.timeout', 5),
        ));

        $this->app->bind(PlayIntegrityVerifier::class, fn (): PlayIntegrityVerifier => new PlayIntegrityVerifier(
            gateway: $this->app->make(PlayIntegrityGateway::class),
            packageName: (string) config('fiqh.attestation.bundle_id', ''),
            now: static fn (): CarbonImmutable => CarbonImmutable::now(),
        ));
    }

    public function boot(Router $router): void
    {
        $router->aliasMiddleware('fiqh-agent-enabled', EnsureFiqhAgentEnabled::class);

        RateLimiter::for('fiqh', fn (Request $request): Limit => $this->perIpLimit(
            $request,
            (int) config('fiqh.limits.per_ip_minute', 6),
        ));

        RateLimiter::for('fiqh-attest', fn (Request $request): Limit => $this->perIpLimit(
            $request,
            (int) config('fiqh.limits.attest_per_ip_minute', 10),
        ));

        Route::middleware('api')
            ->prefix('api/v1')
            ->name('v1.')
            ->group(__DIR__.'/routes.php');
    }

    /**
     * A per-address limit that answers 429 with the busy problem (fiqh_agent_busy).
     */
    private function perIpLimit(Request $request, int $perMinute): Limit
    {
        return Limit::perMinute($perMinute)
            ->by('ip:'.($request->ip() ?? 'unknown'))
            ->response(fn (Request $request, array $headers) => (new ProblemDetails(
                status: 429,
                code: 'fiqh_agent_busy',
                title: __('problems.fiqh_agent_busy'),
                headers: array_map(strval(...), $headers),
            ))->toResponse());
    }
}
