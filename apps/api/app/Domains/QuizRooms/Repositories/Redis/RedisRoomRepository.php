<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Repositories\Redis;

use App\Domains\QuizRooms\Data\RoomChange;
use App\Domains\QuizRooms\Data\RoomState;
use App\Domains\QuizRooms\Enums\InsertOutcome;
use App\Domains\QuizRooms\Enums\RoomStatus;
use App\Domains\QuizRooms\Enums\RoomVisibility;
use App\Domains\QuizRooms\Exceptions\QuizRoomException;
use App\Domains\QuizRooms\Repositories\Contracts\RoomRepository;
use Closure;
use Illuminate\Contracts\Redis\Factory as RedisFactory;
use Illuminate\Redis\Connections\Connection;
use Illuminate\Redis\Connections\PhpRedisConnection;
use Illuminate\Redis\Connections\PredisConnection;
use JsonException;

/**
 * Redis storage for rooms (plan §3). The document lives at quiz:room:{id}, its revision at quiz:room:{id}:rev. Writes and
 * deletes run as Lua scripts that check the revision first, so two writers cannot both win. Keys are built here and passed
 * to Redis as KEYS, so a configured prefix applies to them.
 */
final class RedisRoomRepository implements RoomRepository
{
    private const string DOC_PREFIX = 'quiz:room:';

    private const string DEADLINES = 'quiz:deadlines';

    private const string OPEN = 'quiz:rooms:open';

    private const string PUBLIC = 'quiz:rooms:public';

    private const string CODE_PREFIX = 'quiz:code:';

    private const string INVITE_PREFIX = 'quiz:invite:';

    private const string NO_CODE_KEY = 'quiz:code:none';

    private const string KIND_ROOM = 'room';

    private const string INSERT_LUA = <<<'LUA'
        if ARGV[7] == '1' and redis.call('EXISTS', KEYS[6]) == 1 then return 'code' end
        if redis.call('EXISTS', KEYS[1]) == 1 then return 'busy' end
        if redis.call('ZCARD', KEYS[4]) >= tonumber(ARGV[10]) then return 'busy' end
        redis.call('SET', KEYS[1], ARGV[2], 'PX', ARGV[4])
        redis.call('SET', KEYS[2], '1', 'PX', ARGV[4])
        redis.call('ZADD', KEYS[3], ARGV[3], ARGV[1])
        redis.call('ZADD', KEYS[4], ARGV[5], ARGV[1])
        if ARGV[6] == '1' then redis.call('ZADD', KEYS[5], ARGV[5], ARGV[1]) end
        if ARGV[7] == '1' then redis.call('SET', KEYS[6], ARGV[8], 'PX', ARGV[4]) end
        redis.call('SET', KEYS[7], ARGV[9], 'PX', ARGV[4])
        return 'ok'
        LUA;

    private const string WRITE_LUA = <<<'LUA'
        if redis.call('GET', KEYS[2]) ~= ARGV[1] then return 0 end
        redis.call('SET', KEYS[1], ARGV[3], 'PX', ARGV[4])
        redis.call('SET', KEYS[2], ARGV[2], 'PX', ARGV[4])
        redis.call('ZADD', KEYS[3], ARGV[5], ARGV[6])
        redis.call('PEXPIRE', KEYS[5], ARGV[4])
        if ARGV[7] == '1' then redis.call('PEXPIRE', KEYS[4], ARGV[4]) end
        return 1
        LUA;

    private const string DELETE_LUA = <<<'LUA'
        if redis.call('GET', KEYS[2]) ~= ARGV[1] then return 0 end
        redis.call('DEL', KEYS[1], KEYS[2])
        redis.call('ZREM', KEYS[3], ARGV[2])
        redis.call('ZREM', KEYS[6], ARGV[2])
        redis.call('ZREM', KEYS[7], ARGV[2])
        if ARGV[3] == '1' then
            local code = redis.call('GET', KEYS[4])
            if code and string.find(code, ARGV[2], 1, true) then redis.call('DEL', KEYS[4]) end
        end
        local invite = redis.call('GET', KEYS[5])
        if invite and string.find(invite, ARGV[2], 1, true) then redis.call('DEL', KEYS[5]) end
        return 1
        LUA;

    public function __construct(
        private readonly RedisFactory $redis,
        private readonly string $connection,
        private readonly int $ttlMs,
        private readonly int $conflictAttempts,
        private readonly int $conflictSleepMinUs,
        private readonly int $conflictSleepMaxUs,
        private readonly int $publicScan,
    ) {}

    public function insert(RoomState $room, int $dueAtMs, int $createdAtMs, int $maxOpen): InsertOutcome
    {
        $this->pruneOpen();

        $hasCode = $room->code !== null;
        $isPublic = $room->visibility === RoomVisibility::Public;

        $result = (string) $this->script(
            self::INSERT_LUA,
            7,
            $this->docKey($room->id),
            $this->revKey($room->id),
            self::DEADLINES,
            self::OPEN,
            self::PUBLIC,
            $hasCode ? self::CODE_PREFIX.$room->code : self::NO_CODE_KEY,
            self::INVITE_PREFIX.$room->inviteKey,
            $room->id,
            $this->encode($room),
            (string) $dueAtMs,
            (string) $this->ttlMs,
            (string) $createdAtMs,
            $isPublic ? '1' : '0',
            $hasCode ? '1' : '0',
            $hasCode ? $this->indexValue($room->id) : '',
            $this->indexValue($room->id),
            (string) $maxOpen,
        );

        return InsertOutcome::tryFrom($result) ?? InsertOutcome::Busy;
    }

    public function find(string $id): ?RoomState
    {
        $raw = $this->connection()->get($this->docKey($id));

        return is_string($raw) ? $this->decode($raw) : null;
    }

    public function findIdByCode(string $code): ?string
    {
        return $this->resolveIndex(self::CODE_PREFIX.$code);
    }

    public function findIdByInviteKey(string $key): ?string
    {
        return $this->resolveIndex(self::INVITE_PREFIX.$key);
    }

    public function mutate(string $id, Closure $change, Closure $dueAt, bool $writeUnchanged = false): ?RoomChange
    {
        for ($attempt = 1; $attempt <= $this->conflictAttempts; $attempt++) {
            [$raw, $revision] = $this->readDocument($id);

            if ($raw === null) {
                return null;
            }

            $result = $change($this->decode($raw));

            if ($result->closed !== null) {
                if ($this->deleteAtRevision($id, $revision, $result->state)) {
                    return $result;
                }
            } else {
                $encoded = $this->encode($result->state);

                if ($encoded === $raw && ! $writeUnchanged) {
                    return $result;
                }

                if ($this->writeAtRevision($id, $revision, $encoded, $dueAt($result->state), $result->state)) {
                    return $result;
                }
            }

            usleep(random_int($this->conflictSleepMinUs, $this->conflictSleepMaxUs));
        }

        throw QuizRoomException::busy();
    }

    public function dueRoomIds(int $nowMs, int $limit): array
    {
        $ids = $this->connection()->zrangebyscore(self::DEADLINES, '-inf', (string) $nowMs, ['limit' => ['offset' => 0, 'count' => $limit]]);

        return array_values(array_map(strval(...), (array) $ids));
    }

    public function postpone(string $id, int $dueAtMs): void
    {
        $this->connection()->zadd(self::DEADLINES, [$id => $dueAtMs]);
    }

    public function forget(string $id): void
    {
        $this->connection()->zrem(self::DEADLINES, $id);
    }

    public function joinablePublicRooms(int $limit): array
    {
        $ids = array_values(array_map(strval(...), (array) $this->connection()->zrevrange(self::PUBLIC, 0, $this->publicScan - 1)));

        if ($ids === []) {
            return [];
        }

        $documents = (array) $this->connection()->mget(array_map($this->docKey(...), $ids));
        $rooms = [];

        foreach ($ids as $index => $id) {
            $raw = $documents[$index] ?? null;

            if (! is_string($raw)) {
                $this->connection()->zrem(self::PUBLIC, $id);

                continue;
            }

            $room = $this->decode($raw);

            if (in_array($room->status, [RoomStatus::Lobby, RoomStatus::Finished], true) && $room->visibility === RoomVisibility::Public && count($room->members) < $room->options->memberLimit) {
                $rooms[] = $room;
            }

            if (count($rooms) >= $limit) {
                break;
            }
        }

        return $rooms;
    }

    /**
     * Removes open-room entries whose documents have expired, so the cap counts only live rooms.
     */
    private function pruneOpen(): void
    {
        foreach ((array) $this->connection()->zrange(self::OPEN, 0, -1) as $id) {
            if ($this->connection()->exists($this->docKey((string) $id)) === 0) {
                $this->connection()->zrem(self::OPEN, (string) $id);
            }
        }
    }

    /**
     * @return array{0: ?string, 1: string}
     */
    private function readDocument(string $id): array
    {
        [$raw, $revision] = array_pad((array) $this->connection()->mget([$this->docKey($id), $this->revKey($id)]), 2, null);

        return [is_string($raw) ? $raw : null, is_string($revision) ? $revision : '0'];
    }

    private function writeAtRevision(string $id, string $revision, string $encoded, int $dueAtMs, RoomState $state): bool
    {
        $written = $this->script(
            self::WRITE_LUA,
            5,
            $this->docKey($id),
            $this->revKey($id),
            self::DEADLINES,
            $state->code !== null ? self::CODE_PREFIX.$state->code : self::NO_CODE_KEY,
            self::INVITE_PREFIX.$state->inviteKey,
            $revision,
            (string) ((int) $revision + 1),
            $encoded,
            (string) $this->ttlMs,
            (string) $dueAtMs,
            $id,
            $state->code !== null ? '1' : '0',
        );

        return (int) $written === 1;
    }

    private function deleteAtRevision(string $id, string $revision, RoomState $state): bool
    {
        $deleted = $this->script(
            self::DELETE_LUA,
            7,
            $this->docKey($id),
            $this->revKey($id),
            self::DEADLINES,
            $state->code !== null ? self::CODE_PREFIX.$state->code : self::NO_CODE_KEY,
            self::INVITE_PREFIX.$state->inviteKey,
            self::OPEN,
            self::PUBLIC,
            $revision,
            $id,
            $state->code !== null ? '1' : '0',
        );

        return (int) $deleted === 1;
    }

    /**
     * The room id an index key points to. A room that no longer exists takes its index with it.
     */
    private function resolveIndex(string $key): ?string
    {
        $raw = $this->connection()->get($key);

        if (! is_string($raw)) {
            return null;
        }

        try {
            $index = json_decode($raw, true, 4, JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            $this->connection()->del($key);

            return null;
        }

        $id = is_array($index) && ($index['kind'] ?? null) === self::KIND_ROOM ? (string) ($index['id'] ?? '') : '';

        if ($id === '' || $this->connection()->exists($this->docKey($id)) === 0) {
            $this->connection()->del($key);

            return null;
        }

        return $id;
    }

    private function indexValue(string $id): string
    {
        return json_encode(['kind' => self::KIND_ROOM, 'id' => $id], JSON_THROW_ON_ERROR);
    }

    private function encode(RoomState $room): string
    {
        return json_encode($room->toStorage(), JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }

    private function decode(string $raw): RoomState
    {
        /** @var array<string, mixed> $data */
        $data = json_decode($raw, true, 64, JSON_THROW_ON_ERROR);

        return RoomState::fromStorage($data);
    }

    private function docKey(string $id): string
    {
        return self::DOC_PREFIX.$id;
    }

    private function revKey(string $id): string
    {
        return self::DOC_PREFIX.$id.':rev';
    }

    /**
     * Runs a Lua script the way Redis EVAL takes it: the script, the number of keys, then the keys and the arguments.
     */
    private function script(string $script, int $keyCount, string|int ...$keysAndArguments): mixed
    {
        /** @var PhpRedisConnection|PredisConnection $connection */
        $connection = $this->connection();

        // Through eval(), not command(): the two clients take the arguments in a different order, and eval() hides it.
        return $connection->eval($script, $keyCount, ...$keysAndArguments);
    }

    private function connection(): Connection
    {
        return $this->redis->connection($this->connection);
    }
}
