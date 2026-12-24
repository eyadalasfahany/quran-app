<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Support;

/**
 * The Reverb app keys the quiz socket needs (ADR 0150). Shared by the socket test command and the startup check.
 */
final class ReverbKeys
{
    /** Config name => environment variable. */
    private const VARIABLES = [
        'app_id' => 'REVERB_APP_ID',
        'key' => 'REVERB_APP_KEY',
        'secret' => 'REVERB_APP_SECRET',
    ];

    /**
     * The environment variable names whose value is missing. Values are never returned.
     *
     * @return list<string>
     */
    public static function missing(): array
    {
        $missing = [];

        foreach (self::VARIABLES as $setting => $variable) {
            $value = config('broadcasting.connections.reverb.'.$setting);

            if (! is_string($value) || $value === '') {
                $missing[] = $variable;
            }
        }

        return $missing;
    }
}
