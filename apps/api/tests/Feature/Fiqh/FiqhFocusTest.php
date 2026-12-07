<?php

declare(strict_types=1);

use Illuminate\Support\Facades\Http;
use Tests\Support\FiqhFixture;

const FIQH_FOCUS_RUN_URL = FiqhFixture::BASE_URL.'/ask/'.FiqhFixture::RUN_ID;

/**
 * @return string the API path of the fixture run
 */
function fiqhFocusRunPath(): string
{
    return '/api/v1/fiqh/questions/'.FiqhFixture::RUN_ID;
}

beforeEach(function (): void {
    config(['fiqh.enabled' => true, 'fiqh.url' => FiqhFixture::BASE_URL, 'fiqh.key' => FiqhFixture::KEY]);
});

it('passes a quote focus through as start and end', function (): void {
    $body = FiqhFixture::done();
    Http::fake([FIQH_FOCUS_RUN_URL => Http::response($body)]);

    $this->getJson(fiqhFocusRunPath())
        ->assertOk()
        ->assertJsonPath('answer.sections.0.quotes.0.focus', ['start' => 0, 'end' => 9])
        ->assertJsonPath('answer.focus_pending', false);
});

it('shows a null focus as null and a pending focus on a partial answer', function (): void {
    $body = FiqhFixture::partial();
    $body['answer']['sections'][0]['quotes'][0]['focus'] = null;
    Http::fake([FIQH_FOCUS_RUN_URL => Http::response($body)]);

    $this->getJson(fiqhFocusRunPath())
        ->assertOk()
        ->assertJsonPath('answer.sections.0.quotes.0.focus', null)
        ->assertJsonPath('answer.focus_pending', true);
});

it('treats a missing focus and a missing focus_pending as null and false from an older service', function (): void {
    $body = FiqhFixture::done();
    unset($body['answer']['sections'][0]['quotes'][0]['focus'], $body['answer']['focus_pending']);
    Http::fake([FIQH_FOCUS_RUN_URL => Http::response($body)]);

    $this->getJson(fiqhFocusRunPath())
        ->assertOk()
        ->assertJsonPath('answer.sections.0.quotes.0.focus', null)
        ->assertJsonPath('answer.focus_pending', false);
});

it('accepts a focus that ends exactly at the end of the quote', function (): void {
    $length = mb_strlen(FiqhFixture::PLACEHOLDER_QUOTE, 'UTF-8');
    $body = FiqhFixture::done();
    $body['answer']['sections'][0]['quotes'][0]['focus'] = ['start' => 0, 'end' => $length];
    Http::fake([FIQH_FOCUS_RUN_URL => Http::response($body)]);

    $this->getJson(fiqhFocusRunPath())
        ->assertOk()
        ->assertJsonPath('answer.sections.0.quotes.0.focus', ['start' => 0, 'end' => $length]);
});

it('reads an invalid focus as no highlight and never fails the answer', function (mixed $focus): void {
    $body = FiqhFixture::done();
    $body['answer']['sections'][0]['quotes'][0]['focus'] = $focus;
    Http::fake([FIQH_FOCUS_RUN_URL => Http::response($body)]);

    $this->getJson(fiqhFocusRunPath())
        ->assertOk()
        ->assertJsonPath('answer.sections.0.quotes.0.focus', null)
        ->assertJsonPath('answer.sections.0.quotes.0.quote', FiqhFixture::PLACEHOLDER_QUOTE);
})->with([
    'end before start' => [['start' => 5, 'end' => 2]],
    'empty span' => [['start' => 3, 'end' => 3]],
    'negative start' => [['start' => -1, 'end' => 4]],
    'end beyond the quote' => [['start' => 0, 'end' => 22]],
    'start as a string' => [['start' => '0', 'end' => 4]],
    'start missing' => [['end' => 4]],
    'focus as a string' => ['0-4'],
    'focus as a list' => [[0, 4]],
]);

it('reads a focus with a float offset as no highlight', function (): void {
    $body = FiqhFixture::done();
    $body['answer']['sections'][0]['quotes'][0]['focus'] = ['start' => 0, 'end' => 9];
    $json = str_replace('"end":9', '"end":9.0', json_encode($body, JSON_THROW_ON_ERROR));
    Http::fake([FIQH_FOCUS_RUN_URL => Http::response($json, 200, ['Content-Type' => 'application/json'])]);

    $this->getJson(fiqhFocusRunPath())
        ->assertOk()
        ->assertJsonPath('answer.sections.0.quotes.0.focus', null);
});

it('answers 503 when focus_pending is not a boolean', function (): void {
    $body = FiqhFixture::done();
    $body['answer']['focus_pending'] = 'yes';
    Http::fake([FIQH_FOCUS_RUN_URL => Http::response($body)]);

    $this->getJson(fiqhFocusRunPath())
        ->assertStatus(503)
        ->assertJsonPath('code', 'fiqh_agent_unavailable');
});
