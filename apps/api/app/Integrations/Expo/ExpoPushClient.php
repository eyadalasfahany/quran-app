<?php

declare(strict_types=1);

namespace App\Integrations\Expo;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;
use InvalidArgumentException;

/**
 * Transport only: Expo's send and receipts calls. Messages carry push tokens, so nothing from a request or from
 * Expo's error text is logged or thrown; failures carry a status code or an error code.
 */
final class ExpoPushClient
{
    public const int MAX_MESSAGES_PER_REQUEST = 100;

    public const int MAX_RECEIPTS_PER_REQUEST = 1000;

    private const string SEND_URL = 'https://exp.host/--/api/v2/push/send';

    private const string RECEIPTS_URL = 'https://exp.host/--/api/v2/push/getReceipts';

    private const int TIMEOUT_SECONDS = 10;

    private const int CONNECT_TIMEOUT_SECONDS = 5;

    private const int DEFAULT_RETRY_AFTER_SECONDS = 60;

    private const int MAX_RETRY_AFTER_SECONDS = 300;

    /**
     * @param  list<array<string, mixed>>  $messages
     * @return list<ExpoOutcome> One outcome per message, in the same order.
     */
    public function send(array $messages): array
    {
        if ($messages === [] || count($messages) > self::MAX_MESSAGES_PER_REQUEST) {
            throw new InvalidArgumentException('Expo takes 1 to 100 messages per request.');
        }

        $tickets = $this->post(self::SEND_URL, $messages)['data'] ?? null;

        if (! is_array($tickets) || count($tickets) !== count($messages)) {
            throw new ExpoRequestException('Expo returned an unexpected response.');
        }

        return array_values(array_map(fn (mixed $ticket): ExpoOutcome => $this->outcome($ticket), $tickets));
    }

    /**
     * @param  list<string>  $ticketIds
     * @return array<string, ExpoOutcome> Receipts that Expo has ready, keyed by ticket id. Missing ids are still pending.
     */
    public function receipts(array $ticketIds): array
    {
        if ($ticketIds === [] || count($ticketIds) > self::MAX_RECEIPTS_PER_REQUEST) {
            throw new InvalidArgumentException('Expo takes 1 to 1000 receipt ids per request.');
        }

        $receipts = $this->post(self::RECEIPTS_URL, ['ids' => $ticketIds])['data'] ?? [];

        if (! is_array($receipts)) {
            throw new ExpoRequestException('Expo returned an unexpected response.');
        }

        $outcomes = [];

        foreach ($ticketIds as $ticketId) {
            if (isset($receipts[$ticketId]) && is_array($receipts[$ticketId])) {
                $outcomes[$ticketId] = $this->outcome($receipts[$ticketId]);
            }
        }

        return $outcomes;
    }

    private function outcome(mixed $item): ExpoOutcome
    {
        if (! is_array($item)) {
            throw new ExpoRequestException('Expo returned an unexpected response.');
        }

        if (($item['status'] ?? null) === 'ok') {
            return ExpoOutcome::accepted(is_string($item['id'] ?? null) ? $item['id'] : null);
        }

        $code = $item['details']['error'] ?? null;

        return ExpoOutcome::rejected(is_string($code) && preg_match('/^[A-Za-z]{1,64}$/', $code) === 1 ? $code : 'Unknown');
    }

    /**
     * @param  array<mixed>  $body
     * @return array<string, mixed>
     */
    private function post(string $url, array $body): array
    {
        try {
            $response = $this->http()->post($url, $body);
        } catch (ConnectionException) {
            // Dropped on purpose: the previous exception can echo the request, which holds push tokens.
            throw new ExpoRequestException('Expo could not be reached.');
        }

        return $this->decode($response);
    }

    private function http(): PendingRequest
    {
        $request = Http::acceptJson()
            ->asJson()
            ->withUserAgent('Taybah/1.0')
            ->timeout(self::TIMEOUT_SECONDS)
            ->connectTimeout(self::CONNECT_TIMEOUT_SECONDS);

        $token = config('services.expo.access_token');

        return is_string($token) && $token !== '' ? $request->withToken($token) : $request;
    }

    /**
     * @return array<string, mixed>
     */
    private function decode(Response $response): array
    {
        if ($response->status() === 429) {
            throw new ExpoRateLimitedException($this->retryAfterSeconds($response));
        }

        if (! $response->successful()) {
            throw new ExpoRequestException('Expo request failed.', $response->status());
        }

        $decoded = $response->json();

        if (! is_array($decoded)) {
            throw new ExpoRequestException('Expo returned a response that is not JSON.', $response->status());
        }

        /** @var array<string, mixed> $decoded */
        return $decoded;
    }

    private function retryAfterSeconds(Response $response): int
    {
        $header = trim($response->header('Retry-After'));

        if (preg_match('/^\d+$/', $header) !== 1) {
            return self::DEFAULT_RETRY_AFTER_SECONDS;
        }

        return min(max(1, (int) $header), self::MAX_RETRY_AFTER_SECONDS);
    }
}
