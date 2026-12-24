<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Exceptions;

use App\Support\ProblemDetails\ProvidesProblemCode;
use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * A rule of the quiz rooms refused a request (contract §3). Each one carries its status and its stable code.
 */
final class QuizRoomException extends HttpException implements ProvidesProblemCode
{
    private function __construct(
        int $status,
        private readonly string $stableCode,
        string $message = '',
    ) {
        parent::__construct($status, $message);
    }

    public static function notFound(): self
    {
        return new self(404, 'quiz_room_not_found');
    }

    public static function full(): self
    {
        return new self(409, 'quiz_room_full');
    }

    public static function playing(): self
    {
        return new self(409, 'quiz_room_playing');
    }

    public static function removed(): self
    {
        return new self(403, 'quiz_room_removed');
    }

    public static function memberRequired(): self
    {
        return new self(401, 'quiz_room_member_required');
    }

    public static function hostOnly(): self
    {
        return new self(403, 'quiz_room_host_only');
    }

    public static function notReady(): self
    {
        return new self(409, 'quiz_room_not_ready');
    }

    public static function wrongState(): self
    {
        return new self(409, 'quiz_room_wrong_state');
    }

    public static function answerClosed(): self
    {
        return new self(409, 'quiz_answer_closed');
    }

    /** Too many wrong codes from this address or from everyone (plan §3). Problem code too_many_requests. */
    public static function tooManyCodes(): self
    {
        return new self(429, 'too_many_requests');
    }

    /** A challenge that does not exist, is expired, or is named by the wrong kind of code (contract §6). */
    public static function challengeNotFound(): self
    {
        return new self(404, 'quiz_challenge_not_found');
    }

    /** The challenge already has ten players (contract §6). */
    public static function challengeFull(): self
    {
        return new self(409, 'quiz_challenge_full');
    }

    public static function busy(): self
    {
        return new self(503, 'quiz_rooms_busy');
    }

    /** The member limit is below the members already in the room. Reported as a validation problem (422). */
    public static function memberLimitBelowMembers(): self
    {
        return new self(422, 'validation_failed', 'The member limit is below the number of members in the room.');
    }

    public function problemCode(): string
    {
        return $this->stableCode;
    }
}
