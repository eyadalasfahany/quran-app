<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Data;

use Spatie\LaravelData\Data;

/**
 * The user's question, forwarded exactly as typed. Only the length check looks at the trimmed text (ADR 0106).
 */
final class AskFiqhQuestionData extends Data
{
    /**
     * @param  list<string>  $history  the earlier questions of this conversation, oldest first; never their answers
     */
    public function __construct(
        public readonly string $question,
        public readonly FiqhDeviceAttestationData $attestation,
        public readonly array $history = [],
        /** true when the user tapped «ابحث في كل المذاهب»: a madhhab named in the question does not narrow the search */
        public readonly bool $allSections = false,
    ) {}
}
