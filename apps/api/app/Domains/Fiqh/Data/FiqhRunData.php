<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Data;

use App\Domains\Fiqh\Enums\FiqhRunErrorCode;
use App\Domains\Fiqh\Enums\FiqhRunStatus;
use Spatie\LaravelData\Data;

/**
 * A run as the service reports it, validated (FiqhRun in the plan's contract). Carries values between layers only.
 */
final class FiqhRunData extends Data
{
    /**
     * @param  list<FiqhProgressEventData>  $progress
     */
    public function __construct(
        public readonly string $id,
        public readonly FiqhRunStatus $status,
        public readonly array $progress,
        public readonly ?FiqhAnswerData $answer,
        public readonly ?FiqhRunErrorCode $errorCode,
        public readonly ?FiqhOutOfScopeData $outOfScope = null,
    ) {}
}
