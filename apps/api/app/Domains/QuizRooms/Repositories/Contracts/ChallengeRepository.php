<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Repositories\Contracts;

use App\Domains\QuizRooms\Data\ChallengeState;
use App\Domains\QuizRooms\Enums\InsertOutcome;
use Closure;

/**
 * Stores challenges: one document per challenge, kept until its `expires_at_ms` (contract §6). Every change is a
 * compare-and-set on the whole stored document, so two writers never lose an update.
 */
interface ChallengeRepository
{
    /**
     * Creates the challenge, its code and invite-key indexes. Reserves the code atomically and refuses past the open cap.
     */
    public function insert(ChallengeState $challenge, int $maxOpen): InsertOutcome;

    /**
     * The challenge, or null when it does not exist or has expired.
     */
    public function find(string $id): ?ChallengeState;

    /**
     * The challenge id a code points to, or null. A room's code is not a challenge's: it answers null and is left alone.
     */
    public function findIdByCode(string $code): ?string;

    /**
     * The challenge id an invite key points to, or null.
     */
    public function findIdByInviteKey(string $key): ?string;

    /**
     * Runs `$change` on a fresh copy of the challenge and writes the result if it changed. Retries on a conflict. Returns
     * the final state, or null when the challenge does not exist or has expired. A change that throws writes nothing.
     *
     * @param  Closure(ChallengeState): void  $change
     */
    public function mutate(string $id, Closure $change): ?ChallengeState;
}
