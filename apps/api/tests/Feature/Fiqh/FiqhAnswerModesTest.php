<?php

declare(strict_types=1);

use App\Domains\Fiqh\Services\FiqhQuestionService;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Tests\Support\FiqhFixture;

/*
 * ADR 0114: «سريع»/«مفصّل», the source sheet, and the list the sheet shows. Placeholder names only.
 */

const FIQH_MODES_START_URL = FiqhFixture::BASE_URL.'/ask';

const FIQH_MODES_RUN_URL = FiqhFixture::BASE_URL.'/ask/'.FiqhFixture::RUN_ID;

const FIQH_MODES_SOURCES_URL = FiqhFixture::BASE_URL.'/sources';

/**
 * @return array<string, mixed>
 */
function fiqhSourceList(): array
{
    return ['branches' => [
        ['branch' => 'hanafi', 'books' => ['كتاب تجريبي أ', 'كتاب تجريبي ب']],
        ['branch' => 'maliki', 'books' => ['كتاب تجريبي ج']],
        ['branch' => 'shafii', 'books' => []],
        ['branch' => 'hanbali', 'books' => ['كتاب تجريبي د']],
        ['branch' => 'fatwas', 'authors' => ['مفتٍ تجريبي']],
    ]];
}

/**
 * @param  array<string, mixed>  $extra
 * @return array<string, mixed>
 */
function fiqhModesAsk(array $extra): array
{
    return [...FiqhFixture::askBody('سؤال تجريبي للاختبار'), ...$extra];
}

/**
 * @return array<string, mixed>
 */
function fiqhModesSentBody(): array
{
    foreach (Http::recorded() as [$request]) {
        /** @var Request $request */
        if ($request->url() === FIQH_MODES_START_URL && $request->method() === 'POST') {
            return $request->data();
        }
    }

    return [];
}

beforeEach(function (): void {
    Cache::forget(FiqhQuestionService::SOURCES_CACHE_KEY);
    config([
        'fiqh.enabled' => true,
        'fiqh.url' => FiqhFixture::BASE_URL,
        'fiqh.key' => FiqhFixture::KEY,
        'fiqh.attestation.allow_stub' => true,
        'fiqh.attestation.pepper' => 'test-pepper-not-real',
    ]);
});

it('forwards the fast mode to the service', function (): void {
    Http::fake([FIQH_MODES_START_URL => Http::response(['id' => FiqhFixture::RUN_ID], 202)]);

    $this->postJson('/api/v1/fiqh/questions', fiqhModesAsk(['mode' => 'fast']))->assertStatus(202);

    expect(fiqhModesSentBody()['mode'] ?? null)->toBe('fast');
});

it('sends no mode for a detailed question or one without a mode', function (array $extra): void {
    Http::fake([FIQH_MODES_START_URL => Http::response(['id' => FiqhFixture::RUN_ID], 202)]);

    $this->postJson('/api/v1/fiqh/questions', fiqhModesAsk($extra))->assertStatus(202);

    expect(fiqhModesSentBody())->not->toHaveKeys(['mode', 'sources']);
})->with([
    'detailed' => [['mode' => 'detailed']],
    'absent' => [[]],
]);

it('forwards what the asker unticked, names exactly as sent, repeats removed', function (): void {
    Http::fake([FIQH_MODES_START_URL => Http::response(['id' => FiqhFixture::RUN_ID], 202)]);
    $book = ' كتاب تجريبي أ ';

    $this->postJson('/api/v1/fiqh/questions', fiqhModesAsk(['sources' => [
        'branches' => ['hanbali', 'hanafi', 'fatwas'],
        'excluded_books' => [$book, $book],
        'excluded_authors' => ['مفتٍ تجريبي'],
    ]]))->assertStatus(202);

    expect(fiqhModesSentBody()['sources'])->toBe([
        'excluded_books' => [$book],
        'excluded_authors' => ['مفتٍ تجريبي'],
        'branches' => ['hanbali', 'hanafi', 'fatwas'],
    ]);
});

it('sends no sources when the sheet left everything ticked', function (): void {
    Http::fake([FIQH_MODES_START_URL => Http::response(['id' => FiqhFixture::RUN_ID], 202)]);

    $this->postJson('/api/v1/fiqh/questions', fiqhModesAsk(['sources' => [
        'branches' => ['hanafi', 'maliki', 'shafii', 'hanbali', 'fatwas'],
        'excluded_books' => [],
    ]]))->assertStatus(202);

    expect(fiqhModesSentBody())->not->toHaveKey('sources');
});

it('answers 422 for a bad mode or source selection and calls no service', function (array $extra): void {
    Http::fake();

    $this->postJson('/api/v1/fiqh/questions', fiqhModesAsk($extra))->assertStatus(422);

    Http::assertNothingSent();
})->with([
    'unknown mode' => [['mode' => 'quick']],
    'sources not an object' => [['sources' => 'all']],
    'unknown sources key' => [['sources' => ['books' => ['كتاب']]]],
    'unknown branch' => [['sources' => ['branches' => ['zahiri']]]],
    'repeated branch' => [['sources' => ['branches' => ['hanafi', 'hanafi']]]],
    'no branch' => [['sources' => ['branches' => []]]],
    'blank book' => [['sources' => ['excluded_books' => ['   ']]]],
    'book not text' => [['sources' => ['excluded_books' => [7]]]],
    'null book' => [['sources' => ['excluded_books' => [null]]]],
    'empty author' => [['sources' => ['excluded_authors' => ['']]]],
    'null branch' => [['sources' => ['branches' => [null]]]],
    'too many authors' => [['sources' => ['excluded_authors' => array_map(
        static fn (int $i): string => 'مفتٍ '.$i,
        range(1, 501),
    )]]],
]);

it('shows a fast answer as fast', function (): void {
    $body = FiqhFixture::done();
    $body['answer']['mode'] = 'fast';
    Http::fake([FIQH_MODES_RUN_URL => Http::response($body)]);

    $this->getJson('/api/v1/fiqh/questions/'.FiqhFixture::RUN_ID)
        ->assertOk()
        ->assertJsonPath('answer.mode', 'fast')
        ->assertJsonPath('answer.filtered', false);
});

it('reads an older answer with no mode as detailed over every source', function (): void {
    $body = FiqhFixture::done();
    unset($body['answer']['mode'], $body['answer']['filtered']);
    Http::fake([FIQH_MODES_RUN_URL => Http::response($body)]);

    $this->getJson('/api/v1/fiqh/questions/'.FiqhFixture::RUN_ID)
        ->assertOk()
        ->assertJsonPath('answer.mode', 'detailed')
        ->assertJsonPath('answer.filtered', false);
});

it('shows a filtered answer that lists only the ticked branches', function (): void {
    $body = FiqhFixture::done();
    $body['answer']['filtered'] = true;
    $body['answer']['sections'] = [$body['answer']['sections'][0], $body['answer']['sections'][4]];
    Http::fake([FIQH_MODES_RUN_URL => Http::response($body)]);

    $this->getJson('/api/v1/fiqh/questions/'.FiqhFixture::RUN_ID)
        ->assertOk()
        ->assertJsonPath('answer.filtered', true)
        ->assertJsonCount(2, 'answer.sections')
        ->assertJsonPath('answer.sections.1.branch', 'fatwas');
});

it('answers 503 for a bad mode in the answer', function (): void {
    $body = FiqhFixture::done();
    $body['answer']['mode'] = 'quick';
    Http::fake([FIQH_MODES_RUN_URL => Http::response($body)]);

    $this->getJson('/api/v1/fiqh/questions/'.FiqhFixture::RUN_ID)
        ->assertStatus(503)
        ->assertJsonPath('code', 'fiqh_agent_unavailable');
});

it('lists the books and muftis of the source sheet', function (): void {
    Http::fake([FIQH_MODES_SOURCES_URL => Http::response(fiqhSourceList())]);

    $this->getJson('/api/v1/fiqh/sources')
        ->assertOk()
        ->assertExactJson(['branches' => [
            ['branch' => 'hanafi', 'books' => ['كتاب تجريبي أ', 'كتاب تجريبي ب'], 'authors' => []],
            ['branch' => 'maliki', 'books' => ['كتاب تجريبي ج'], 'authors' => []],
            ['branch' => 'shafii', 'books' => [], 'authors' => []],
            ['branch' => 'hanbali', 'books' => ['كتاب تجريبي د'], 'authors' => []],
            ['branch' => 'fatwas', 'books' => [], 'authors' => ['مفتٍ تجريبي']],
        ]]);

    Http::assertSent(fn (Request $request): bool => $request->url() === FIQH_MODES_SOURCES_URL
        && $request->header('X-Fiqh-Key') === [FiqhFixture::KEY]);
});

it('asks the service for the list once while it is cached', function (): void {
    Http::fake([FIQH_MODES_SOURCES_URL => Http::response(fiqhSourceList())]);

    $this->getJson('/api/v1/fiqh/sources')->assertOk();
    $this->getJson('/api/v1/fiqh/sources')->assertOk();

    Http::assertSentCount(1);
});

it('answers 503 for a list the contract does not allow, and does not keep it', function (array $body): void {
    Http::fake([FIQH_MODES_SOURCES_URL => Http::sequence()
        ->push($body)
        ->push(fiqhSourceList())]);

    $this->getJson('/api/v1/fiqh/sources')
        ->assertStatus(503)
        ->assertJsonPath('code', 'fiqh_agent_unavailable');
    $this->getJson('/api/v1/fiqh/sources')->assertOk();
})->with([
    'four branches' => [['branches' => array_slice(fiqhSourceList()['branches'], 0, 4)]],
    'out of order' => [['branches' => array_reverse(fiqhSourceList()['branches'])]],
    'a book not text' => [['branches' => [['branch' => 'hanafi', 'books' => [1]], ...array_slice(fiqhSourceList()['branches'], 1)]]],
]);

it('answers 503 when the service cannot read its list', function (int $status): void {
    Http::fake([FIQH_MODES_SOURCES_URL => Http::response(['error' => 'unavailable'], $status)]);

    $this->getJson('/api/v1/fiqh/sources')
        ->assertStatus(503)
        ->assertJsonPath('code', 'fiqh_agent_unavailable');
})->with([503, 404]);

it('answers 404 fiqh_agent_disabled for the list while the assistant is off', function (): void {
    config(['fiqh.enabled' => false]);
    Http::fake();

    $this->getJson('/api/v1/fiqh/sources')
        ->assertNotFound()
        ->assertJsonPath('code', 'fiqh_agent_disabled');

    Http::assertNothingSent();
});
