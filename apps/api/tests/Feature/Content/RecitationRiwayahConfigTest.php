<?php

declare(strict_types=1);

require_once __DIR__.'/../../Support/ItqanTestManifest.php';

use App\Domains\Content\Enums\ResourceGroup;
use App\Domains\Content\Events\ResourceContentChanged;
use App\Domains\Content\Models\ContentSource;
use App\Domains\Content\Models\Recitation;
use App\Domains\Content\Models\Resource;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Event;

uses(RefreshDatabase::class);

/*
| The riwayat the API ships from Itqan (ADR 0124 decisions 2 and 11, step 13): the config keys must be the riwayat the Python
| lister ships (SHIPPED_RIWAYAT, read as text), and the importer writes riwayah_key and qirat from them.
*/

beforeEach(function (): void {
    Event::fake([ResourceContentChanged::class]);
    config([
        'quran.itqan_released_recitations' => [1],
        'quran.itqan_duplicates' => [],
    ]);
});

/**
 * @return list<string>
 */
function riwayahShippedInLister(): array
{
    $source = (string) file_get_contents(base_path('../../tools/mp3quran-ingest/mp3quran_ingest/itqan.py'));

    expect(preg_match('/^SHIPPED_RIWAYAT = frozenset\(\{(.*?)\}\)/m', $source, $matches))->toBe(1);

    preg_match_all('/"([^"]+)"/u', $matches[1], $names);

    return $names[1];
}

it('maps the four riwayat of wave 1 and 2 to their riwayah_key and qirat', function (): void {
    expect(config('quran.itqan_riwayat'))->toBe([
        'حفص عن عاصم' => ['key' => 'hafs', 'qirat' => 'Hafs'],
        'شعبة عن عاصم' => ['key' => 'shubah', 'qirat' => "Shu'bah"],
        'ورش عن نافع' => ['key' => 'warsh', 'qirat' => 'Warsh'],
        'قالون عن نافع' => ['key' => 'qalun', 'qirat' => 'Qalun'],
    ]);
});

it('ships exactly the riwayat the Python lister ships', function (): void {
    $shipped = riwayahShippedInLister();
    $configured = array_keys(config('quran.itqan_riwayat'));

    sort($shipped);
    sort($configured);

    expect($configured)->toBe($shipped);
});

it('writes riwayah_key and qirat of a shipped riwayah from the config', function (string $riwayah, string $key, string $qirat): void {
    itqanTestManifest([itqanTestRecitation(1, [1], ['riwayah' => $riwayah, 'moshaf_name' => $riwayah])]);

    expect(Artisan::call('itqan:import'))->toBe(0);

    $resource = Resource::query()
        ->where('source_id', ContentSource::query()->where('code', 'itqan')->value('id'))
        ->where('group', ResourceGroup::ChapterRecitations)
        ->where('source_key', '1')
        ->sole();
    $recitation = Recitation::query()->where('resource_id', $resource->id)->sole();

    expect($recitation->riwayah_key)->toBe($key)
        ->and($recitation->qirat)->toBe($qirat);
})->with([
    'shubah' => ['شعبة عن عاصم', 'shubah', "Shu'bah"],
    'warsh' => ['ورش عن نافع', 'warsh', 'Warsh'],
    'qalun' => ['قالون عن نافع', 'qalun', 'Qalun'],
]);

it('still refuses a riwayah that is not in the config', function (): void {
    itqanTestManifest([itqanTestRecitation(1, [1], ['riwayah' => 'الدوري عن أبي عمرو', 'moshaf_name' => 'الدوري'])]);

    expect(Artisan::call('itqan:import'))->toBe(1)
        ->and(Recitation::query()->count())->toBe(0);
});
