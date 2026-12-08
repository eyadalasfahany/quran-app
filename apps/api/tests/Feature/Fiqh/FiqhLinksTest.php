<?php

declare(strict_types=1);

use Illuminate\Support\Facades\Http;
use Tests\Support\FiqhFixture;

const FIQH_LINKS_RUN_URL = FiqhFixture::BASE_URL.'/ask/'.FiqhFixture::RUN_ID;

/**
 * @return string the API path of the fixture run
 */
function fiqhLinksRunPath(): string
{
    return '/api/v1/fiqh/questions/'.FiqhFixture::RUN_ID;
}

/**
 * Fakes the service with the given links on the first quote; the quote text is the placeholder (21 code points).
 *
 * @param  mixed  $links  the links the service sends, or the marker for a missing key
 */
function fiqhLinksFake(mixed $links): void
{
    $body = FiqhFixture::done();
    $body['answer']['sections'][0]['quotes'][0]['links'] = $links;
    Http::fake([FIQH_LINKS_RUN_URL => Http::response($body)]);
}

beforeEach(function (): void {
    config(['fiqh.enabled' => true, 'fiqh.url' => FiqhFixture::BASE_URL, 'fiqh.key' => FiqhFixture::KEY]);
});

it('passes a valid ayah link through with the hadith fields null', function (): void {
    fiqhLinksFake([['kind' => 'ayah', 'start' => 0, 'end' => 4, 'verse_key' => '2:255']]);

    $response = $this->getJson(fiqhLinksRunPath())->assertOk();

    expect($response->json('answer.sections.0.quotes.0.links'))->toBe([
        ['kind' => 'ayah', 'start' => 0, 'end' => 4, 'verse_key' => '2:255', 'collection' => null, 'hadith_number' => null],
    ]);
});

it('passes a valid hadith link through with the verse key null', function (): void {
    fiqhLinksFake([['kind' => 'hadith', 'start' => 5, 'end' => 12, 'collection' => 'bukhari', 'hadith_number' => '1431']]);

    $response = $this->getJson(fiqhLinksRunPath())->assertOk();

    expect($response->json('answer.sections.0.quotes.0.links'))->toBe([
        ['kind' => 'hadith', 'start' => 5, 'end' => 12, 'verse_key' => null, 'collection' => 'bukhari', 'hadith_number' => '1431'],
    ]);
});

it('keeps links that touch but do not overlap, in start order, and drops only the broken one', function (): void {
    fiqhLinksFake([
        ['kind' => 'hadith', 'start' => 10, 'end' => 15, 'collection' => 'muslim', 'hadith_number' => '7'],
        ['kind' => 'ayah', 'start' => 0, 'end' => 10, 'verse_key' => '1:1'],
        ['kind' => 'ayah', 'start' => 15, 'end' => 9, 'verse_key' => '1:2'],
    ]);

    $response = $this->getJson(fiqhLinksRunPath())
        ->assertOk()
        ->assertJsonPath('answer.sections.0.quotes.0.quote', FiqhFixture::PLACEHOLDER_QUOTE);

    expect($response->json('answer.sections.0.quotes.0.links'))->toBe([
        ['kind' => 'ayah', 'start' => 0, 'end' => 10, 'verse_key' => '1:1', 'collection' => null, 'hadith_number' => null],
        ['kind' => 'hadith', 'start' => 10, 'end' => 15, 'verse_key' => null, 'collection' => 'muslim', 'hadith_number' => '7'],
    ]);
});

it('drops the later of two overlapping links and keeps the links that do not overlap', function (): void {
    fiqhLinksFake([
        ['kind' => 'ayah', 'start' => 5, 'end' => 15, 'verse_key' => '2:2'],
        ['kind' => 'ayah', 'start' => 0, 'end' => 10, 'verse_key' => '2:1'],
        ['kind' => 'hadith', 'start' => 12, 'end' => 18, 'collection' => 'bukhari', 'hadith_number' => '3'],
    ]);

    $response = $this->getJson(fiqhLinksRunPath())->assertOk();

    expect($response->json('answer.sections.0.quotes.0.links'))->toBe([
        ['kind' => 'ayah', 'start' => 0, 'end' => 10, 'verse_key' => '2:1', 'collection' => null, 'hadith_number' => null],
        ['kind' => 'hadith', 'start' => 12, 'end' => 18, 'verse_key' => null, 'collection' => 'bukhari', 'hadith_number' => '3'],
    ])
        ->and($response->json('answer.sections.0.quotes.0.quote'))->toBe(FiqhFixture::PLACEHOLDER_QUOTE);
});

it('accepts the bounds of a verse key and the hadith number shapes the collections use', function (string $verseKey): void {
    fiqhLinksFake([['kind' => 'ayah', 'start' => 0, 'end' => 4, 'verse_key' => $verseKey]]);

    $this->getJson(fiqhLinksRunPath())
        ->assertOk()
        ->assertJsonPath('answer.sections.0.quotes.0.links.0.verse_key', $verseKey);
})->with(['first verse' => ['1:1'], 'last surah last verse' => ['114:6'], 'longest surah end' => ['2:286']]);

it('accepts the hadith number shapes the collections use', function (string $number): void {
    fiqhLinksFake([['kind' => 'hadith', 'start' => 0, 'end' => 4, 'collection' => 'ahmad', 'hadith_number' => $number]]);

    $this->getJson(fiqhLinksRunPath())
        ->assertOk()
        ->assertJsonPath('answer.sections.0.quotes.0.links.0.hadith_number', $number);
})->with(['plain' => ['1431'], 'with a second number' => ['1431 (2)'], 'dotted' => ['12.3'], 'slashed' => ['4/5'], 'dotted with a second' => ['1.2 (3)']]);

it('drops a link that breaks a rule and keeps the quote with no links', function (mixed $link): void {
    fiqhLinksFake([$link]);

    $this->getJson(fiqhLinksRunPath())
        ->assertOk()
        ->assertJsonPath('answer.sections.0.quotes.0.links', [])
        ->assertJsonPath('answer.sections.0.quotes.0.quote', FiqhFixture::PLACEHOLDER_QUOTE);
})->with([
    'unknown kind' => [['kind' => 'quran', 'start' => 0, 'end' => 4, 'verse_key' => '2:255']],
    'kind missing' => [['start' => 0, 'end' => 4, 'verse_key' => '2:255']],
    'link not an object' => ['ayah'],
    'start as a string' => [['kind' => 'ayah', 'start' => '0', 'end' => 4, 'verse_key' => '2:255']],
    'start as a float' => [['kind' => 'ayah', 'start' => 1.5, 'end' => 4, 'verse_key' => '2:255']],
    'end as a float' => [['kind' => 'ayah', 'start' => 0, 'end' => 4.5, 'verse_key' => '2:255']],
    'empty span' => [['kind' => 'ayah', 'start' => 3, 'end' => 3, 'verse_key' => '2:255']],
    'end before start' => [['kind' => 'ayah', 'start' => 5, 'end' => 2, 'verse_key' => '2:255']],
    'negative start' => [['kind' => 'ayah', 'start' => -1, 'end' => 4, 'verse_key' => '2:255']],
    'end past the quote' => [['kind' => 'ayah', 'start' => 0, 'end' => 22, 'verse_key' => '2:255']],
    'surah zero' => [['kind' => 'ayah', 'start' => 0, 'end' => 4, 'verse_key' => '0:1']],
    'surah above 114' => [['kind' => 'ayah', 'start' => 0, 'end' => 4, 'verse_key' => '115:1']],
    'ayah zero' => [['kind' => 'ayah', 'start' => 0, 'end' => 4, 'verse_key' => '2:0']],
    'ayah above 286' => [['kind' => 'ayah', 'start' => 0, 'end' => 4, 'verse_key' => '2:287']],
    'ayah with a leading zero' => [['kind' => 'ayah', 'start' => 0, 'end' => 4, 'verse_key' => '2:01']],
    'verse key without a colon' => [['kind' => 'ayah', 'start' => 0, 'end' => 4, 'verse_key' => '2255']],
    'verse key with a trailing newline' => [['kind' => 'ayah', 'start' => 0, 'end' => 4, 'verse_key' => "2:255\n"]],
    'ayah without a verse key' => [['kind' => 'ayah', 'start' => 0, 'end' => 4]],
    'ayah with a hadith collection' => [['kind' => 'ayah', 'start' => 0, 'end' => 4, 'verse_key' => '2:255', 'collection' => 'bukhari']],
    'ayah with a hadith number' => [['kind' => 'ayah', 'start' => 0, 'end' => 4, 'verse_key' => '2:255', 'hadith_number' => '1']],
    'hadith with a verse key' => [['kind' => 'hadith', 'start' => 0, 'end' => 4, 'verse_key' => '2:255', 'collection' => 'bukhari', 'hadith_number' => '1']],
    'hadith from an unknown collection' => [['kind' => 'hadith', 'start' => 0, 'end' => 4, 'collection' => 'unknown', 'hadith_number' => '1']],
    'hadith without a collection' => [['kind' => 'hadith', 'start' => 0, 'end' => 4, 'hadith_number' => '1']],
    'hadith without a number' => [['kind' => 'hadith', 'start' => 0, 'end' => 4, 'collection' => 'bukhari']],
    'hadith number empty' => [['kind' => 'hadith', 'start' => 0, 'end' => 4, 'collection' => 'bukhari', 'hadith_number' => '']],
    'hadith number over 32 characters' => [['kind' => 'hadith', 'start' => 0, 'end' => 4, 'collection' => 'bukhari', 'hadith_number' => str_repeat('1', 33)]],
    'hadith number not digits' => [['kind' => 'hadith', 'start' => 0, 'end' => 4, 'collection' => 'bukhari', 'hadith_number' => 'abc']],
    'hadith number with a trailing dot' => [['kind' => 'hadith', 'start' => 0, 'end' => 4, 'collection' => 'bukhari', 'hadith_number' => '1.']],
    'hadith number as an integer' => [['kind' => 'hadith', 'start' => 0, 'end' => 4, 'collection' => 'bukhari', 'hadith_number' => 1431]],
]);

it('keeps the quote with no links when every link in it is broken', function (): void {
    fiqhLinksFake([
        ['kind' => 'quran', 'start' => 0, 'end' => 4],
        ['kind' => 'hadith', 'start' => 30, 'end' => 40, 'collection' => 'bukhari', 'hadith_number' => '1'],
    ]);

    $this->getJson(fiqhLinksRunPath())
        ->assertOk()
        ->assertJsonPath('answer.sections.0.quotes.0.links', [])
        ->assertJsonPath('answer.sections.0.quotes.0.quote', FiqhFixture::PLACEHOLDER_QUOTE);
});

it('reads a missing links key from an older service as no links', function (): void {
    $body = FiqhFixture::done();
    unset($body['answer']['sections'][0]['quotes'][0]['links']);
    Http::fake([FIQH_LINKS_RUN_URL => Http::response($body)]);

    $this->getJson(fiqhLinksRunPath())
        ->assertOk()
        ->assertJsonPath('answer.sections.0.quotes.0.links', [])
        ->assertJsonPath('answer.sections.0.quotes.0.quote', FiqhFixture::PLACEHOLDER_QUOTE);
});

it('reads a links value that is not a list, or is null, as no links and never fails the answer', function (mixed $links): void {
    fiqhLinksFake($links);

    $this->getJson(fiqhLinksRunPath())
        ->assertOk()
        ->assertJsonPath('answer.sections.0.quotes.0.links', [])
        ->assertJsonPath('answer.sections.0.quotes.0.quote', FiqhFixture::PLACEHOLDER_QUOTE);
})->with([
    'null' => [null],
    'a string' => ['2:255'],
    'an object' => [['kind' => 'ayah', 'start' => 0, 'end' => 4, 'verse_key' => '2:255']],
]);
