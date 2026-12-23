<?php

declare(strict_types=1);

use App\Support\Http\Middleware\NoStore;
use App\Support\Http\Middleware\SetLocaleFromAcceptLanguage;
use App\Support\ProblemDetails\ProblemDetailsRenderer;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response as SymfonyResponse;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->append(SetLocaleFromAcceptLanguage::class);
        $middleware->alias(['no-store' => NoStore::class]);

        // The fiqh question is the user's own text, forwarded as typed (ADR 0106): its edges are not trimmed.
        $middleware->trimStrings(except: [
            static fn (Request $request): bool => $request->is('api/v1/fiqh/questions'),
        ]);

        // Railway's edge is the only proxy in front of the container. Without this every client shares the IP of that
        // proxy, so one rate-limit bucket covers all users (rate limiters key on $request->ip()). Trusted here, not in env.
        $middleware->trustProxies(
            at: '*',
            headers: Request::HEADER_X_FORWARDED_FOR | Request::HEADER_X_FORWARDED_HOST
                | Request::HEADER_X_FORWARDED_PORT | Request::HEADER_X_FORWARDED_PROTO,
        );
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );

        // Usage reports (ADR 0137): the proof and the pass are never flashed back to a client.
        $exceptions->dontFlash(['proof', 'pass']);

        // A limiter's own response (fiqh, ADR 0107) is thrown as HttpResponseException: send it as it is.
        $exceptions->render(
            fn (Throwable $exception, Request $request): ?SymfonyResponse => $request->is('api/*') && $exception instanceof HttpResponseException
                ? $exception->getResponse()
                : null,
        );

        $exceptions->render(
            fn (Throwable $exception, Request $request): ?JsonResponse => $request->is('api/*')
                ? app(ProblemDetailsRenderer::class)->render($exception)->toResponse()
                : null,
        );
    })->create();
