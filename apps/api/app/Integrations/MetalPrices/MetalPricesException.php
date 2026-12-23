<?php

declare(strict_types=1);

namespace App\Integrations\MetalPrices;

use RuntimeException;

/**
 * Messages never include the API key or the response body: both can echo the key.
 */
final class MetalPricesException extends RuntimeException {}
