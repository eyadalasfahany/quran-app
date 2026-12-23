<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Data;

use App\Domains\Fiqh\Enums\FiqhAnswerMode;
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
        /** «سريع» or «مفصّل» (ADR 0114); detailed when the app sends none */
        public readonly FiqhAnswerMode $mode = FiqhAnswerMode::Detailed,
        /** what the asker unticked in the source sheet; null when nothing was */
        public readonly ?FiqhSourceSelectionData $sources = null,
        /** the app's Expo push token (ADR 0132), forwarded to the fiqh service for one run; null when none was sent */
        public readonly ?string $pushToken = null,
        /** «ar» or «en», the language of the push text (ADR 0132); only forwarded with a push token */
        public readonly ?string $locale = null,
    ) {}
}
