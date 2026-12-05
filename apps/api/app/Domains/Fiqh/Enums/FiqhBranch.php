<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Enums;

/**
 * The four Sunni madhhabs and the fatwas, in the order every answer lists them (BRANCHES in the spike).
 */
enum FiqhBranch: string
{
    case Hanafi = 'hanafi';
    case Maliki = 'maliki';
    case Shafii = 'shafii';
    case Hanbali = 'hanbali';
    case Fatwas = 'fatwas';
}
