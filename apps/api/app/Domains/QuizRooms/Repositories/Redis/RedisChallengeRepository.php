<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Repositories\Redis;

use App\Domains\QuizRooms\Contracts\RoomClock;
use App\Domains\QuizRooms\Data\ChallengeState;
use App\Domains\QuizRooms\Enums\InsertOutcome;
use App\Domains\QuizRooms\Exceptions\QuizRoomException;
use App\Domains\QuizRooms\Repositories\Contracts\ChallengeRepository;
use App\Domains\QuizRooms\Support\CodeIndex;
use Closure;
use Illuminate\Contracts\Redis\Factory as RedisFactory;
use Illuminate\Redis\Connections\Connection;
use Illuminate\Redis\Connections\PhpRedisConnection;
use Illuminate\Redis\Connections\PredisConnection;

/**
 * Redis storage for challenges (contract §6). One document per challenge at quiz:challenge:{id}, kept until its expiry.
 * A compare-and-set writes only when the stored document is still the copy the change read, so the whole document is the
 * revision (its `version` makes every write a new one). Open challenges sit in one sorted set, scored by expiry, so the
 * cap counts only live ones. Keys are passed to Redis as KEYS, so a configured prefix applies to them.
 */
final class RedisChallengeRepository implements ChallengeRepository
{
    private const string DOC_PREFIX = 'quiz:challenge:';

    private const string OPEN = 'quiz:challenges:open';

    private const string CODE_PREFIX = 'quiz:code:';

    private const string INVITE_PREFIX = 'quiz:invite:';

    private const string INSERT_LUA = <<<'LUA'
        if redis.call('EXISTS', KEYS[3]) == 1 then return 'code' end
        redis.call('ZREMRANGEBYSCORE', KEYS[2], '-inf', ARGV[5])
        if redis.call('EXISTS', KEYS[1]) == 1 then return 'busy' end
        if redis.call('ZCARD', KEYS[2]) >= tonumber(ARGV[6]) then return 'busy' end
        redis.call('SET', KEYS[1], ARGV[2], 'PX', ARGV[4])
        redis.call('SET', KEYS[3], ARGV[7], 'PX', ARGV[4])
        redis.call('SET', KEYS[4], ARGV[8], 'PX', ARGV[4])
        redis.call('ZADD', KEYS[2], ARGV[3], ARGV[1])
        return 'ok'
        LUA;

    private const string WRITE_LUA = <<<'LUA'
        if redis.call('GET', KEYS[1]) ~= ARGV[1] then return 0 end
        redis.call('SET', KEYS[1], ARGV[2], 'PX', ARGV[3])
        return 1
        LUA;

    public function __construct(
        private readonly RedisFactory $redis,
        private readonly string $connection,
        private readonly RoomClock $clock,
        private readonly int $ttlMs,
        private readonly int $conflictAttempts,
        private readonly int $conflictSleepMinUs,
        private readonly int $conflictSleepMaxUs,
    ) {}

    public function insert(ChallengeState $challenge, int $maxOpen): InsertOutcome
    {
        $result = (string) $this->script(
            self::INSERT_LUA,
            4,
            $this->docKey($challenge->id),
            self::OPEN,
            self::CODE_PREFIX.$challenge->code,
            self::INVITE_PREFIX.$challenge->inviteKey,
            $challenge->id,
            $this->encode($challenge),
            (string) $challenge->expiresAtMs,
            (string) $this->ttlMs,
            (string) $this->clock->nowMs(),
            (string) $maxOpen,
            CodeIndex::encode(CodeIndex::KIND_CHALLENGE, $challenge->id),
            CodeIndex::encode(CodeIndex::KIND_CHALLENGE, $challenge->id),
        );

        return InsertOutcome::tryFrom($result) ?? InsertOutcome::Busy;
    }

    public function find(string $id): ?ChallengeState
    {
        $raw = $this->connection()->get($this->docKey($id));

        if (! is_string($raw)) {
            return null;
        }

        $state = $this->decode($raw);

        return $state->expiresAtMs > $this->clock->nowMs() ? $state : null;
    }

    public function findIdByCode(string $code): ?string
    {
        return $this->resolveIndex(self::CODE_PREFIX.$code);
    }

    public function findIdByInviteKey(string $key): ?string
    {
        return $this->resolveIndex(self::INVITE_PREFIX.$key);
    }

    public function mutate(string $id, Closure $change): ?ChallengeState
    {
        for ($attempt = 1; $attempt <= $this->conflictAttempts; $attempt++) {
            $raw = $this->connection()->get($this->docKey($id));

            if (! is_string($raw)) {
                return null;
            }

            $state = $this->decode($raw);
            $now = $this->clock->nowMs();

            if ($state->expiresAtMs <= $now) {
                return null;
            }

            $change($state);

            if ($this->encode($state) === $raw) {
                return $state;
            }

            $state->version++;

            if ($this->writeAtRevision($id, $raw, $state, $state->expiresAtMs - $now)) {
                return $state;
            }

            usleep(random_int($this->conflictSleepMinUs, $this->conflictSleepMaxUs));
        }

        throw QuizRoomException::busy();
    }

    /**
     * Writes the document only if it still holds `$expected`. The TTL stops at the challenge's expiry: it is never refreshed.
     */
    private function writeAtRevision(string $id, string $expected, ChallengeState $state, int $ttlMs): bool
    {
        $written = $this->script(self::WRITE_LUA, 1, $this->docKey($id), $expected, $this->encode($state), (string) max(1, $ttlMs));

        return (int) $written === 1;
    }

    /**
     * The challenge id an index key points to. A challenge that no longer exists takes its index with it. An index of a
     * room is not ours: it is left alone and answers null.
     */
    private function resolveIndex(string $key): ?string
    {
        $raw = $this->connection()->get($key);

        if (! is_string($raw)) {
            return null;
        }

        $index = CodeIndex::decode($raw);

        if ($index === null) {
            $this->connection()->del($key);

            return null;
        }

        if ($index['kind'] !== CodeIndex::KIND_CHALLENGE) {
            return null;
        }

        $id = $index['id'];

        if ($this->find($id) === null) {
            $this->connection()->del($key);

            return null;
        }

        return $id;
    }

    private function encode(ChallengeState $challenge): string
    {
        return json_encode($challenge->toStorage(), JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }

    private function decode(string $raw): ChallengeState
    {
        /** @var array<string, mixed> $data */
        $data = json_decode($raw, true, 64, JSON_THROW_ON_ERROR);

        return ChallengeState::fromStorage($data);
    }

    private function docKey(string $id): string
    {
        return self::DOC_PREFIX.$id;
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
