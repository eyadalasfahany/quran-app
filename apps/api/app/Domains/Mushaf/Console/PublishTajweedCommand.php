<?php

declare(strict_types=1);

namespace App\Domains\Mushaf\Console;

use App\Domains\Content\Packs\PackBuildException;
use App\Domains\Mushaf\Exceptions\SvgMushafException;
use App\Domains\Mushaf\Services\SvgMushafTajweedPublisher;
use Illuminate\Console\Command;

final class PublishTajweedCommand extends Command
{
    protected $signature = 'mushaf:publish-tajweed
        {key=hafs : the riwayah key, for example hafs}
        {--with-pending : local only: build from a tajweed map still pending review (refused in production)}';

    protected $description = 'Publish the tajweed colour overlay of an SVG mushaf as its own content pack (ADR 0121).';

    public function handle(SvgMushafTajweedPublisher $publisher): int
    {
        $key = (string) $this->argument('key');

        try {
            $resource = $publisher->publish($key, (bool) $this->option('with-pending'));
        } catch (SvgMushafException|PackBuildException $exception) {
            $this->error($exception->getMessage());

            return self::FAILURE;
        }

        $this->line(sprintf('Published tajweed colours [%s] as version %d.', $key, $resource->version));
        $this->line(sprintf('pack size: %s bytes', (string) ($publisher->packSizeBytes($resource) ?? 'none')));

        return self::SUCCESS;
    }
}
