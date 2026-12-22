<?php

declare(strict_types=1);

namespace App\Integrations\Expo;

/**
 * One message's result from Expo: the ticket id when accepted, otherwise only Expo's error code.
 */
final readonly class ExpoOutcome
{
    private function __construct(
        public bool $accepted,
        public ?string $ticketId,
        public ?string $errorCode,
    ) {}

    /**
     * A receipt that says ok has no ticket id, so the id is optional.
     */
    public static function accepted(?string $ticketId): self
    {
        return new self(true, $ticketId, null);
    }

    public static function rejected(string $errorCode): self
    {
        return new self(false, null, $errorCode);
    }
}
