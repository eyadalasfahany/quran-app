<?php

declare(strict_types=1);

namespace App\Domains\Announcements\Http\Controllers;

use App\Domains\Announcements\Services\AnnouncementImageStore;
use App\Http\Controllers\Controller;
use Illuminate\Http\Response;

/**
 * Serves a stored announcement image to the admin form's preview from the panel's own origin (ADR 0103). The public R2
 * host sends no CORS headers, so the browser can't fetch it from there for FilePond. Admin-only (panel auth); the route
 * takes only the content hash, so no other bucket object can be read.
 */
final class AnnouncementImagePreviewController extends Controller
{
    public function __construct(private readonly AnnouncementImageStore $images) {}

    public function __invoke(string $hash): Response
    {
        $bytes = $this->images->read("announcements/{$hash}.webp");

        abort_if($bytes === null, 404);

        return response($bytes, 200, [
            'Content-Type' => 'image/webp',
            // The key is the content hash, so the bytes never change.
            'Cache-Control' => 'private, max-age=31536000, immutable',
        ]);
    }
}
