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
    return '/api/v1/fiqh/questions/'.$id;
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

it('shows a partial run with its checked quotes, the summary pending and no summary', function (): void {
    Http::fake([FIQH_RUN_URL => Http::response(FiqhFixture::partial())]);

    $this->getJson(fiqhRunPath())
        ->assertOk()
        ->assertExactJson(FiqhFixture::partial())
        ->assertJsonPath('status', 'partial')
        ->assertJsonPath('answer.summary', null)
        ->assertJsonPath('answer.summary_pending', true)
        ->assertJsonPath('answer.summary_dropped', false);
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

it('drops a summary draft and other fields the service adds to a partial answer', function (): void {
    $body = FiqhFixture::partial();
    $body['debug'] = ['graph' => 'internal'];
    $body['answer']['summary_draft'] = 'نص تجريبي — ليس حكمًا';
    $body['answer']['sections'][0]['internal_note'] = 'x';
    Http::fake([FIQH_RUN_URL => Http::response($body)]);

    $this->getJson(fiqhRunPath())
        ->assertOk()
        ->assertExactJson(FiqhFixture::partial());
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
    'done with summary_pending true' => [function (array &$body): void {
        $body['answer']['summary_pending'] = true;
    }],
    'done without summary_pending' => [function (array &$body): void {
        unset($body['answer']['summary_pending']);
    }],
    'partial with a summary' => [function (array &$body): void {
        $body = FiqhFixture::partial();
        $body['answer']['summary'] = ['sentences' => [['text' => 'نص تجريبي — ليس حكمًا', 'cites' => [1]]]];
    }],
    'partial with summary_pending false' => [function (array &$body): void {
        $body = FiqhFixture::partial();
        $body['answer']['summary_pending'] = false;
    }],
    'partial without summary_pending' => [function (array &$body): void {
        $body = FiqhFixture::partial();
        unset($body['answer']['summary_pending']);
    }],
    'partial with summary dropped' => [function (array &$body): void {
        $body = FiqhFixture::partial();
        $body['answer']['summary_dropped'] = true;
    }],
    'partial without an answer' => [function (array &$body): void {
        $body = FiqhFixture::partial();
        $body['answer'] = null;
    }],
    'failed with an answer' => [function (array &$body): void {
        $body['status'] = 'failed';
        $body['error_code'] = 'run_failed';
    }],
    'running with an answer' => [function (array &$body): void {
        $body['status'] = 'running';
        $body['error_code'] = null;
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

it('shows a run with the condense stage first in its progress', function (): void {
    $body = FiqhFixture::running();
    array_unshift($body['progress'], ['stage' => 'condense', 'branch' => null, 'at_ms' => 3]);
    Http::fake([FIQH_RUN_URL => Http::response($body)]);

    $this->getJson(fiqhRunPath())
        ->assertOk()
        ->assertExactJson($body)
        ->assertJsonPath('progress.0.stage', 'condense');
});

it('shows an out-of-scope run with its reply and no answer', function (): void {
    Http::fake([FIQH_RUN_URL => Http::response(FiqhFixture::outOfScope(['reply' => 'سؤال تجريبي']))]);

    $this->getJson(fiqhRunPath())
        ->assertOk()
        ->assertJsonPath('status', 'done')
        ->assertJsonPath('answer', null)
        ->assertJsonPath('out_of_scope.reply', 'سؤال تجريبي');
});

it('shows an out-of-scope run with a null reply', function (): void {
    Http::fake([FIQH_RUN_URL => Http::response(FiqhFixture::outOfScope(['reply' => null]))]);

    $this->getJson(fiqhRunPath())
        ->assertOk()
        ->assertJsonPath('answer', null)
        ->assertJsonPath('out_of_scope.reply', null);
});

it('shows a normal run with out_of_scope null', function (): void {
    Http::fake([FIQH_RUN_URL => Http::response(FiqhFixture::done())]);

    $this->getJson(fiqhRunPath())
        ->assertOk()
        ->assertJsonPath('out_of_scope', null)
        ->assertJsonStructure(['answer' => ['sections']]);
});

it('answers 503 fiqh_agent_unavailable for a done run with no answer and no out_of_scope', function (): void {
    $body = FiqhFixture::outOfScope(null);
    Http::fake([FIQH_RUN_URL => Http::response($body)]);

    $this->getJson(fiqhRunPath())
        ->assertStatus(503)
        ->assertJsonPath('code', 'fiqh_agent_unavailable');
});

it('answers 503 fiqh_agent_unavailable when out_of_scope is not on a done run with no answer', function (callable $mutate): void {
    $body = FiqhFixture::outOfScope();
    $mutate($body);
    Http::fake([FIQH_RUN_URL => Http::response($body)]);

    $this->getJson(fiqhRunPath())
        ->assertStatus(503)
        ->assertJsonPath('code', 'fiqh_agent_unavailable');
})->with([
    'out_of_scope on a queued run' => [function (array &$body): void {
        $body['status'] = 'queued';
    }],
    'out_of_scope with an answer' => [function (array &$body): void {
        $body['answer'] = FiqhFixture::done()['answer'];
    }],
    'reply longer than 300 characters' => [function (array &$body): void {
        $body['out_of_scope'] = ['reply' => str_repeat('ب', 301)];
    }],
    'reply not text' => [function (array &$body): void {
        $body['out_of_scope'] = ['reply' => 42];
    }],
]);

it('passes a nearest section\'s passages through exactly, and an older service without them gives an empty list', function (): void {
    Http::fake([FIQH_RUN_URL => Http::response(FiqhFixture::done())]);

    $response = $this->getJson(fiqhRunPath())->assertOk();
    $maliki = collect($response->json('answer.sections'))->firstWhere('branch', 'maliki');
    expect($maliki['nearest_passages'][0]['text'])->toBe('نص تجريبي — ليس حكمًا')
        ->and($maliki['nearest_passages'][0]['passage_id'])->toBe('m-1');
    $hanbali = collect($response->json('answer.sections'))->firstWhere('branch', 'hanbali');
    expect($hanbali['nearest_passages'])->toBe([]);
});
