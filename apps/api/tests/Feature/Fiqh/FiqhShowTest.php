<?php

declare(strict_types=1);

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Tests\Support\FiqhFixture;

const FIQH_RUN_URL = FiqhFixture::BASE_URL.'/ask/'.FiqhFixture::RUN_ID;

/**
 * @return string the API path of the run
 */
function fiqhRunPath(string $id = FiqhFixture::RUN_ID): string
{
    return '/api/v1/dev/fiqh/questions/'.$id;
}

beforeEach(function (): void {
    config(['fiqh.enabled' => true, 'fiqh.url' => FiqhFixture::BASE_URL, 'fiqh.key' => FiqhFixture::KEY]);
});

it('shows a queued run exactly as the contract shapes it', function (): void {
    Http::fake([FIQH_RUN_URL => Http::response(FiqhFixture::queued())]);

    $this->getJson(fiqhRunPath())
        ->assertOk()
        ->assertExactJson(FiqhFixture::queued())
        ->assertHeader('Cache-Control', 'no-store, private');

    Http::assertSent(fn ($request): bool => $request->url() === FIQH_RUN_URL
        && $request->method() === 'GET'
        && $request->header('X-Fiqh-Key') === [FiqhFixture::KEY]);
});

it('shows a running run with its progress so far and no answer', function (): void {
    Http::fake([FIQH_RUN_URL => Http::response(FiqhFixture::running())]);

    $this->getJson(fiqhRunPath())
        ->assertOk()
        ->assertExactJson(FiqhFixture::running());
});

it('shows a failed run with its error code and no answer', function (): void {
    Http::fake([FIQH_RUN_URL => Http::response(FiqhFixture::failed())]);

    $this->getJson(fiqhRunPath())
        ->assertOk()
        ->assertExactJson(FiqhFixture::failed());
});

it('shows a done run with its answer exactly as the contract shapes it', function (): void {
    Http::fake([FIQH_RUN_URL => Http::response(FiqhFixture::done())]);

    $this->getJson(fiqhRunPath())
        ->assertOk()
        ->assertExactJson(FiqhFixture::done());
});

it('passes a quote through byte for byte, with its spacing and marks', function (): void {
    $quote = "نص تجريبي\u{00A0} — ليس حكمًا  ";
    $body = FiqhFixture::done();
    $body['answer']['sections'][0]['quotes'][0]['quote'] = $quote;
    Http::fake([FIQH_RUN_URL => Http::response($body)]);

    $response = $this->getJson(fiqhRunPath())->assertOk();

    expect($response->json('answer.sections.0.quotes.0.quote'))->toBe($quote);
});

it('drops fields the contract does not name', function (): void {
    $body = FiqhFixture::running();
    $body['debug'] = ['graph' => 'internal'];
    $body['progress'][0]['internal_note'] = 'x';
    Http::fake([FIQH_RUN_URL => Http::response($body)]);

    $this->getJson(fiqhRunPath())
        ->assertOk()
        ->assertExactJson(FiqhFixture::running());
});

it('answers 404 fiqh_run_not_found for a run the service does not know', function (): void {
    Http::fake([FIQH_RUN_URL => Http::response(['detail' => 'not found'], 404)]);

    $this->getJson(fiqhRunPath())
        ->assertNotFound()
        ->assertHeader('Cache-Control', 'no-store, private')
        ->assertJsonPath('code', 'fiqh_run_not_found');
});

it('answers 404 fiqh_run_not_found for an id that is not a uuid, without calling the service', function (): void {
    Http::fake();

    $this->getJson(fiqhRunPath('not-an-id'))
        ->assertNotFound()
        ->assertJsonPath('code', 'fiqh_run_not_found');

    Http::assertNothingSent();
});

it('answers 503 fiqh_agent_unavailable when the body does not match the contract', function (callable $mutate): void {
    $body = FiqhFixture::done();
    $mutate($body);
    Http::fake([FIQH_RUN_URL => Http::response($body)]);

    $this->getJson(fiqhRunPath())
        ->assertStatus(503)
        ->assertJsonPath('code', 'fiqh_agent_unavailable');
})->with([
    'unknown status' => [function (array &$body): void {
        $body['status'] = 'paused';
    }],
    'done without an answer' => [function (array &$body): void {
        $body['answer'] = null;
    }],
    'failed without an error code' => [function (array &$body): void {
        $body['status'] = 'failed';
        $body['answer'] = null;
        $body['error_code'] = null;
    }],
    'quote without a number' => [function (array &$body): void {
        unset($body['answer']['sections'][0]['quotes'][0]['number']);
    }],
    'section count is not five' => [function (array &$body): void {
        array_pop($body['answer']['sections']);
    }],
    'unknown stage' => [function (array &$body): void {
        $body['progress'][0]['stage'] = 'think';
    }],
]);

it('answers 503 fiqh_agent_unavailable when the service answers for another run', function (): void {
    Http::fake([FIQH_RUN_URL => Http::response(FiqhFixture::running('7d8c1a2b-3e4f-4a5b-8c6d-9e0f1a2b3c4d'))]);

    $this->getJson(fiqhRunPath())
        ->assertStatus(503)
        ->assertJsonPath('code', 'fiqh_agent_unavailable');
});

it('answers 503 fiqh_agent_unavailable when the service cannot be reached', function (): void {
    Http::fake(fn () => throw new ConnectionException('timed out'));

    $this->getJson(fiqhRunPath())
        ->assertStatus(503)
        ->assertJsonPath('code', 'fiqh_agent_unavailable');
});
