<?php

declare(strict_types=1);

use Illuminate\Support\Facades\Http;
use Tests\Support\FiqhFixture;

/*
 * ADR 0127: follow-up questions («هل تريد أن تعرف أيضًا…») after the answer. Placeholder text only.
 */

const FIQH_OFFERS_RUN_URL = FiqhFixture::BASE_URL.'/ask/'.FiqhFixture::RUN_ID;

beforeEach(function (): void {
    config(['fiqh.enabled' => true, 'fiqh.url' => FiqhFixture::BASE_URL, 'fiqh.key' => FiqhFixture::KEY]);
});

it('passes the follow-up questions through', function (): void {
    $body = FiqhFixture::done();
    $body['answer']['offers'] = ['سؤال تجريبي أ؟', 'سؤال تجريبي ب؟'];
    Http::fake([FIQH_OFFERS_RUN_URL => Http::response($body)]);

    $this->getJson('/api/v1/fiqh/questions/'.FiqhFixture::RUN_ID)
        ->assertOk()
        ->assertJsonPath('answer.offers', ['سؤال تجريبي أ؟', 'سؤال تجريبي ب؟']);
});

it('reads an answer from a service without offers as none', function (): void {
    $body = FiqhFixture::done();
    unset($body['answer']['offers']);
    Http::fake([FIQH_OFFERS_RUN_URL => Http::response($body)]);

    $this->getJson('/api/v1/fiqh/questions/'.FiqhFixture::RUN_ID)
        ->assertOk()
        ->assertJsonPath('answer.offers', []);
});

it('answers 503 for more than three offers', function (): void {
    $body = FiqhFixture::done();
    $body['answer']['offers'] = ['أ؟', 'ب؟', 'ج؟', 'د؟'];
    Http::fake([FIQH_OFFERS_RUN_URL => Http::response($body)]);

    $this->getJson('/api/v1/fiqh/questions/'.FiqhFixture::RUN_ID)
        ->assertStatus(503)
        ->assertJsonPath('code', 'fiqh_agent_unavailable');
});
