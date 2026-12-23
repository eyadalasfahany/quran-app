<?php

declare(strict_types=1);

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Tests\Support\FiqhFixture;

const FIQH_START_URL = FiqhFixture::BASE_URL.'/ask';

const FIQH_PLACEHOLDER_QUESTION = 'نص تجريبي — ليس حكمًا';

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
    config([
        'fiqh.enabled' => true,
        'fiqh.url' => FiqhFixture::BASE_URL,
        'fiqh.key' => FiqhFixture::KEY,
        'fiqh.attestation.allow_stub' => true,
        'fiqh.attestation.pepper' => 'test-pepper-not-real',
    ]);
});

it('starts a run and answers 202 with its id and queued status', function (): void {
    fakeFiqhStart();

    $this->postJson('/api/v1/fiqh/questions', FiqhFixture::askBody('سؤال تجريبي للاختبار'))
        ->assertStatus(202)
        ->assertExactJson(['id' => FiqhFixture::RUN_ID, 'status' => 'queued'])
        ->assertHeader('Cache-Control', 'no-store, private');
});

it('sends the key header, opaque device header, and the question as the user wrote it', function (): void {
    fakeFiqhStart();
    $question = '  سؤال تجريبي للاختبار  ';

    $this->postJson('/api/v1/fiqh/questions', FiqhFixture::askBody($question))->assertStatus(202);

    Http::assertSent(function ($request): bool {
        if ($request->url() !== FIQH_START_URL || $request->method() !== 'POST') {
            return false;
        }

        $device = $request->header('X-Fiqh-Device')[0] ?? '';

        return $request->header('X-Fiqh-Key') === [FiqhFixture::KEY]
            && preg_match('/^[0-9a-f]{64}$/', $device) === 1
            && ! array_key_exists('attestation', $request->data())
            && $request['question'] === '  سؤال تجريبي للاختبار  ';
    });
});

it('derives the same opaque device id for repeated stub attestations', function (): void {
    fakeFiqhStart();
    $body = FiqhFixture::askBody(FIQH_PLACEHOLDER_QUESTION);

    $this->postJson('/api/v1/fiqh/questions', $body)->assertStatus(202);
    $this->postJson('/api/v1/fiqh/questions', $body)->assertStatus(202);

    $devices = [];

    foreach (Http::recorded() as [$request]) {
        if ($request->url() === FIQH_START_URL && $request->method() === 'POST') {
            $devices[] = $request->header('X-Fiqh-Device')[0] ?? '';
        }
    }

    expect($devices)->toHaveCount(2)->and($devices[0])->toBe($devices[1]);
});

it('accepts a question of exactly 3 and 500 characters', function (string $question): void {
    fakeFiqhStart();
    $this->postJson('/api/v1/fiqh/questions', FiqhFixture::askBody($question))->assertStatus(202);
})->with([
    'shortest' => [str_repeat('ب', 3)],
    'longest' => [str_repeat('ب', 500)],
]);

it('answers 422 for a missing, short, long or non-text question', function (mixed $question): void {
    Http::fake();
    $payload = FiqhFixture::askBody('placeholder');
    $payload['question'] = $question;

    $this->postJson('/api/v1/fiqh/questions', $payload)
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

it('answers 422 fiqh_device_attestation_required when attestation is missing', function (): void {
    Http::fake();

    $this->postJson('/api/v1/fiqh/questions', ['question' => FIQH_PLACEHOLDER_QUESTION])
        ->assertUnprocessable()
        ->assertJsonPath('code', 'fiqh_device_attestation_required')
        ->assertHeader('Content-Type', 'application/problem+json');

    Http::assertNothingSent();
});

it('answers 403 fiqh_device_untrusted when stub attestation is disabled', function (): void {
    Http::fake();
    config(['fiqh.attestation.allow_stub' => false]);

    $this->postJson('/api/v1/fiqh/questions', FiqhFixture::askBody(FIQH_PLACEHOLDER_QUESTION))
        ->assertForbidden()
        ->assertJsonPath('code', 'fiqh_device_untrusted')
        ->assertHeader('Content-Type', 'application/problem+json');

    Http::assertNothingSent();
});

it('answers 429 fiqh_agent_busy with Retry-After when the service queue is full', function (): void {
    fakeFiqhStart(['detail' => 'busy'], 429);

    $this->postJson('/api/v1/fiqh/questions', FiqhFixture::askBody('سؤال تجريبي'))
        ->assertStatus(429)
        ->assertHeader('Retry-After', '60')
        ->assertHeader('Content-Type', 'application/problem+json')
        ->assertJsonPath('code', 'fiqh_agent_busy');
});

it('answers 429 fiqh_device_limit_reached when the service reports device_limit', function (): void {
    fakeFiqhStart(['error' => 'device_limit'], 429);

    $this->postJson('/api/v1/fiqh/questions', FiqhFixture::askBody(FIQH_PLACEHOLDER_QUESTION))
        ->assertStatus(429)
        ->assertJsonPath('code', 'fiqh_device_limit_reached')
        ->assertHeader('Content-Type', 'application/problem+json');
});

it('answers 429 fiqh_daily_spend_cap_reached when the service reports spend_cap', function (): void {
    fakeFiqhStart(['error' => 'spend_cap'], 429);

    $this->postJson('/api/v1/fiqh/questions', FiqhFixture::askBody(FIQH_PLACEHOLDER_QUESTION))
        ->assertStatus(429)
        ->assertJsonPath('code', 'fiqh_daily_spend_cap_reached')
        ->assertHeader('Content-Type', 'application/problem+json');
});

it('answers 429 fiqh_agent_busy with Retry-After after six questions from one address in a minute', function (): void {
    fakeFiqhStart();
    foreach (range(1, 6) as $attempt) {
        $this->postJson('/api/v1/fiqh/questions', FiqhFixture::askBody('سؤال تجريبي'))->assertStatus(202);
    }

    $this->postJson('/api/v1/fiqh/questions', FiqhFixture::askBody('سؤال تجريبي'))
        ->assertStatus(429)
        ->assertHeader('Retry-After')
        ->assertJsonPath('code', 'fiqh_agent_busy')
        ->assertHeader('Content-Type', 'application/problem+json');
});

it('answers 503 fiqh_agent_unavailable when the service cannot be reached', function (): void {
    Http::fake(fn () => throw new ConnectionException('connection refused'));

    $this->postJson('/api/v1/fiqh/questions', FiqhFixture::askBody('سؤال تجريبي'))
        ->assertStatus(503)
        ->assertJsonPath('code', 'fiqh_agent_unavailable');
});

it('answers 503 fiqh_agent_unavailable when the key is rejected or the service fails', function (int $status): void {
    fakeFiqhStart(['detail' => 'no'], $status);

    $this->postJson('/api/v1/fiqh/questions', FiqhFixture::askBody('سؤال تجريبي'))
        ->assertStatus(503)
        ->assertJsonPath('code', 'fiqh_agent_unavailable');
})->with([
    'wrong key' => [401],
    'server error' => [500],
]);

it('answers 503 fiqh_agent_unavailable when a 202 has no run id', function (): void {
    fakeFiqhStart(['id' => 42]);

    $this->postJson('/api/v1/fiqh/questions', FiqhFixture::askBody('سؤال تجريبي'))
        ->assertStatus(503)
        ->assertJsonPath('code', 'fiqh_agent_unavailable');
});

it('sends no history key when the request has no history', function (): void {
    fakeFiqhStart();

    $this->postJson('/api/v1/fiqh/questions', FiqhFixture::askBody('سؤال تجريبي'))->assertStatus(202);

    Http::assertSent(fn ($request): bool => $request->url() === FIQH_START_URL
        && ! array_key_exists('history', $request->data()));
});

it('sends an earlier question as history when the request has one', function (): void {
    fakeFiqhStart();
    $body = FiqhFixture::askBody('سؤال تجريبي للاختبار') + ['history' => [['question' => 'سؤال سابق']]];

    $this->postJson('/api/v1/fiqh/questions', $body)->assertStatus(202);

    Http::assertSent(fn ($request): bool => $request->url() === FIQH_START_URL
        && $request->data()['history'] === [['question' => 'سؤال سابق']]);
});

it('sends no history key for an empty history list', function (): void {
    fakeFiqhStart();
    $body = FiqhFixture::askBody('سؤال تجريبي للاختبار') + ['history' => []];

    $this->postJson('/api/v1/fiqh/questions', $body)->assertStatus(202);

    Http::assertSent(fn ($request): bool => $request->url() === FIQH_START_URL
        && ! array_key_exists('history', $request->data()));
});

it('answers 422 for a history that is not a list of at most three questions', function (mixed $history): void {
    Http::fake();
    $body = FiqhFixture::askBody('سؤال تجريبي') + ['history' => $history];

    $response = $this->postJson('/api/v1/fiqh/questions', $body)
        ->assertUnprocessable()
        ->assertJsonPath('code', 'validation_failed');

    expect(array_keys($response->json('errors')))->each->toStartWith('history');

    Http::assertNothingSent();
})->with([
    'four items' => [array_fill(0, 4, ['question' => 'سؤال'])],
    'a string' => ['سؤال'],
    'an item without a question' => [[['text' => 'سؤال']]],
    'an item that is not an object' => [['سؤال']],
    'a 501-character question' => [[['question' => str_repeat('ب', 501)]]],
    'a blank question' => [[['question' => '   ']]],
]);

it('sends all_sections when the user asked to search every madhhab', function (): void {
    fakeFiqhStart();

    $this->postJson('/api/v1/fiqh/questions', FiqhFixture::askBody('سؤال تجريبي للاختبار') + ['all_sections' => true])
        ->assertStatus(202);

    Http::assertSent(fn ($request): bool => $request->url() === FIQH_START_URL
        && $request->data()['all_sections'] === true);
});

it('sends no all_sections key when the flag is absent or false', function (?bool $flag): void {
    fakeFiqhStart();
    $body = FiqhFixture::askBody('سؤال تجريبي للاختبار');

    if ($flag !== null) {
        $body['all_sections'] = $flag;
    }

    $this->postJson('/api/v1/fiqh/questions', $body)->assertStatus(202);

    Http::assertSent(fn ($request): bool => $request->url() === FIQH_START_URL
        && ! array_key_exists('all_sections', $request->data()));
})->with([
    'absent' => [null],
    'false' => [false],
]);

it('answers 422 for an all_sections that is not a boolean', function (mixed $flag): void {
    Http::fake();
    $body = FiqhFixture::askBody('سؤال تجريبي للاختبار') + ['all_sections' => $flag];

    $this->postJson('/api/v1/fiqh/questions', $body)
        ->assertUnprocessable()
        ->assertJsonPath('code', 'validation_failed')
        ->assertJsonStructure(['errors' => ['all_sections']]);

    Http::assertNothingSent();
})->with([
    'a word' => ['yes'],
    'a list' => [[1]],
]);
