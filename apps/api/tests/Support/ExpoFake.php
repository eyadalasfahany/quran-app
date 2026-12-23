<?php

declare(strict_types=1);

namespace Tests\Support;

use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;

/**
 * Canned Expo responses for Http::fake. Ticket ids come from a hash of the token, so no fixture holds a real token.
 */
final class ExpoFake
{
    public const string SEND_URL = 'https://exp.host/--/api/v2/push/send';

    public const string RECEIPTS_URL = 'https://exp.host/--/api/v2/push/getReceipts';

    public static function ticketFor(string $token): string
    {
        return 'ticket-'.substr(sha1($token), 0, 12);
    }

    /**
     * Accepts every message and every receipt.
     *
     * @return array<string, mixed>
     */
    public static function acceptAll(): array
    {
        return [
            self::SEND_URL => static fn (Request $request) => Http::response(['data' => array_map(
                static fn (array $message): array => ['status' => 'ok', 'id' => self::ticketFor((string) $message['to'])],
                $request->data(),
            )]),
            self::RECEIPTS_URL => static fn (Request $request) => Http::response(['data' => self::receipts($request, 'ok')]),
        ];
    }

    /**
     * @return array<string, array<string, string>>
     */
    public static function receipts(Request $request, string $status, ?string $errorCode = null): array
    {
        $receipts = [];

        foreach ($request->data()['ids'] ?? [] as $ticketId) {
            $receipts[$ticketId] = $status === 'ok'
                ? ['status' => 'ok']
                : ['status' => 'error', 'message' => 'FIXTURE message', 'details' => ['error' => (string) $errorCode]];
        }

        return $receipts;
    }

    /**
     * @return array<string, mixed>
     */
    public static function ticketError(string $errorCode): array
    {
        return ['status' => 'error', 'message' => 'FIXTURE message', 'details' => ['error' => $errorCode]];
    }
}
