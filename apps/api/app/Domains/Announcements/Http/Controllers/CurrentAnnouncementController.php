<?php

declare(strict_types=1);

namespace App\Domains\Announcements\Http\Controllers;

use App\Domains\Announcements\Http\Resources\AnnouncementResource;
use App\Domains\Announcements\Services\AnnouncementService;
use App\Http\Controllers\Controller;
use Carbon\CarbonImmutable;
use Dedoc\Scramble\Attributes\Response;
use Illuminate\Http\Response as HttpResponse;

/**
 * The newest live «What's new» announcement (ADR 0103). Public, no token; 204 when nothing is live.
 */
final class CurrentAnnouncementController extends Controller
{
    public function __construct(private readonly AnnouncementService $announcements) {}

    #[Response(204, 'No announcement is live.', type: 'null')]
    #[Response(304, 'Not modified.', type: 'null')]
    public function __invoke(): AnnouncementResource|HttpResponse
    {
        $announcement = $this->announcements->current(CarbonImmutable::now());

        return $announcement === null ? response()->noContent() : new AnnouncementResource($announcement);
    }
}
