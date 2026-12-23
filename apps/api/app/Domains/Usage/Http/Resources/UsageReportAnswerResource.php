<?php

declare(strict_types=1);

namespace App\Domains\Usage\Http\Resources;

use App\Domains\Usage\Data\UsageReportAnswerData;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @property UsageReportAnswerData $resource
 */
final class UsageReportAnswerResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array{pass: string|null}
     */
    public function toArray(Request $request): array
    {
        return [
            'pass' => $this->resource->pass,
        ];
    }
}
