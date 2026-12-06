<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Enums;

/**
 * Why a failed run failed. Only set when the run's status is failed.
 */
enum FiqhRunErrorCode: string
{
    case RunFailed = 'run_failed';
    case Timeout = 'timeout';
}
