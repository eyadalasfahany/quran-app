<?php

declare(strict_types=1);

namespace App\Domains\Usage\Enums;

/**
 * The four forms a report's proof can take (ADR 0137). The prefix picks the form; nothing else is accepted.
 */
enum UsageProofForm: string
{
    /** Builds before 1.0.8, and a phone holding a pass: always accepted, proven only with a valid pass. */
    case Stub = 'stub';

    /** iOS from 1.0.8: a one-time App Attest challenge and an attestation bound to the install id. */
    case AppAttestKey = 'appattestkey';

    /** Android from 1.0.8: a Google Play Integrity token, checked about once a month. */
    case PlayIntegrity = 'playintegrity';
}
