<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Http\Controllers;

use App\Domains\Fiqh\Http\Resources\FiqhStatusResource;
use App\Domains\Fiqh\Services\FiqhAvailability;
use App\Http\Controllers\Controller;

/**
 * Whether the app shows the fiqh tab (ADR 0107). Never 404, unlike the question routes.
 */
final class ShowFiqhStatusController extends Controller
{
    public function __construct(private readonly FiqhAvailability $availability) {}

    public function __invoke(): FiqhStatusResource
    {
        return new FiqhStatusResource($this->availability->enabled());
    }
}
