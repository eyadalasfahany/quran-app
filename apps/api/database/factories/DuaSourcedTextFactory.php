<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Domains\Duas\Models\DuaItem;
use App\Domains\Duas\Models\DuaSourcedText;
use Database\Factories\Concerns\CreatesDuasResource;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\DB;

/**
 * @extends Factory<DuaSourcedText>
 */
class DuaSourcedTextFactory extends Factory
{
    use CreatesDuasResource;

    protected $model = DuaSourcedText::class;

    private const string PLACEHOLDER_AR = 'نص تجريبي ١ — ليس دعاءً';

    private static int $nextSourceKey = 1;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        /** @var DuaItem $item */
        $item = DuaItemFactory::new()->sourced('masnun:'.fake()->unique()->numerify('####'))->create();

        return [
            'resource_id' => $item->resource_id,
            'item_id' => $item->id,
            'origin' => 'masnun',
            'text_ar_raw' => self::PLACEHOLDER_AR,
            'text_ar' => self::PLACEHOLDER_AR,
            'instruction_ar' => null,
            'text_en' => null,
            'reference' => 'FIXTURE reference — not a dua',
            'reference_raw' => 'FIXTURE reference — not a dua',
            'text_search' => 'fixture text search',
            'source_id' => fn (): int => $this->sourceIdFor('masnun-dua', 'granted'),
            'source_key' => 'b-'.self::$nextSourceKey++,
            'source_text_sha256' => hash('sha256', self::PLACEHOLDER_AR),
            'excerpt_sha256' => null,
            'excerpt_segments' => null,
            'source_version' => 'FIXTURE',
            'imported_at' => now(),
        ];
    }

    public function hisn(): static
    {
        return $this->state(fn (): array => [
            'origin' => 'sunnah_hisn',
            'source_id' => fn (): int => $this->sourceIdFor('sunnahcom', 'pending'),
            'source_key' => 'h-'.self::$nextSourceKey++,
        ]);
    }

    public function english(): static
    {
        return $this->state(fn (): array => ['text_en' => 'FIXTURE meaning 1']);
    }

    /**
     * Returns a content_sources id. Inserts the row only when it is missing: `sunnahcom` is seeded by a migration.
     */
    private function sourceIdFor(string $code, string $permissionStatus): int
    {
        $existing = DB::table('content_sources')->where('code', $code)->value('id');

        if (is_int($existing)) {
            return $existing;
        }

        return (int) DB::table('content_sources')->insertGetId([
            'code' => $code,
            'name' => 'FIXTURE '.$code,
            'licence_url' => 'https://example.com/licence',
            'attribution_ar' => 'FIXTURE',
            'attribution_en' => 'FIXTURE',
            'permission_status' => $permissionStatus,
            'notes' => 'FIXTURE',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }
}
