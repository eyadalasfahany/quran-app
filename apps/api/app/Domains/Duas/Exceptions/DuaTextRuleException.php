<?php

declare(strict_types=1);

namespace App\Domains\Duas\Exceptions;

use RuntimeException;

/**
 * One source text breaks a closed rule (unknown markup, an unresolved Quran quote). It skips that item and is listed by
 * code and id only; the message never carries the text (ADR 0105).
 */
final class DuaTextRuleException extends RuntimeException
{
    public function __construct(public readonly string $ruleCode)
    {
        parent::__construct($ruleCode);
    }
}
