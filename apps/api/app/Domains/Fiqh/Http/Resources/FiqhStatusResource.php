<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @property bool $resource
 */
final class FiqhStatusResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array{enabled: bool}
     */
    public function toArray(Request $request): array
    {
        return [
            'enabled' => (bool) $this->resource,
        ];
    }
}
