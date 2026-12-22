<?php

declare(strict_types=1);

namespace App\Domains\Usage\Enums;

enum UsagePlatform: string
{
    case Ios = 'ios';
    case Android = 'android';
}
