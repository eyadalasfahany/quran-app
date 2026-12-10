<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Enums;

/**
 * The graph stages the service reports as progress (spikes/fiqh-rag core/progress.py).
 */
enum FiqhStage: string
{
    case Intent = 'intent';
    case Condense = 'condense';
    case Retrieve = 'retrieve';
    case Rank = 'rank';
    case Generate = 'generate';
    case Verify = 'verify';
    case Grade = 'grade';
    case Rewrite = 'rewrite';
    case Fallback = 'fallback';
    case Summarize = 'summarize';
    case Judge = 'judge';
}
