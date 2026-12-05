<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Http\Middleware;

use App\Domains\Fiqh\Exceptions\FiqhAgentDisabledException;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Answers 404 unless the flag is on, the service URL is set and the app is not in production (ADR 0106).
 */
final class EnsureFiqhAgentEnabled
{
    /**
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $url = config('fiqh.url');

        if (config('fiqh.enabled') !== true || ! is_string($url) || $url === '' || app()->isProduction()) {
            throw new FiqhAgentDisabledException;
        }

        return $next($request);
    }
}
