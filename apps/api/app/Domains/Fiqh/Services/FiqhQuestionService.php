<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Services;

use App\Domains\Fiqh\Data\AskFiqhQuestionData;
use App\Domains\Fiqh\Data\FiqhRunData;
use App\Domains\Fiqh\Data\FiqhSourceListData;
use App\Domains\Fiqh\Enums\FiqhAnswerMode;
use App\Integrations\FiqhAgent\FiqhAgentGateway;
use App\Integrations\FiqhAgent\FiqhAgentUnavailableException;
use App\Integrations\FiqhAgent\FiqhRunNotFoundException;
use Illuminate\Support\Facades\Cache;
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
        private readonly FiqhSourceListParser $sourceList,
    ) {}

    /** The list changes only when the service's index does; one service call per ten minutes per server. */
    public const int SOURCES_CACHE_SECONDS = 600;

    public const string SOURCES_CACHE_KEY = 'fiqh:sources';

    /**
     * The books and muftis the asker can untick (ADR 0114). A checked body is cached; a bad one is never stored.
     */
    public function sources(): FiqhSourceListData
    {
        /** @var array<string, mixed> $body */
        $body = Cache::remember(
            self::SOURCES_CACHE_KEY,
            self::SOURCES_CACHE_SECONDS,
            function (): array {
                $fetched = $this->gateway->sources();
                $this->sourceList->parse($fetched);

                return $fetched;
            },
        );

        return $this->sourceList->parse($body);
    }

    /**
     * @return string the new run's id
     */
    public function ask(AskFiqhQuestionData $data): string
    {
        $deviceId = $this->attestation->verify($data->attestation, $data->question);
        $id = $this->gateway->start(
            $data->question,
            $deviceId,
            $data->history,
            $data->allSections,
            fast: $data->mode === FiqhAnswerMode::Fast,
            sources: $data->sources?->toServiceBody(),
            pushToken: $data->pushToken,
            locale: $data->locale,
        );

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
