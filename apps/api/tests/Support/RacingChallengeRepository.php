<?php

declare(strict_types=1);

namespace Tests\Support;

use App\Domains\QuizRooms\Data\ChallengeState;
use App\Domains\QuizRooms\Enums\InsertOutcome;
use App\Domains\QuizRooms\Repositories\Contracts\ChallengeRepository;
use Closure;

/**
 * Wraps the real challenge repository. The first write that is changed runs `$race` before its own change, so a competing
 * write lands between this change's read and its compare-and-set. Used once, by the race tests.
 */
final class RacingChallengeRepository implements ChallengeRepository
{
    /** @var (Closure(ChallengeRepository): void)|null */
    public ?Closure $race = null;

    public int $races = 0;

    public function __construct(private readonly ChallengeRepository $inner) {}

    public function insert(ChallengeState $challenge, int $maxOpen): InsertOutcome
    {
        return $this->inner->insert($challenge, $maxOpen);
    }

    public function find(string $id): ?ChallengeState
    {
        return $this->inner->find($id);
    }

    public function findIdByCode(string $code): ?string
    {
        return $this->inner->findIdByCode($code);
    }

    public function findIdByInviteKey(string $key): ?string
    {
        return $this->inner->findIdByInviteKey($key);
    }

    public function mutate(string $id, Closure $change): ?ChallengeState
    {
        $raced = false;

        $wrapped = function (ChallengeState $state) use ($change, &$raced): void {
            if (! $raced && $this->race !== null) {
                $raced = true;
                $race = $this->race;
                $this->race = null;
                $this->races++;

                $race($this->inner);
            }

            $change($state);
        };

        return $this->inner->mutate($id, $wrapped);
    }
}
