<?php

declare(strict_types=1);

namespace App\Domains\Announcements\Exceptions;

use RuntimeException;

/**
 * An uploaded announcement image could not be read or re-encoded.
 */
final class AnnouncementImageException extends RuntimeException {}
