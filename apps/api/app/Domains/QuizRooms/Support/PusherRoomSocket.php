<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Support;

use App\Domains\QuizRooms\Contracts\RoomSocket;
use App\Domains\QuizRooms\Data\SocketAuth;
use App\Integrations\Reverb\ReverbGateway;
use Illuminate\Support\Facades\Log;
use JsonException;
use Throwable;

/**
 * The room socket on Reverb (ADR 0152). Logs a failure by event name and exception class only: never a payload, a name,
 * a token or a code.
 */
final class PusherRoomSocket implements RoomSocket
{
    public function __construct(private readonly ReverbGateway $gateway) {}

    public function publish(string $channel, string $event, array $payload): void
    {
        try {
            $this->gateway->trigger($channel, $event, $payload);
        } catch (Throwable $exception) {
            Log::warning('Quiz socket: publish failed.', ['event' => $event, 'error' => $exception::class]);
        }
    }

    public function presentSeats(string $channel): ?array
    {
        try {
            return array_map(static fn (string $id): int => (int) $id, $this->gateway->channelUserIds($channel));
        } catch (Throwable $exception) {
            Log::warning('Quiz socket: presence could not be read.', ['error' => $exception::class]);

            return null;
        }
    }

    public function signPresence(string $socketId, string $channel, int $seat): SocketAuth
    {
        $json = $this->gateway->authorizePresence($channel, $socketId, (string) $seat);

        try {
            /** @var array{auth: string, channel_data: string} $signed */
            $signed = json_decode($json, true, 4, JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            return new SocketAuth('', '');
        }

        return new SocketAuth($signed['auth'], $signed['channel_data']);
    }
}
