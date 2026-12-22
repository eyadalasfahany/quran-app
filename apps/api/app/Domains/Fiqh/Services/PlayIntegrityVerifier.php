<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Services;

use App\Domains\Fiqh\Exceptions\FiqhDeviceUntrustedException;
use App\Integrations\FiqhAgent\FiqhAgentUnavailableException;
use App\Integrations\PlayIntegrity\PlayIntegrityGateway;
use App\Integrations\PlayIntegrity\PlayIntegrityTokenRejectedException;
use App\Integrations\PlayIntegrity\PlayIntegrityUnavailableException;
use Carbon\CarbonImmutable;
use Closure;

/**
 * Checks a Play Integrity verdict for one question (ADR 0133): our package, the question's request hash, a fresh
 * timestamp, a recognised app and a device that meets device integrity. Google unreachable is 503, never a pass.
 */
final class PlayIntegrityVerifier
{
    private const int MAX_AGE_MILLISECONDS = 10 * 60 * 1000;

    private const int MAX_FUTURE_MILLISECONDS = 60 * 1000;

    /**
     * @param  Closure(): CarbonImmutable  $now  the clock, so tests can move time
     */
    public function __construct(
        private readonly PlayIntegrityGateway $gateway,
        private readonly string $packageName,
        private readonly Closure $now,
    ) {}

    public function verify(string $token, string $installId, string $question): void
    {
        try {
            $payload = $this->gateway->decodeToken($token);
        } catch (PlayIntegrityTokenRejectedException) {
            throw new FiqhDeviceUntrustedException;
        } catch (PlayIntegrityUnavailableException) {
            throw new FiqhAgentUnavailableException;
        }

        $details = $this->object($payload, 'requestDetails');
        $integrity = $this->object($payload, 'appIntegrity');
        $device = $this->object($payload, 'deviceIntegrity');

        if (($details['requestPackageName'] ?? null) !== $this->packageName || ($integrity['packageName'] ?? null) !== $this->packageName) {
            self::refuse();
        }

        $requestHash = $details['requestHash'] ?? null;

        if (! is_string($requestHash) || ! hash_equals(hash('sha256', 'fiqh:v1:android:'.$installId.':'.$question), $requestHash)) {
            self::refuse();
        }

        $this->assertFresh($details['timestampMillis'] ?? null);

        if (($integrity['appRecognitionVerdict'] ?? null) !== 'PLAY_RECOGNIZED') {
            self::refuse();
        }

        $verdicts = $device['deviceRecognitionVerdict'] ?? null;

        if (! is_array($verdicts) || ! in_array('MEETS_DEVICE_INTEGRITY', $verdicts, true)) {
            self::refuse();
        }
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    private function object(array $payload, string $key): array
    {
        $value = $payload[$key] ?? null;

        if (! is_array($value)) {
            self::refuse();
        }

        return $value;
    }

    private function assertFresh(mixed $timestamp): void
    {
        // Google sends the time as a string or a number; a value with more than 15 digits is not a time.
        if (is_string($timestamp) && preg_match('/^\d{1,15}$/', $timestamp) === 1) {
            $timestamp = (int) $timestamp;
        }

        if (! is_int($timestamp)) {
            self::refuse();
        }

        $nowMilliseconds = ($this->now)()->getTimestampMs();

        if ($nowMilliseconds - $timestamp > self::MAX_AGE_MILLISECONDS || $timestamp - $nowMilliseconds > self::MAX_FUTURE_MILLISECONDS) {
            self::refuse();
        }
    }

    private static function refuse(): never
    {
        throw new FiqhDeviceUntrustedException;
    }
}
