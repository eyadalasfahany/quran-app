<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Http\Middleware;

use App\Domains\Fiqh\Exceptions\FiqhAgentDisabledException;
use App\Domains\Fiqh\Services\FiqhAvailability;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Answers 404 unless the flag is on and the service URL is set (ADR 0107).
 */
final class EnsureFiqhAgentEnabled
{
    public function __construct(private readonly FiqhAvailability $availability) {}

    /**
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        if (! $this->availability->enabled()) {
            throw new FiqhAgentDisabledException;
        }

        return $next($request);
    }
}
