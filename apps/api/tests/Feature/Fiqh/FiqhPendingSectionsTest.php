<?php

declare(strict_types=1);

use Illuminate\Support\Facades\Http;
use Tests\Support\FiqhFixture;

/*
 * ADR 0131: the first finished sections are shown while the later ones are still being searched.
 */

const FIQH_PENDING_RUN_URL = FiqhFixture::BASE_URL.'/ask/'.FiqhFixture::RUN_ID;

beforeEach(function (): void {
    config(['fiqh.enabled' => true, 'fiqh.url' => FiqhFixture::BASE_URL, 'fiqh.key' => FiqhFixture::KEY]);
});

it('passes the pending sections through, in order', function (): void {
    $body = FiqhFixture::partial();
    $body['answer']['sections'] = array_slice($body['answer']['sections'], 0, 2);
    $body['answer']['pending_sections'] = ['shafii', 'hanbali', 'fatwas'];
    Http::fake([FIQH_PENDING_RUN_URL => Http::response($body)]);

    $this->getJson('/api/v1/fiqh/questions/'.FiqhFixture::RUN_ID)
        ->assertOk()
        ->assertJsonCount(2, 'answer.sections')
        ->assertJsonPath('answer.pending_sections', ['shafii', 'hanbali', 'fatwas']);
});

it('reads an answer from a service without pending sections as none pending', function (): void {
    $body = FiqhFixture::done();
    unset($body['answer']['pending_sections']);
    Http::fake([FIQH_PENDING_RUN_URL => Http::response($body)]);

    $this->getJson('/api/v1/fiqh/questions/'.FiqhFixture::RUN_ID)
        ->assertOk()
        ->assertJsonPath('answer.pending_sections', []);
});

it('answers 503 for a pending section that is not a branch', function (): void {
    $body = FiqhFixture::done();
    $body['answer']['pending_sections'] = ['other'];
    Http::fake([FIQH_PENDING_RUN_URL => Http::response($body)]);

    $this->getJson('/api/v1/fiqh/questions/'.FiqhFixture::RUN_ID)
        ->assertStatus(503)
        ->assertJsonPath('code', 'fiqh_agent_unavailable');
});

it('answers 503 for a section that is both shown and pending', function (): void {
    $body = FiqhFixture::partial();
    $body['answer']['sections'] = array_slice($body['answer']['sections'], 0, 2);
    $body['answer']['pending_sections'] = [$body['answer']['sections'][0]['branch'], 'hanbali', 'fatwas'];
    Http::fake([FIQH_PENDING_RUN_URL => Http::response($body)]);

    $this->getJson('/api/v1/fiqh/questions/'.FiqhFixture::RUN_ID)->assertStatus(503);
});
