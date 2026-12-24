<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Resources;

use App\Domains\QuizRooms\Data\ChallengeView;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * The caller's attempt in a challenge, with the challenge and the ranking once finished (contract §6). The right answer is
 * only in the reveal of a closed question; questions not started yet are not sent at all.
 *
 * @property ChallengeView $resource
 */
final class QuizChallengeAttemptResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $challenge = $this->resource->challenge;
        $attempt = $this->resource->attempt;
        $host = $challenge->host();

        return [
            'token' => $this->resource->token,
            'server_time_ms' => $this->resource->nowMs,
            'challenge' => [
                'id' => $challenge->id,
                'code' => $challenge->code,
                'invite_key' => $challenge->inviteKey,
                'host' => ['icon' => $host->icon->value, 'name' => $host->name],
                'player_count' => count($challenge->players),
                'player_limit' => $challenge->playerLimit,
                'question_count' => count($challenge->questions),
                'seconds' => $challenge->seconds,
                'expires_at_ms' => $challenge->expiresAtMs,
            ],
            'attempt' => [
                'seat' => $attempt->seat,
                'status' => $attempt->status->value,
                'score' => $attempt->score,
                'answer_ms' => $attempt->answerMs,
                'question_index' => $attempt->questionIndex,
                'starts_at_ms' => $attempt->startsAtMs,
                'closes_at_ms' => $attempt->closesAtMs,
                'question' => $attempt->question === null ? null : new QuizRoomQuestionResource($attempt->question),
                'reveal' => $attempt->reveal === null ? null : [
                    'right_position' => $attempt->reveal->rightPosition,
                    'position' => $attempt->reveal->position,
                    'correct' => $attempt->reveal->correct,
                ],
            ],
            'ranking' => $this->resource->ranking === null ? null : QuizRoomRankResource::collection($this->resource->ranking),
        ];
    }
}
