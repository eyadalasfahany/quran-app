<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Enums;

/**
 * Where a run is (ADR 0106, two-part answer). The service's own status values, as the contract names them.
 */
enum FiqhRunStatus: string
{
    case Queued = 'queued';
    case Running = 'running';
    case Partial = 'partial';
    case Done = 'done';
    case Failed = 'failed';
}
