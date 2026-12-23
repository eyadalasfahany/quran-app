<?php

declare(strict_types=1);

namespace App\Domains\Mushaf\Packs;

use App\Domains\Content\Data\ContentPackData;
use App\Domains\Content\Models\Resource;
use App\Domains\Content\Packs\PackBuildException;
use App\Domains\Content\Packs\PackSchema;
use App\Domains\Content\Packs\RawPackStore;
use App\Domains\Mushaf\Exceptions\RiwayahTextException;
use App\Domains\Mushaf\Records\RiwayahTextEdition;
use App\Domains\Mushaf\Sources\RiwayahTextSource;
use Carbon\CarbonImmutable;
use Illuminate\Database\UniqueConstraintViolationException;
use Throwable;

/**
 * Builds the text pack of one riwayah (ADR 0100): every ayah as released, the riwayah's ayah map and its font. The pack is a plain
 * SQLite file, stored uncompressed like the SVG mushaf packs. The inputs are checked again at build time, so a changed file is
 * refused rather than packed.
 */
final class RiwayahTextPackBuilder
{
    public function __construct(
        private readonly RiwayahTextSource $source,
        private readonly RawPackStore $store,
    ) {}

    /**
     * @throws PackBuildException
     */
    public function build(Resource $resource): ContentPackData
    {
        $existing = $this->store->existing($resource);

        if ($existing !== null) {
            return $existing;
        }

        try {
            $edition = $this->source->load((string) $resource->source_key);
        } catch (RiwayahTextException $exception) {
            throw new PackBuildException($exception->getMessage(), previous: $exception);
        }

        $temp = $this->store->tempPath('riwayah-text', $resource);
        $path = $this->store->path($resource);
        $writer = null;

        try {
            $builtAt = CarbonImmutable::now('UTC');
            $writer = RiwayahTextPackWriter::create($temp);
            $rowCount = $this->write($writer, $resource, $edition, $builtAt);
            $writer->close();
            $writer = null;

            return $this->store->publish($resource, $path, $temp, 'riwayah text', $rowCount, $builtAt, PackSchema::RIWAYAH_TEXT_VERSION, false);
        } catch (UniqueConstraintViolationException) {
            return $this->store->recordedByOther($resource, $path);
        } catch (PackBuildException $exception) {
            throw $exception;
        } catch (Throwable $exception) {
            throw new PackBuildException('Could not build the content pack.', previous: $exception);
        } finally {
            $writer?->close();

            if (is_file($temp)) {
                unlink($temp);
            }
        }
    }

    /**
     * @return int<0, max> the rows written
     */
    private function write(RiwayahTextPackWriter $writer, Resource $resource, RiwayahTextEdition $edition, CarbonImmutable $builtAt): int
    {
        $writer->begin();
        $writer->createSchema();
        $writer->writeMeta([
            'pack_schema_version' => (string) PackSchema::RIWAYAH_TEXT_VERSION,
            'resource_id' => (string) $resource->id,
            'group' => $resource->group->value,
            'version' => (string) $resource->version,
            'built_at' => $builtAt->toIso8601ZuluString('millisecond'),
            'riwayah' => $edition->key,
            'ayah_count' => (string) $edition->ayahCount,
            'text_sha256' => $edition->textSha256,
            'font_sha256' => $edition->fontSha256,
            'content_digest' => $edition->contentDigest(),
        ]);

        $rowCount = 0;

        foreach ($edition->verses as $verse) {
            $writer->insertVerse($verse);
            $rowCount++;
        }

        $writer->insertFont($edition->key, $edition->fontBytes);
        $rowCount++;

        $writer->commit();

        return $rowCount;
    }
}
