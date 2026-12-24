<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Services;

use App\Domains\QuizRooms\Data\QuizTarget;
use App\Domains\QuizRooms\Enums\QuizTargetKind;
use App\Domains\QuizRooms\Exceptions\QuizRoomException;
use App\Domains\QuizRooms\Repositories\Contracts\ChallengeRepository;
use App\Domains\QuizRooms\Repositories\Contracts\RoomRepository;
use App\Domains\QuizRooms\Support\RoomCodeAttempts;

/**
 * What a code or an invite key names: a room or a challenge (contract §3, §6). The code box is shared, so both are looked up.
 * A code that names either is no wrong code; only a code that names nothing counts against the address.
 */
final class QuizTargets
{
    public function __construct(
        private readonly RoomRepository $rooms,
        private readonly ChallengeRepository $challenges,
        private readonly RoomCodeAttempts $codeAttempts,
    ) {}

    /**
     * @throws QuizRoomException (429) when wrong codes are over the limit
     */
    public function forCode(string $code, string $ip): ?QuizTarget
    {
        $this->codeAttempts->assertAllowed($ip);

        $roomId = $this->rooms->findIdByCode($code);

        if ($roomId !== null) {
            return new QuizTarget(QuizTargetKind::Room, $roomId);
        }

        $challengeId = $this->challenges->findIdByCode($code);

        if ($challengeId !== null) {
            return new QuizTarget(QuizTargetKind::Challenge, $challengeId);
        }

        $this->codeAttempts->recordWrong($ip);

        return null;
    }

    public function forInviteKey(string $key): ?QuizTarget
    {
        $roomId = $this->rooms->findIdByInviteKey($key);

        if ($roomId !== null) {
            return new QuizTarget(QuizTargetKind::Room, $roomId);
        }

        $challengeId = $this->challenges->findIdByInviteKey($key);

        return $challengeId === null ? null : new QuizTarget(QuizTargetKind::Challenge, $challengeId);
    }
}
