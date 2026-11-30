<?php

declare(strict_types=1);

namespace App\Support\Http\Middleware;

use Closure;
use Illuminate\Contracts\Foundation\Application;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * The admin panel is English (LTR) whatever the browser asks for (ADR 0103). It runs after the global
 * SetLocaleFromAcceptLanguage, and as persistent panel middleware it also covers Livewire's update requests.
 */
final readonly class UseEnglishLocale
{
    public function __construct(private Application $app) {}

    /**
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $this->app->setLocale('en');

        return $next($request);
    }
}
