<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Services;

use App\Domains\QuizRooms\Data\QuizLookupPreview;
use App\Domains\QuizRooms\Data\RoomLookup;
use App\Domains\QuizRooms\Enums\QuizTargetKind;
use App\Domains\QuizRooms\Exceptions\QuizRoomException;
use App\Domains\QuizRooms\Repositories\Contracts\ChallengeRepository;
use App\Domains\QuizRooms\Repositories\Contracts\RoomRepository;

/**
 * The preview of POST quiz/rooms/preview (contract §3, §6): a code or an invite key may name a room or a challenge, and
 * the answer says which. A room id names a room only.
 */
final class QuizPreviewService
{
    public function __construct(
        private readonly QuizRoomService $rooms,
        private readonly RoomRepository $roomRepository,
        private readonly ChallengeRepository $challenges,
        private readonly ChallengeEngine $engine,
        private readonly QuizTargets $targets,
    ) {}

    public function preview(RoomLookup $lookup, ?string $phoneId): QuizLookupPreview
    {
        if ($lookup->roomId !== null) {
            return new QuizLookupPreview(QuizTargetKind::Room, $this->rooms->preview($lookup, $phoneId), null);
        }

        $target = $lookup->code !== null
            ? $this->targets->forCode($lookup->code, $lookup->ip)
            : $this->targets->forInviteKey((string) $lookup->inviteKey);

        if ($target === null) {
            throw QuizRoomException::notFound();
        }

        if ($target->kind === QuizTargetKind::Room) {
            $room = $this->roomRepository->find($target->id) ?? throw QuizRoomException::notFound();

            return new QuizLookupPreview(QuizTargetKind::Room, $this->rooms->previewOf($room, $phoneId), null);
        }

        $challenge = $this->challenges->find($target->id) ?? throw QuizRoomException::notFound();

        return new QuizLookupPreview(QuizTargetKind::Challenge, null, $this->engine->preview($challenge));
    }
}
