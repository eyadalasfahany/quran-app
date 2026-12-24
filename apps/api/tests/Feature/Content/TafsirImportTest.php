<?php

declare(strict_types=1);

use App\Domains\Content\Enums\ResourceGroup;
use App\Domains\Content\Exceptions\TafsirImportException;
use App\Domains\Content\Models\ContentPack;
use App\Domains\Content\Models\Resource;
use App\Domains\Content\Models\TafsirEntry;
use App\Domains\Content\Services\TafsirFileReader;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Storage;

uses(RefreshDatabase::class);

/**
 * @param  list<array{int, int, string}>  $records
 * @return array{path: string, sha256: string, name: string, name_ar: string, author_name: string, removed_pattern: string|null, misplaced: list<string>}
 */
function tafsirBook(array $records): array
{
    $path = (string) tempnam(sys_get_temp_dir(), 'tafsir-');
    $lines = array_map(fn (array $record): string => json_encode(['surah' => $record[0], 'ayah' => $record[1], 'text' => $record[2]], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE), $records);
    file_put_contents($path, gzencode(implode("\n", $lines)."\n"));

    return [
        'path' => $path,
        'sha256' => (string) hash_file('sha256', $path),
        'name' => 'Test tafsir',
        'name_ar' => 'تفسير تجريبي',
        'author_name' => 'Test author',
        'removed_pattern' => '/\(p-[٠-٩]+\)/u',
        'misplaced' => [],
    ];
}

it('groups consecutive ayahs with the same text and never joins two surahs', function (): void {
    $book = tafsirBook([[1, 5, 'أ'], [1, 6, 'أ'], [1, 7, 'ب'], [2, 1, 'ب'], [2, 3, 'ب']]);

    $passages = app(TafsirFileReader::class)->passages($book['path'], $book['sha256']);

    expect(array_map(fn (array $passage): string => $passage['first_verse_key'].'-'.$passage['last_verse_key'], $passages))
        ->toBe(['1:5-1:6', '1:7-1:7', '2:1-2:1', '2:3-2:3']);
});

it('removes only the page marks and keeps every other character', function (): void {
    $html = app(TafsirFileReader::class)->html("* *\n\n(p-١٧)\n\nنص (p-١٨)تجريبي [١] (٥) <ب>", '/\(p-[٠-٩]+\)/u');

    expect($html)->toBe('<p>* *</p><p>نص تجريبي [١] (٥) &lt;ب&gt;</p>')
        ->and(app(TafsirFileReader::class)->html('نص (p-١٨)', null))->toBe('<p>نص (p-١٨)</p>');
});

it('reads a passage longer than 8 KB whole', function (): void {
    $long = str_repeat('نص طويل ', 3000).'آخره';
    $book = tafsirBook([[1, 1, $long]]);

    expect(app(TafsirFileReader::class)->passages($book['path'], $book['sha256'])[0]['text'])->toBe($long);
});

it('refuses a file that does not match its hash, is out of order or names an ayah that does not exist', function (array $records, bool $wrongHash): void {
    $book = tafsirBook($records);

    app(TafsirFileReader::class)->passages($book['path'], $wrongHash ? str_repeat('0', 64) : $book['sha256']);
})->with([
    'hash' => [[[1, 1, 'أ']], true],
    'order' => [[[1, 2, 'أ'], [1, 1, 'ب']], false],
    'ayah' => [[[1, 8, 'أ']], false],
    'empty text' => [[[1, 1, ' ']], false],
])->throws(TafsirImportException::class);

it('imports a book, does nothing the second time, and raises the version when it changes', function (): void {
    Event::fake();
    config()->set('tafsirs.books', ['qul-498' => tafsirBook([[1, 1, 'أول'], [1, 2, 'أول'], [1, 3, 'ثان']])]);

    $this->artisan('tafsirs:import')->expectsOutput('qul-498: 2 passages')->assertSuccessful();
    $this->artisan('tafsirs:import')->expectsOutput('qul-498: unchanged')->assertSuccessful();

    $resource = Resource::query()->where('source_key', 'qul-498')->sole();
    expect($resource->version)->toBe(1)
        ->and($resource->group)->toBe(ResourceGroup::Tafsirs)
        ->and($resource->language_code)->toBe('ar');

    config()->set('tafsirs.books', ['qul-498' => tafsirBook([[1, 3, 'ثالث']])]);
    $this->artisan('tafsirs:import')->assertSuccessful();

    expect($resource->refresh()->version)->toBe(2)
        ->and($resource->changes_floor_version)->toBe(2)
        ->and(TafsirEntry::query()->where('resource_id', $resource->id)->pluck('html')->all())->toBe(['<p>ثالث</p>']);
});

it('keeps the served book when its file is refused, and still imports the others', function (): void {
    Event::fake();
    $good = tafsirBook([[1, 1, 'نص']]);
    config()->set('tafsirs.books', ['qul-498' => $good]);
    $this->artisan('tafsirs:import')->assertSuccessful();

    config()->set('tafsirs.books', ['qul-498' => [...$good, 'sha256' => str_repeat('0', 64)], 'qul-491' => $good]);
    $this->artisan('tafsirs:import')->expectsOutput('qul-491: 1 passages')->assertFailed();

    $resource = Resource::query()->where('source_key', 'qul-498')->sole();
    expect($resource->version)->toBe(1)->and($resource->is_active)->toBeTrue()
        ->and(TafsirEntry::query()->where('resource_id', $resource->id)->count())->toBe(1);
});

it('imports the two committed books and serves them with their Arabic credit', function (): void {
    Storage::fake('local');
    $this->artisan('tafsirs:import', ['--defer-pack' => true])
        ->expectsOutput('qul-498: 6181 passages')
        ->expectsOutput('qul-491: 2638 passages')
        ->assertSuccessful();
    $this->artisan('content:ensure-packs')->assertSuccessful();

    $biqai = Resource::query()->where('source_key', 'qul-498')->sole();
    $juzayy = Resource::query()->where('source_key', 'qul-491')->sole();
    $covering = fn (Resource $resource, int $verse) => TafsirEntry::query()->where('resource_id', $resource->id)
        ->where('first_verse_id', '<=', $verse)->where('last_verse_id', '>=', $verse);

    // Every ayah has a passage in al-Biqa'i, and no page mark is left. Ibn Juzayy has 797 ayahs with none, and 64:18.
    $covered = fn (Resource $resource): int => (int) TafsirEntry::query()->where('resource_id', $resource->id)->selectRaw('SUM(last_verse_id - first_verse_id + 1) AS total')->value('total');
    expect($covered($biqai))->toBe(6236)
        ->and(TafsirEntry::query()->where('resource_id', $biqai->id)->where('html', 'like', '%(p-%')->exists())->toBeFalse()
        ->and($covered($juzayy))->toBe(5438)
        ->and($covering($juzayy, 12)->exists())->toBeFalse()
        ->and(ContentPack::query()->count())->toBe(2);

    $resources = collect($this->getJson('/api/v1/content/manifest')->assertOk()->json('resources'))->keyBy('key');
    expect($resources['qul-498'])->toMatchArray(['group' => 'tafsirs', 'name_ar' => 'نظم الدرر للبقاعي', 'author_ar' => 'برهان الدين البقاعي', 'language_code' => 'ar', 'direction' => 'rtl'])
        ->and($resources['qul-491'])->toMatchArray(['group' => 'tafsirs', 'name_ar' => 'التسهيل لابن جزي', 'author_ar' => 'ابن جزي الكلبي']);
});
