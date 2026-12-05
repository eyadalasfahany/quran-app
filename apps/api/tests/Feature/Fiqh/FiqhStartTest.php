<?php

declare(strict_types=1);

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Tests\Support\FiqhFixture;

const FIQH_START_URL = FiqhFixture::BASE_URL.'/ask';

/**
 * Http::fake appends stubs and the first match wins, so each test fakes the service it needs, once.
 *
 * @param  array<string, mixed>|null  $body
 */
function fakeFiqhStart(?array $body = null, int $status = 202): void
{
    Http::fake([FIQH_START_URL => Http::response($body ?? ['id' => FiqhFixture::RUN_ID], $status)]);
}

beforeEach(function (): void {
    config(['fiqh.enabled' => true, 'fiqh.url' => FiqhFixture::BASE_URL, 'fiqh.key' => FiqhFixture::KEY]);
});

it('starts a run and answers 202 with its id and queued status', function (): void {
    fakeFiqhStart();

    $this->postJson('/api/v1/dev/fiqh/questions', ['question' => 'سؤال تجريبي للاختبار'])
        ->assertStatus(202)
        ->assertExactJson(['id' => FiqhFixture::RUN_ID, 'status' => 'queued'])
        ->assertHeader('Cache-Control', 'no-store, private');
});

it('sends the key header and the question as the user wrote it', function (): void {
    fakeFiqhStart();
    $question = '  سؤال تجريبي للاختبار  ';

    $this->postJson('/api/v1/dev/fiqh/questions', ['question' => $question])->assertStatus(202);

    Http::assertSent(fn ($request): bool => $request->url() === FIQH_START_URL
        && $request->method() === 'POST'
        && $request->header('X-Fiqh-Key') === [FiqhFixture::KEY]
        && $request['question'] === $question);
});

it('accepts a question of exactly 3 and 500 characters', function (string $question): void {
    fakeFiqhStart();
    $this->postJson('/api/v1/dev/fiqh/questions', ['question' => $question])->assertStatus(202);
})->with([
    'shortest' => [str_repeat('ب', 3)],
    'longest' => [str_repeat('ب', 500)],
]);

it('answers 422 for a missing, short, long or non-text question', function (mixed $question): void {
    Http::fake();
    $this->postJson('/api/v1/dev/fiqh/questions', ['question' => $question])
        ->assertUnprocessable()
        ->assertJsonPath('code', 'validation_failed')
        ->assertJsonStructure(['errors' => ['question']]);

    Http::assertNothingSent();
})->with([
    'missing' => [null],
    'too short after trim' => ['  ab  '],
    'too long' => [str_repeat('ب', 501)],
    'not text' => [['سؤال']],
]);

it('answers 429 fiqh_agent_busy with Retry-After when the service queue is full', function (): void {
    fakeFiqhStart(['detail' => 'busy'], 429);

    $this->postJson('/api/v1/dev/fiqh/questions', ['question' => 'سؤال تجريبي'])
        ->assertStatus(429)
        ->assertHeader('Retry-After', '60')
        ->assertHeader('Content-Type', 'application/problem+json')
        ->assertJsonPath('code', 'fiqh_agent_busy');
});

it('answers 429 fiqh_agent_busy with Retry-After after six questions from one address in a minute', function (): void {
    fakeFiqhStart();
    foreach (range(1, 6) as $attempt) {
        $this->postJson('/api/v1/dev/fiqh/questions', ['question' => 'سؤال تجريبي'])->assertStatus(202);
    }

    $this->postJson('/api/v1/dev/fiqh/questions', ['question' => 'سؤال تجريبي'])
        ->assertStatus(429)
        ->assertHeader('Retry-After')
        ->assertJsonPath('code', 'fiqh_agent_busy')
        ->assertHeader('Content-Type', 'application/problem+json');
});

it('answers 503 fiqh_agent_unavailable when the service cannot be reached', function (): void {
    Http::fake(fn () => throw new ConnectionException('connection refused'));

    $this->postJson('/api/v1/dev/fiqh/questions', ['question' => 'سؤال تجريبي'])
        ->assertStatus(503)
        ->assertJsonPath('code', 'fiqh_agent_unavailable');
});

it('answers 503 fiqh_agent_unavailable when the key is rejected or the service fails', function (int $status): void {
    fakeFiqhStart(['detail' => 'no'], $status);

    $this->postJson('/api/v1/dev/fiqh/questions', ['question' => 'سؤال تجريبي'])
        ->assertStatus(503)
        ->assertJsonPath('code', 'fiqh_agent_unavailable');
})->with([
    'wrong key' => [401],
    'server error' => [500],
]);

it('answers 503 fiqh_agent_unavailable when a 202 has no run id', function (): void {
    fakeFiqhStart(['id' => 42]);

    $this->postJson('/api/v1/dev/fiqh/questions', ['question' => 'سؤال تجريبي'])
        ->assertStatus(503)
        ->assertJsonPath('code', 'fiqh_agent_unavailable');
});
