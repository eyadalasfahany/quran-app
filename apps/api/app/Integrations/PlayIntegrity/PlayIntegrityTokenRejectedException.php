<?php

declare(strict_types=1);

namespace App\Integrations\PlayIntegrity;

use RuntimeException;

/**
 * Google answered 400: the integrity token is malformed, forged or not ours.
 */
final class PlayIntegrityTokenRejectedException extends RuntimeException {}
