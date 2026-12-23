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

    public function start(
        string $question,
        string $deviceId,
        array $history = [],
        bool $allSections = false,
        bool $fast = false,
        ?array $sources = null,
        ?string $pushToken = null,
        ?string $locale = null,
    ): string {
        $body = ['question' => $question];

        // Omitted when empty, so an older service receives the same body as before.
        if ($history !== []) {
            $body['history'] = array_map(static fn (string $past): array => ['question' => $past], $history);
        }

        // Omitted unless asked, so an older service keeps its default: a madhhab named in the question narrows the search.
        if ($allSections) {
            $body['all_sections'] = true;
        }

        // Omitted for a detailed answer and for every source, so an older service receives the same body as before.
        if ($fast) {
            $body['mode'] = 'fast';
        }

        if ($sources !== null) {
            $body['sources'] = $sources;
        }

        // Omitted without a token, so an older service receives the same body as before (ADR 0132).
        if ($pushToken !== null) {
            $body['push_token'] = $pushToken;
            $body['locale'] = $locale;
        }

        $response = $this->send(
            fn () => $this->client($deviceId)->post($this->url('/ask'), $body),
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
        return $this->getJson('/ask/'.rawurlencode($id));
    }

    public function sources(): array
    {
        return $this->getJson('/sources', isStart: true);
    }

    /**
     * @return array<string, mixed>
     */
    private function getJson(string $path, bool $isStart = false): array
    {
        $response = $this->send(
            fn () => $this->client()->get($this->url($path)),
            isStart: $isStart,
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
     * unavailable. The service's 429 is busy, its limit codes map to cap exceptions; its 404 is an unknown run,
     * except on a start or the source list, where it means the service has no such route, so it is unavailable.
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
            $error = $response->json('error');

            if ($error === 'device_limit') {
                throw new FiqhDeviceLimitReachedException;
            }

            if ($error === 'spend_cap') {
                throw new FiqhDailySpendCapReachedException;
            }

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

    private function client(?string $deviceId = null): PendingRequest
    {
        $headers = [
            'X-Fiqh-Key' => $this->key,
            'User-Agent' => self::USER_AGENT,
        ];

        if ($deviceId !== null) {
            $headers['X-Fiqh-Device'] = $deviceId;
        }

        return Http::acceptJson()
            ->withHeaders($headers)
            ->timeout($this->timeoutSeconds);
    }

    private function url(string $path): string
    {
        return rtrim($this->baseUrl, '/').$path;
    }
}
