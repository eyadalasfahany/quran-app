<?php

declare(strict_types=1);

namespace App\Domains\Zakat\Http\Controllers;

use App\Domains\Zakat\Http\Resources\ZakatPricesResource;
use App\Domains\Zakat\Services\ZakatPriceSnapshots;
use App\Http\Controllers\Controller;
use Dedoc\Scramble\Attributes\Response;
use Illuminate\Http\Response as HttpResponse;

final class ZakatPricesController extends Controller
{
    public function __construct(private readonly ZakatPriceSnapshots $snapshots) {}

    #[Response(204, 'No price snapshot exists yet.', type: 'null')]
    public function __invoke(): ZakatPricesResource|HttpResponse
    {
        $snapshot = $this->snapshots->latest();

        return $snapshot === null ? response()->noContent() : new ZakatPricesResource($snapshot);
    }
}
