<?php

declare(strict_types=1);

namespace App\Integrations\FiqhAgent;

/**
 * The calls Laravel makes to the local fiqh service (ADR 0106). The gateway returns the decoded body untouched;
 * the domain validates it. Question text is never logged or put in an exception.
 */
interface FiqhAgentGateway
{
    /**
     * @param  list<string>  $history  the earlier questions, oldest first; empty for a first question
     * @param  bool  $allSections  true when the user asked to search every madhhab (ADR 0114); a madhhab named in the question then does not narrow the search
     * @param  bool  $fast  true for «سريع» (ADR 0114): the nearest quotes with evidence, not every madhhab's view
     * @param  array{branches?: list<string>, excluded_books: list<string>, excluded_authors: list<string>}|null  $sources  what the asker unticked; null for every source
     * @param  string|null  $pushToken  the app's Expo push token, so the service can push when the run ends (ADR 0132); never logged
     * @param  string|null  $locale  «ar» or «en» for that push; sent only with a token
     *
     * @throws FiqhAgentBusyException
     * @throws FiqhAgentUnavailableException
     * @throws FiqhDailySpendCapReachedException
     * @throws FiqhDeviceLimitReachedException
     */
    public function start(
        string $question,
        string $deviceId,
        array $history = [],
        bool $allSections = false,
        bool $fast = false,
        ?array $sources = null,
        ?string $pushToken = null,
        ?string $locale = null,
    ): string;

    /**
     * The books of each madhhab and the muftis of the fatwas, as the service's index has them (ADR 0114).
     *
     * @return array<string, mixed>
     *
     * @throws FiqhAgentBusyException
     * @throws FiqhAgentUnavailableException
     */
    public function sources(): array;

    /**
     * @return array<string, mixed>
     *
     * @throws FiqhAgentBusyException
     * @throws FiqhRunNotFoundException
     * @throws FiqhAgentUnavailableException
     */
    public function fetch(string $id): array;
}
