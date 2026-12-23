<?php

declare(strict_types=1);

namespace App\Domains\Mushaf\Exceptions;

use RuntimeException;

/**
 * A riwayah text input is missing, changed (its SHA-256 or size differs from the manifest), or its counts or ayah map do not
 * match. The import and the pack build refuse it; nothing is written (ADR 0100).
 */
final class RiwayahTextException extends RuntimeException {}
