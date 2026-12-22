<?php

declare(strict_types=1);

namespace App\Integrations\PlayIntegrity;

use RuntimeException;

/**
 * Google cannot be reached or does not answer as expected, or the service account is missing or unusable. Never a pass.
 */
final class PlayIntegrityUnavailableException extends RuntimeException {}
