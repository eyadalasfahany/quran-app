<?php

declare(strict_types=1);

namespace App\Integrations\PlayIntegrity;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

/**
 * Decodes Play Integrity tokens over HTTP (ADR 0133). The OAuth access token comes from a service account: a signed JWT
 * (RS256) is exchanged at Google's fixed token URL, and the token is cached until shortly before it expires. One
 * attempt per call, no retries.
 */
final class HttpPlayIntegrityGateway implements PlayIntegrityGateway
{
    private const string TOKEN_URL = 'https://oauth2.googleapis.com/token';

    private const string DECODE_URL = 'https://playintegrity.googleapis.com/v1/%s:decodeIntegrityToken';

    private const string SCOPE = 'https://www.googleapis.com/auth/playintegrity';

    private const string TOKEN_CACHE_KEY = 'fiqh:play-integrity:access-token';

    private const int JWT_LIFETIME_SECONDS = 3600;

    private const int TOKEN_REFRESH_MARGIN_SECONDS = 300;

    public function __construct(
        private readonly string $serviceAccount,
        private readonly string $packageName,
        private readonly int $timeoutSeconds,
    ) {}

    public function decodeToken(string $token): array
    {
        $accessToken = $this->accessToken();

        try {
            $response = Http::acceptJson()
                ->withToken($accessToken)
                ->timeout($this->timeoutSeconds)
                ->post(sprintf(self::DECODE_URL, rawurlencode($this->packageName)), ['integrity_token' => $token]);
        } catch (ConnectionException) {
            throw new PlayIntegrityUnavailableException;
        }

        if ($response->status() === 400) {
            throw new PlayIntegrityTokenRejectedException;
        }

        $payload = $response->successful() ? $response->json('tokenPayloadExternal') : null;

        if (! is_array($payload)) {
            throw new PlayIntegrityUnavailableException;
        }

        /** @var array<string, mixed> $payload */
        return $payload;
    }

    private function accessToken(): string
    {
        $cached = Cache::get(self::TOKEN_CACHE_KEY);

        if (is_string($cached) && $cached !== '') {
            return $cached;
        }

        $assertion = $this->signedAssertion($this->credentials());

        try {
            $response = Http::asForm()
                ->timeout($this->timeoutSeconds)
                ->post(self::TOKEN_URL, [
                    'grant_type' => 'urn:ietf:params:oauth:grant-type:jwt-bearer',
                    'assertion' => $assertion,
                ]);
        } catch (ConnectionException) {
            throw new PlayIntegrityUnavailableException;
        }

        $token = $response->json('access_token');
        $expiresIn = $response->json('expires_in');

        if (! $response->successful() || ! is_string($token) || $token === '' || ! is_int($expiresIn)) {
            throw new PlayIntegrityUnavailableException;
        }

        $ttl = $expiresIn - self::TOKEN_REFRESH_MARGIN_SECONDS;

        if ($ttl > 0) {
            Cache::put(self::TOKEN_CACHE_KEY, $token, $ttl);
        }

        return $token;
    }

    /**
     * The service account's client email and private key. Its own token_uri is ignored: the audience is fixed.
     *
     * @return array{client_email: string, private_key: string}
     */
    private function credentials(): array
    {
        $json = $this->serviceAccount === '' ? false : base64_decode($this->serviceAccount, true);
        $account = is_string($json) ? json_decode($json, true) : null;

        if (! is_array($account) || ! is_string($account['client_email'] ?? null) || ! is_string($account['private_key'] ?? null)) {
            throw new PlayIntegrityUnavailableException;
        }

        return ['client_email' => $account['client_email'], 'private_key' => $account['private_key']];
    }

    /**
     * @param  array{client_email: string, private_key: string}  $credentials
     */
    private function signedAssertion(array $credentials): string
    {
        $now = time();
        $header = self::base64Url(json_encode(['alg' => 'RS256', 'typ' => 'JWT'], JSON_THROW_ON_ERROR));
        $claims = self::base64Url(json_encode([
            'iss' => $credentials['client_email'],
            'scope' => self::SCOPE,
            'aud' => self::TOKEN_URL,
            'iat' => $now,
            'exp' => $now + self::JWT_LIFETIME_SECONDS,
        ], JSON_THROW_ON_ERROR));

        $input = $header.'.'.$claims;
        $key = openssl_pkey_get_private($credentials['private_key']);

        if ($key === false || ! openssl_sign($input, $signature, $key, OPENSSL_ALGO_SHA256)) {
            throw new PlayIntegrityUnavailableException;
        }

        return $input.'.'.self::base64Url($signature);
    }

    private static function base64Url(string $bytes): string
    {
        return rtrim(strtr(base64_encode($bytes), '+/', '-_'), '=');
    }
}
