<?php

declare(strict_types=1);

namespace Tests\Support;

use App\Domains\Fiqh\Services\FiqhAttestationService;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

/**
 * Builds daily reports and their proofs for the usage tests (ADR 0137). Proofs reuse the fiqh fixtures: App Attest
 * attestations from FiqhAttestationFixture and Play Integrity payloads from the same class. Nothing here is a real
 * credential or a real device.
 */
final class UsageReportFixture
{
    public const string INSTALL_ID = FiqhAttestationFixture::INSTALL_ID;

    /**
     * A valid report body for yesterday, as an iPhone with a stub proof.
     *
     * @param  array<string, mixed>  $changes
     * @return array<string, mixed>
     */
    public static function body(array $changes = []): array
    {
        $body = [
            'date' => self::daysAgo(1),
            'platform' => 'ios',
            'pages' => 3,
            'ayahs' => 20,
            'reading_minutes' => 5,
            'listening_minutes' => 2,
            'tasbih' => 33,
            'azkar_sessions' => 1,
            'hadith_read' => 1,
            'duas_read' => 0,
            'badges' => ['bronze' => 0, 'silver' => 0, 'gold' => 0, 'platinum' => 0],
            'streak_band' => '1_6',
            'first_of_week' => false,
            'first_of_month' => false,
            'proof' => 'stub:v1:'.self::INSTALL_ID,
        ];

        return array_replace($body, $changes);
    }

    /**
     * A report day counted back from the tests' «now» (UTC, like the rule); a negative number is a day ahead. Counted, not
     * written out, because reports are accepted only for a moving 14-day window.
     */
    public static function daysAgo(int $days): string
    {
        return CarbonImmutable::now('UTC')->subDays($days)->format('Y-m-d');
    }

    /**
     * The string the phone signs, spelled out here on purpose so the test does not reuse the service's code.
     *
     * @param  array<string, mixed>  $body
     */
    public static function canonical(array $body): string
    {
        $badges = $body['badges'];

        return 'usage:v1:'.implode(':', [
            $body['date'],
            $body['platform'],
            $body['pages'],
            $body['ayahs'],
            $body['reading_minutes'],
            $body['listening_minutes'],
            $body['tasbih'],
            $body['azkar_sessions'],
            $body['hadith_read'],
            $body['duas_read'],
            $badges['bronze'],
            $badges['silver'],
            $badges['gold'],
            $badges['platinum'],
            $body['streak_band'],
            $body['first_of_week'] ? 1 : 0,
            $body['first_of_month'] ? 1 : 0,
        ]).':'.implode(',', self::sortedBadgeIds($body));
    }

    /**
     * @param  array<string, mixed>  $body
     * @return list<string>
     */
    public static function sortedBadgeIds(array $body): array
    {
        $ids = array_values((array) ($body['badge_ids'] ?? []));
        sort($ids, SORT_STRING);

        return array_map(strval(...), $ids);
    }

    /**
     * A Play Integrity proof for the body, with Google faked to accept it at the current test time.
     *
     * @param  array<string, mixed>  $body
     * @param  array<string, mixed>  $payloadChanges  changes to the Google payload (for example a wrong package)
     */
    public static function playProof(array $body, array $payloadChanges = []): string
    {
        $payload = FiqhAttestationFixture::playPayload(self::canonical($body), $payloadChanges);
        $payload['requestDetails']['timestampMillis'] = (string) CarbonImmutable::now()->getTimestampMs();

        FiqhAttestationFixture::fakeGoogle($payload);

        return 'playintegrity:v1:'.self::INSTALL_ID.':play-token-fixture';
    }

    /**
     * An iOS proof: a challenge spent from the existing endpoint and an attestation over «challenge:install id».
     *
     * @return array{proof: string, challenge: string}
     */
    public static function appAttestProof(?string $challenge = null, ?string $attestedInstallId = null): array
    {
        $challenge ??= app(FiqhAttestationService::class)->issueChallenge();
        $registration = FiqhAttestationFixture::registration($challenge.':'.($attestedInstallId ?? self::INSTALL_ID));

        return [
            'proof' => 'appattestkey:v1:'.self::INSTALL_ID.':'.$registration['body']['key_id'].':'.$challenge.':'.$registration['body']['attestation'],
            'challenge' => $challenge,
        ];
    }

    /**
     * The configuration every usage test starts from: stub off, a test pepper, the test Apple root, and a frozen clock.
     */
    public static function configure(): void
    {
        Http::preventStrayRequests();
        Cache::flush();
        // A little after the real clock: the attestation fixture issues certificates valid from the moment they are made.
        CarbonImmutable::setTestNow(CarbonImmutable::now('UTC')->addMinute());

        config([
            'fiqh.attestation.allow_stub' => false,
            'fiqh.attestation.pepper' => 'usage-test-pepper-not-real',
            'fiqh.attestation.bundle_id' => FiqhAttestationFixture::BUNDLE_ID,
            'fiqh.attestation.apple_team_id' => FiqhAttestationFixture::TEAM_ID,
            'fiqh.attestation.apple_environment' => 'production',
            'fiqh.attestation.apple_root_ca' => FiqhAttestationFixture::rootPath(),
            'fiqh.attestation.play_service_account' => FiqhAttestationFixture::playServiceAccount(),
        ]);
    }
}
