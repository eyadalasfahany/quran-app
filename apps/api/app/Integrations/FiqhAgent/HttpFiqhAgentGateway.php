<?php

declare(strict_types=1);

namespace App\Integrations\FiqhAgent;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;

/**
 * Talks to the local fiqh service over HTTP: POST {url}/ask starts a run, GET {url}/ask/{id} reads it.
 * One attempt per call, no retries: the caller polls, and a failed start is reported to the app at once.
 */
final class HttpFiqhAgentGateway implements FiqhAgentGateway
{
    private const string USER_AGENT = 'Taybah/1.0';

    public function __construct(
        private readonly string $baseUrl,
        private readonly string $key,
        private readonly int $timeoutSeconds,
    ) {}

    public function start(string $question): string
    {
        $response = $this->send(
            fn () => $this->client()->post($this->url('/ask'), ['question' => $question]),
            isStart: true,
        );

        $id = $response->status() === 202 ? $response->json('id') : null;

        if (! is_string($id)) {
            throw new FiqhAgentUnavailableException;
        }

        return $id;
    }

    public function fetch(string $id): array
    {
        $response = $this->send(
            fn () => $this->client()->get($this->url('/ask/'.rawurlencode($id))),
        );

        $body = $response->json();

        if (! is_array($body)) {
            throw new FiqhAgentUnavailableException;
        }

        /** @var array<string, mixed> $body */
        return $body;
    }

    /**
     * Runs one request and maps its failures. A timeout, a refused connection, a 401, a 5xx or any other status is
     * unavailable. The service's 429 is busy; its 404 is an unknown run, except on a start, where it means the
     * service has no such route, so it is unavailable.
     *
     * @param  callable(): Response  $send
     */
    private function send(callable $send, bool $isStart = false): Response
    {
        try {
            $response = $send();
        } catch (ConnectionException) {
            throw new FiqhAgentUnavailableException;
        }

        if ($response->status() === 429) {
            throw new FiqhAgentBusyException;
        }

        if ($response->status() === 404 && ! $isStart) {
            throw new FiqhRunNotFoundException;
        }

        if (! $response->successful()) {
            throw new FiqhAgentUnavailableException;
        }

        return $response;
    }

    private function client(): PendingRequest
    {
        return Http::acceptJson()
            ->withHeaders(['X-Fiqh-Key' => $this->key, 'User-Agent' => self::USER_AGENT])
            ->timeout($this->timeoutSeconds);
    }

    private function url(string $path): string
    {
        return rtrim($this->baseUrl, '/').$path;
    }
}
