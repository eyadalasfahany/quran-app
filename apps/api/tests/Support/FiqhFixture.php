<?php

declare(strict_types=1);

namespace Tests\Support;

/**
 * Service bodies for the fiqh preview (ADR 0106). Every quote is a marked placeholder («نص تجريبي — ليس حكمًا»),
 * never religious text. The service base URL is a test host.
 */
final class FiqhFixture
{
    public const string BASE_URL = 'http://fiqh.test';

    public const string KEY = 'FIXTURE-KEY-NOT-REAL';

    public const string RUN_ID = '0b6f3f7e-2a1c-4d8e-9f5a-7c1d2e3f4a5b';

    public const string PLACEHOLDER_QUOTE = 'نص تجريبي — ليس حكمًا';

    public const string STUB_INSTALL = 'fixture-install-id';

    /**
     * @return array{platform: string, assertion: string}
     */
    public static function stubAttestation(): array
    {
        return [
            'platform' => 'ios',
            'assertion' => 'stub:v1:'.self::STUB_INSTALL,
        ];
    }

    /**
     * @return array{question: string, attestation: array{platform: string, assertion: string}}
     */
    public static function askBody(string $question): array
    {
        return [
            'question' => $question,
            'attestation' => self::stubAttestation(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public static function queued(string $id = self::RUN_ID): array
    {
        return ['id' => $id, 'status' => 'queued', 'progress' => [], 'answer' => null, 'error_code' => null, 'out_of_scope' => null];
    }

    /**
     * @return array<string, mixed>
     */
    public static function running(string $id = self::RUN_ID): array
    {
        return [
            'id' => $id,
            'status' => 'running',
            'progress' => [
                ['stage' => 'retrieve', 'branch' => null, 'at_ms' => 12],
                ['stage' => 'rank', 'branch' => 'hanafi', 'at_ms' => 480],
            ],
            'answer' => null,
            'error_code' => null,
            'out_of_scope' => null,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public static function failed(string $id = self::RUN_ID): array
    {
        return [
            'id' => $id,
            'status' => 'failed',
            'progress' => [['stage' => 'retrieve', 'branch' => null, 'at_ms' => 9]],
            'answer' => null,
            'error_code' => 'timeout',
            'out_of_scope' => null,
        ];
    }

    /**
     * An out-of-scope run: done, no answer, and an optional reply (placeholder text only).
     *
     * @param  array<string, mixed>|null  $outOfScope
     * @return array<string, mixed>
     */
    public static function outOfScope(?array $outOfScope = ['reply' => 'رد تجريبي'], string $id = self::RUN_ID): array
    {
        return [
            'id' => $id,
            'status' => 'done',
            'progress' => [['stage' => 'condense', 'branch' => null, 'at_ms' => 4]],
            'answer' => null,
            'error_code' => null,
            'out_of_scope' => $outOfScope,
        ];
    }

    /**
     * A partial run (two-part answer): the same five sections as done, the summary still pending and absent.
     *
     * @return array<string, mixed>
     */
    public static function partial(string $id = self::RUN_ID): array
    {
        $body = self::done($id);
        $body['status'] = 'partial';
        $body['answer']['summary_pending'] = true;
        $body['answer']['focus_pending'] = true;

        return $body;
    }

    /**
     * A done run: one answered section with one placeholder quote, one nearest-only section, and three empty ones.
     *
     * @return array<string, mixed>
     */
    public static function done(string $id = self::RUN_ID): array
    {
        $empty = static fn (string $branch): array => [
            'branch' => $branch,
            'status' => 'none',
            'quotes' => [],
            'nearest' => [],
            'nearest_passages' => [],
            'error' => null,
            'counts' => ['dropped' => 0, 'rejected' => 0],
        ];

        return [
            'id' => $id,
            'status' => 'done',
            'progress' => [['stage' => 'grade', 'branch' => 'hanafi', 'at_ms' => 2100]],
            'answer' => [
                'question' => 'سؤال تجريبي',
                'summary' => null,
                'summary_dropped' => false,
                'summary_pending' => false,
                'focus_pending' => false,
                'narrowed_to' => null,
                'mode' => 'detailed',
                'filtered' => false,
                'offers' => [],
                'pending_sections' => [],
                'sections' => [
                    [
                        'branch' => 'hanafi',
                        'status' => 'answered',
                        'quotes' => [[
                            'number' => 1,
                            'quote' => self::PLACEHOLDER_QUOTE,
                            'passage_id' => 'fixture-passage-1',
                            'citation' => 'كتاب تجريبي 1/12',
                            'book' => 'كتاب تجريبي',
                            'author' => 'مؤلف تجريبي',
                            'volume' => 1,
                            'page_start' => 12,
                            'page_end' => 12,
                            'url' => '',
                            'focus' => ['start' => 0, 'end' => 9],
                            'links' => [],
                        ]],
                        'nearest' => [],
                        'nearest_passages' => [],
                        'error' => null,
                        'counts' => ['dropped' => 1, 'rejected' => 0],
                    ],
                    [
                        'branch' => 'maliki',
                        'status' => 'nearest',
                        'quotes' => [],
                        'nearest' => ['كتاب تجريبي 2/30'],
                        'nearest_passages' => [[
                            'passage_id' => 'm-1',
                            'citation' => 'كتاب تجريبي 2/30',
                            'book' => 'كتاب تجريبي',
                            'author' => 'مؤلف تجريبي',
                            'volume' => 2,
                            'page_start' => 30,
                            'page_end' => 30,
                            'url' => '',
                            'text' => 'نص تجريبي — ليس حكمًا',
                        ]],
                        'error' => null,
                        'counts' => ['dropped' => 0, 'rejected' => 2],
                    ],
                    $empty('shafii'),
                    $empty('hanbali'),
                    $empty('fatwas'),
                ],
                'elapsed_seconds' => 41.5,
                'api_requests' => 7,
            ],
            'error_code' => null,
            'out_of_scope' => null,
        ];
    }
}
