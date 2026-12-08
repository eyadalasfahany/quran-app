<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Services;

use App\Domains\Fiqh\Data\AskFiqhQuestionData;
use App\Domains\Fiqh\Data\FiqhRunData;
use App\Integrations\FiqhAgent\FiqhAgentGateway;
use App\Integrations\FiqhAgent\FiqhAgentUnavailableException;
use App\Integrations\FiqhAgent\FiqhRunNotFoundException;
use Illuminate\Support\Facades\Validator;

/**
 * Starts a fiqh run on the local service and reads its state back (ADR 0106). Nothing is stored here: runs live in
 * the service for one hour. The question text is never logged.
 */
final class FiqhQuestionService
{
    public function __construct(
        private readonly FiqhAgentGateway $gateway,
        private readonly FiqhRunParser $parser,
        private readonly FiqhDeviceAttestationVerifier $attestation,
    ) {}

    /**
     * @return string the new run's id
     */
    public function ask(AskFiqhQuestionData $data): string
    {
        $deviceId = $this->attestation->verify($data->attestation);
        $id = $this->gateway->start($data->question, $deviceId, $data->history, $data->allSections);

        if (Validator::make(['id' => $id], ['id' => ['required', 'string', 'uuid']])->fails()) {
            throw new FiqhAgentUnavailableException;
        }

        return $id;
    }

    public function status(string $id): FiqhRunData
    {
        if (Validator::make(['id' => $id], ['id' => ['required', 'string', 'uuid']])->fails()) {
            throw new FiqhRunNotFoundException;
        }

        return $this->parser->parse($this->gateway->fetch($id), $id);
    }
}
