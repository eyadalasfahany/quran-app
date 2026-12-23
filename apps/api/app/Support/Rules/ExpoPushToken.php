<?php

declare(strict_types=1);

namespace App\Support\Rules;

/**
 * The one format rule for an Expo push token (ADR 0132, ADR 0134). String rules, not a closure or rule object, so
 * the OpenAPI export keeps the pattern and the length (the contract must only grow).
 */
final class ExpoPushToken
{
    public const string PATTERN = '/^ExponentPushToken\[[A-Za-z0-9_-]{1,200}\]\z/';

    /**
     * @return list<string>
     */
    public static function rules(): array
    {
        return ['string', 'max:220', 'regex:'.self::PATTERN];
    }
}
