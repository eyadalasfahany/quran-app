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
     * @throws FiqhAgentBusyException
     * @throws FiqhAgentUnavailableException
     */
    public function start(string $question): string;

    /**
     * @return array<string, mixed>
     *
     * @throws FiqhAgentBusyException
     * @throws FiqhRunNotFoundException
     * @throws FiqhAgentUnavailableException
     */
    public function fetch(string $id): array;
}
