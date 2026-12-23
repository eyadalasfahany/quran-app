<?php

declare(strict_types=1);

use Illuminate\Support\Facades\Http;
use Tests\Support\FiqhFixture;

const FIQH_NARROWED_RUN_URL = FiqhFixture::BASE_URL.'/ask/'.FiqhFixture::RUN_ID;

/**
 * A done run whose answer lists only the hanbali branch, the one the user named (ADR 0114).
 *
 * @return array<string, mixed>
 */
function fiqhNarrowedDone(): array
{
    $body = FiqhFixture::done();
    $body['answer']['sections'] = [$body['answer']['sections'][3]];
    $body['answer']['narrowed_to'] = ['hanbali'];

    return $body;
}

beforeEach(function (): void {
    config(['fiqh.enabled' => true, 'fiqh.url' => FiqhFixture::BASE_URL, 'fiqh.key' => FiqhFixture::KEY]);
});

it('shows a run whose progress has the intent stage', function (): void {
    $body = FiqhFixture::running();
    $body['progress'][0]['stage'] = 'intent';
    Http::fake([FIQH_NARROWED_RUN_URL => Http::response($body)]);

    $this->getJson('/api/v1/fiqh/questions/'.FiqhFixture::RUN_ID)
        ->assertOk()
        ->assertJsonPath('progress.0.stage', 'intent');
});

it('shows a narrowed answer with its named branch and one section', function (): void {
    Http::fake([FIQH_NARROWED_RUN_URL => Http::response(fiqhNarrowedDone())]);

    $this->getJson('/api/v1/fiqh/questions/'.FiqhFixture::RUN_ID)
        ->assertOk()
        ->assertJsonPath('answer.narrowed_to', ['hanbali'])
        ->assertJsonCount(1, 'answer.sections')
        ->assertJsonPath('answer.sections.0.branch', 'hanbali');
});

it('shows a five-section answer with narrowed_to null', function (): void {
    Http::fake([FIQH_NARROWED_RUN_URL => Http::response(FiqhFixture::done())]);

    $this->getJson('/api/v1/fiqh/questions/'.FiqhFixture::RUN_ID)
        ->assertOk()
        ->assertJsonPath('answer.narrowed_to', null)
        ->assertJsonCount(5, 'answer.sections');
});

it('answers 503 fiqh_agent_unavailable when an answer has no narrowed_to and not five sections', function (callable $mutate): void {
    $body = FiqhFixture::done();
    $mutate($body);
    Http::fake([FIQH_NARROWED_RUN_URL => Http::response($body)]);

    $this->getJson('/api/v1/fiqh/questions/'.FiqhFixture::RUN_ID)
        ->assertStatus(503)
        ->assertJsonPath('code', 'fiqh_agent_unavailable');
})->with([
    'three sections' => [function (array &$body): void {
        $body['answer']['sections'] = array_slice($body['answer']['sections'], 0, 3);
    }],
    'five sections with a repeated branch' => [function (array &$body): void {
        $body['answer']['sections'][1]['branch'] = 'hanafi';
    }],
    'narrowed_to null with three sections' => [function (array &$body): void {
        $body['answer']['narrowed_to'] = null;
        $body['answer']['sections'] = array_slice($body['answer']['sections'], 0, 3);
    }],
]);

it('answers 503 fiqh_agent_unavailable when a narrowed answer repeats a branch', function (callable $mutate): void {
    $body = fiqhNarrowedDone();
    $mutate($body);
    Http::fake([FIQH_NARROWED_RUN_URL => Http::response($body)]);

    $this->getJson('/api/v1/fiqh/questions/'.FiqhFixture::RUN_ID)
        ->assertStatus(503)
        ->assertJsonPath('code', 'fiqh_agent_unavailable');
})->with([
    'two sections of one branch' => [function (array &$body): void {
        $body['answer']['sections'][] = $body['answer']['sections'][0];
    }],
    'narrowed_to repeats a branch' => [function (array &$body): void {
        $body['answer']['narrowed_to'] = ['hanbali', 'hanbali'];
    }],
    'narrowed_to is empty' => [function (array &$body): void {
        $body['answer']['narrowed_to'] = [];
    }],
]);
