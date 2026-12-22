<?php

declare(strict_types=1);

namespace App\Domains\Usage\Services;

use App\Domains\Fiqh\Data\FiqhDeviceAttestationData;
use App\Domains\Fiqh\Exceptions\FiqhDeviceUntrustedException;
use App\Domains\Fiqh\Services\AppAttestVerifier;
use App\Domains\Fiqh\Services\FiqhAttestationService;
use App\Domains\Fiqh\Services\FiqhDeviceAttestationVerifier;
use App\Domains\Usage\Data\DailyReportData;
use App\Domains\Usage\Data\UsageProofCheckData;
use App\Domains\Usage\Data\UsageReporterData;
use App\Domains\Usage\Enums\UsagePlatform;
use App\Domains\Usage\Enums\UsageProofForm;
use App\Domains\Usage\Exceptions\UsageProofInvalidException;
use App\Integrations\FiqhAgent\FiqhAgentUnavailableException;
use Carbon\CarbonImmutable;

/**
 * Decides who sent a report (ADR 0137). Every form names an install id, which keys the receipt. A proof that does not
 * check is unproven, never an error, so the report still counts: the only refusal is a proof in no accepted form.
 */
final class UsageReporterVerifier
{
    private const string STUB_PATTERN = '/\Astub:v1:([A-Za-z0-9_-]{16,64})\z/';

    private const string APP_ATTEST_KEY_PATTERN = '/\Aappattestkey:v1:([A-Za-z0-9_-]{16,64}):([A-Za-z0-9+\/]{43}=):([A-Za-z0-9_-]{43}):([A-Za-z0-9+\/=]+)\z/';

    private const string PLAY_INTEGRITY_PATTERN = '/\Aplayintegrity:v1:([A-Za-z0-9_-]{16,64}):(\S+)\z/';

    public function __construct(
        private readonly FiqhDeviceAttestationVerifier $attestations,
        private readonly AppAttestVerifier $appAttest,
        private readonly FiqhAttestationService $challenges,
        private readonly UsagePassSigner $passes,
    ) {}

    /**
     * The form and the install id. 422 for a proof in no accepted form, or a form on the wrong platform.
     */
    public function reporterOf(DailyReportData $report): UsageReporterData
    {
        $proof = $report->proof;

        $form = match (true) {
            str_starts_with($proof, 'stub:v1:') => UsageProofForm::Stub,
            str_starts_with($proof, 'appattestkey:v1:') => UsageProofForm::AppAttestKey,
            str_starts_with($proof, 'playintegrity:v1:') => UsageProofForm::PlayIntegrity,
            default => throw new UsageProofInvalidException,
        };

        $pattern = match ($form) {
            UsageProofForm::Stub => self::STUB_PATTERN,
            UsageProofForm::AppAttestKey => self::APP_ATTEST_KEY_PATTERN,
            UsageProofForm::PlayIntegrity => self::PLAY_INTEGRITY_PATTERN,
        };

        if (preg_match($pattern, $proof, $matches) !== 1) {
            throw new UsageProofInvalidException;
        }

        $platformOk = match ($form) {
            UsageProofForm::Stub => true,
            UsageProofForm::AppAttestKey => $report->platform === UsagePlatform::Ios,
            UsageProofForm::PlayIntegrity => $report->platform === UsagePlatform::Android,
        };

        if (! $platformOk) {
            throw new UsageProofInvalidException;
        }

        return new UsageReporterData($form, $matches[1], $proof);
    }

    /**
     * Checks the proof. Only a stub or a refused check ever comes back unproven; nothing here throws.
     */
    public function check(UsageReporterData $reporter, DailyReportData $report, string $canonical, CarbonImmutable $now): UsageProofCheckData
    {
        return match ($reporter->form) {
            UsageProofForm::Stub => new UsageProofCheckData(
                proven: $this->passes->isValid($reporter->installId, $report->pass, $now),
                pass: null,
            ),
            UsageProofForm::AppAttestKey => $this->appAttestCheck($reporter, $now),
            UsageProofForm::PlayIntegrity => $this->playIntegrityCheck($reporter, $canonical, $now),
        };
    }

    /**
     * The challenge is spent first, so a reused or expired one is unproven. The attestation is bound to the challenge and
     * the install id. No key is stored: the attestation is checked and forgotten.
     */
    private function appAttestCheck(UsageReporterData $reporter, CarbonImmutable $now): UsageProofCheckData
    {
        if (preg_match(self::APP_ATTEST_KEY_PATTERN, $reporter->proof, $matches) !== 1) {
            throw new UsageProofInvalidException;
        }

        [, $installId, $keyId, $challenge, $attestation] = $matches;

        if (! $this->challenges->consumeChallenge($challenge)) {
            return new UsageProofCheckData(proven: false, pass: null);
        }

        try {
            $this->appAttest->attestedPublicKey($keyId, $attestation, $challenge.':'.$installId);
        } catch (FiqhDeviceUntrustedException) {
            return new UsageProofCheckData(proven: false, pass: null);
        }

        return new UsageProofCheckData(proven: true, pass: $this->passes->issue($installId, $now));
    }

    /**
     * Google refused, or cannot be reached: the report still counts, unproven, with no pass.
     */
    private function playIntegrityCheck(UsageReporterData $reporter, string $canonical, CarbonImmutable $now): UsageProofCheckData
    {
        try {
            $this->attestations->verify(new FiqhDeviceAttestationData('android', $reporter->proof), $canonical);
        } catch (FiqhDeviceUntrustedException|FiqhAgentUnavailableException) {
            return new UsageProofCheckData(proven: false, pass: null);
        }

        return new UsageProofCheckData(proven: true, pass: $this->passes->issue($reporter->installId, $now));
    }
}
