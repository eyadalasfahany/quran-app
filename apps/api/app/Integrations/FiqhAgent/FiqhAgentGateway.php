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
     *
     * @throws FiqhAgentBusyException
     * @throws FiqhAgentUnavailableException
     * @throws FiqhDailySpendCapReachedException
     * @throws FiqhDeviceLimitReachedException
     */
    public function start(string $question, string $deviceId, array $history = [], bool $allSections = false): string;

    /**
     * @return array<string, mixed>
     *
     * @throws FiqhAgentBusyException
     * @throws FiqhRunNotFoundException
     * @throws FiqhAgentUnavailableException
     */
    public function fetch(string $id): array;
}
