<?php

declare(strict_types=1);

namespace Tests\Support;

use CBOR\ByteStringObject;
use CBOR\CBORObject;
use CBOR\ListObject;
use CBOR\MapItem;
use CBOR\MapObject;
use CBOR\TextStringObject;
use CBOR\UnsignedIntegerObject;
use Illuminate\Support\Facades\Http;
use OpenSSLAsymmetricKey;
use OpenSSLCertificate;

/**
 * Builds Apple App Attest attestations and assertions, and Play Integrity payloads, for the fiqh tests (ADR 0133).
 * The certificate chain is a test CA made at runtime with openssl; the pinned Apple root is never used here.
 * Nothing in this file is a real credential: the service account and keys are generated for each run.
 *
 * @phpstan-type Authority array{cert: OpenSSLCertificate, key: OpenSSLAsymmetricKey}
 */
final class FiqhAttestationFixture
{
    public const string TEAM_ID = 'TEAM123456';

    public const string BUNDLE_ID = 'com.taybahapp.taybah';

    public const string INSTALL_ID = 'fixture-install-0001';

    /** The Apple nonce extension, as DER: SEQUENCE { [1] { OCTET STRING(32) } }, without the 32 nonce bytes. */
    private const string NONCE_EXTENSION_PREFIX = '3024a1220420';

    private const string ROOT_EXTENSIONS = "basicConstraints = critical,CA:TRUE\nkeyUsage = critical,keyCertSign,cRLSign\n";

    private const string INTERMEDIATE_EXTENSIONS = self::ROOT_EXTENSIONS;

    private const string NON_CA_EXTENSIONS = "basicConstraints = CA:FALSE\n";

    /** @var Authority|null */
    private static ?array $root = null;

    private static ?string $rootPath = null;

    private static ?OpenSSLAsymmetricKey $rsaKey = null;

    /**
     * The path of the test root's PEM, for apple_root_ca. Written once per test process.
     */
    public static function rootPath(): string
    {
        if (self::$rootPath === null) {
            $path = sys_get_temp_dir().DIRECTORY_SEPARATOR.'fiqh-test-root-'.getmypid().'.pem';
            openssl_x509_export(self::root()['cert'], $pem);
            file_put_contents($path, $pem);
            self::$rootPath = $path;
        }

        return self::$rootPath;
    }

    /**
     * An attestation of a new key, with its key id and the body the app would send.
     *
     * Options: chain ('other'), intermediateCa (false), fmt, x5cCount, x5cText, trailing, teamId, counter, aaguid
     * ('development'), category (int, or a raw byte string: sets the extension flag), credentialId, credentialLength,
     * authDataLength, nonceChallenge, leafKey, keyId (body only).
     *
     * @param  array<string, mixed>  $options
     * @return array{body: array{key_id: string, attestation: string, challenge: string}, key: OpenSSLAsymmetricKey}
     */
    public static function registration(string $challenge, array $options = []): array
    {
        $leafKey = $options['leafKey'] ?? self::ecKey();
        $keyId = self::keyIdFor($leafKey);
        $keyIdBytes = base64_decode($keyId, true);

        $authData = self::attestedAuthData((string) $keyIdBytes, $options);

        if (array_key_exists('authDataLength', $options)) {
            $authData = substr($authData, 0, (int) $options['authDataLength']);
        }

        $nonce = hash('sha256', $authData.hash('sha256', (string) ($options['nonceChallenge'] ?? $challenge), true), true);
        $intermediate = self::issue(
            ($options['chain'] ?? null) === 'other' ? self::otherRoot() : self::root(),
            ($options['intermediateCa'] ?? true) === false ? self::NON_CA_EXTENSIONS : self::INTERMEDIATE_EXTENSIONS,
            'Fixture Intermediate',
        );
        $leaf = self::issue(
            $intermediate,
            "basicConstraints = CA:FALSE\n1.2.840.113635.100.8.2 = DER:".self::NONCE_EXTENSION_PREFIX.bin2hex($nonce)."\n",
            'Fixture Leaf',
            $leafKey,
            1,
        );

        $leafDer = self::der($leaf['cert']);
        $intermediateDer = self::der($intermediate['cert']);
        $certificates = match ($options['x5cCount'] ?? 2) {
            1 => [ByteStringObject::create($leafDer)],
            3 => [ByteStringObject::create($leafDer), ByteStringObject::create($intermediateDer), ByteStringObject::create($leafDer)],
            default => [ByteStringObject::create($leafDer), ByteStringObject::create($intermediateDer)],
        };

        if (($options['x5cText'] ?? false) === true) {
            $certificates[0] = TextStringObject::create($leafDer);
        }

        $attStmt = MapObject::create([self::item('x5c', ListObject::create($certificates))]);
        $attestation = MapObject::create([
            self::item('fmt', TextStringObject::create((string) ($options['fmt'] ?? 'apple-appattest'))),
            self::item('attStmt', $attStmt),
            self::item('authData', ByteStringObject::create($authData)),
        ]);

        $bytes = (string) $attestation.(($options['trailing'] ?? false) === true ? "\x00" : '');

        return [
            'body' => [
                'key_id' => $options['keyId'] ?? $keyId,
                'attestation' => base64_encode($bytes),
                'challenge' => $challenge,
            ],
            'key' => $leafKey,
        ];
    }

    /**
     * An App Attest assertion for one question, as the app would send it: «appattest:v1:<key id>:<base64>».
     *
     * Options: teamId (wrong app id), signKey (another key), signedQuestion (a question other than the one sent).
     *
     * @param  array<string, mixed>  $options
     */
    public static function assertion(OpenSSLAsymmetricKey $key, string $keyId, string $question, int $counter, array $options = []): string
    {
        $teamId = (string) ($options['teamId'] ?? self::TEAM_ID);
        $authData = hash('sha256', $teamId.'.'.self::BUNDLE_ID, true).chr(0x01).pack('N', $counter);
        $clientData = 'fiqh:v1:ios:'.$keyId.':'.(string) ($options['signedQuestion'] ?? $question);
        $nonce = hash('sha256', $authData.hash('sha256', $clientData, true), true);

        openssl_sign($nonce, $signature, $options['signKey'] ?? $key, OPENSSL_ALGO_SHA256);

        $object = MapObject::create([
            self::item('signature', ByteStringObject::create((string) $signature)),
            self::item('authenticatorData', ByteStringObject::create($authData)),
        ]);

        return 'appattest:v1:'.$keyId.':'.base64_encode((string) $object);
    }

    /** A key that no attestation has registered: for the unknown-key cases. */
    public static function newKey(): OpenSSLAsymmetricKey
    {
        return self::ecKey();
    }

    public static function keyIdFor(OpenSSLAsymmetricKey $key): string
    {
        $details = openssl_pkey_get_details($key);
        $ec = is_array($details) && is_array($details['ec'] ?? null) ? $details['ec'] : [];
        $point = "\x04".str_pad((string) ($ec['x'] ?? ''), 32, "\x00", STR_PAD_LEFT)
            .str_pad((string) ($ec['y'] ?? ''), 32, "\x00", STR_PAD_LEFT);

        return base64_encode(hash('sha256', $point, true));
    }

    /**
     * @return array<string, mixed>
     */
    public static function playPayload(string $question, array $changes = []): array
    {
        $payload = [
            'requestDetails' => [
                'requestPackageName' => self::BUNDLE_ID,
                'requestHash' => self::playRequestHash($question),
                'timestampMillis' => (string) self::nowMilliseconds(),
            ],
            'appIntegrity' => [
                'appRecognitionVerdict' => 'PLAY_RECOGNIZED',
                'packageName' => self::BUNDLE_ID,
            ],
            'deviceIntegrity' => [
                'deviceRecognitionVerdict' => ['MEETS_DEVICE_INTEGRITY'],
            ],
        ];

        return array_replace_recursive($payload, $changes);
    }

    public static function playRequestHash(string $question, string $installId = self::INSTALL_ID): string
    {
        return hash('sha256', 'fiqh:v1:android:'.$installId.':'.$question);
    }

    public static function nowMilliseconds(): int
    {
        return (int) (microtime(true) * 1000);
    }

    /**
     * The base64 of a Google service-account JSON, with a token_uri that must be ignored.
     */
    public static function playServiceAccount(): string
    {
        self::$rsaKey ??= openssl_pkey_new(['private_key_type' => OPENSSL_KEYTYPE_RSA, 'private_key_bits' => 2048]);
        openssl_pkey_export(self::$rsaKey, $privateKey);

        return base64_encode((string) json_encode([
            'type' => 'service_account',
            'client_email' => 'fixture@fixture-project.iam.gserviceaccount.com',
            'private_key' => $privateKey,
            'token_uri' => 'https://attacker.invalid/token',
        ]));
    }

    /**
     * The OAuth token exchange and the decode call, both answered by Google's fixed hosts.
     *
     * @param  array<string, mixed>|null  $payload
     */
    public static function fakeGoogle(?array $payload, int $decodeStatus = 200): void
    {
        Http::fake([
            'https://oauth2.googleapis.com/token' => Http::response([
                'access_token' => 'ya29.fixture-token',
                'expires_in' => 3600,
            ]),
            'https://playintegrity.googleapis.com/*' => Http::response(
                ['tokenPayloadExternal' => $payload],
                $decodeStatus,
            ),
        ]);
    }

    /**
     * @param  array<string, mixed>  $options
     */
    private static function attestedAuthData(string $keyIdBytes, array $options): string
    {
        $teamId = (string) ($options['teamId'] ?? self::TEAM_ID);
        $hasExtensions = array_key_exists('category', $options);
        $flags = 0x40 | 0x01 | ($hasExtensions ? 0x80 : 0x00);
        $aaguid = ($options['aaguid'] ?? 'production') === 'development'
            ? 'appattestdevelop'
            : 'appattest'.str_repeat("\x00", 7);

        $authData = hash('sha256', $teamId.'.'.self::BUNDLE_ID, true)
            .chr($flags)
            .pack('N', (int) ($options['counter'] ?? 0))
            .$aaguid
            .pack('n', (int) ($options['credentialLength'] ?? 32))
            .($options['credentialId'] ?? $keyIdBytes)
            .(string) MapObject::create([self::item(1, UnsignedIntegerObject::create(2))]);

        if ($hasExtensions) {
            $authData .= (string) MapObject::create([
                self::item(
                    'apple_validation_category_01',
                    is_string($options['category'])
                        ? ByteStringObject::create($options['category'])
                        : UnsignedIntegerObject::create((int) $options['category']),
                ),
            ]);
        }

        return $authData;
    }

    /**
     * @return Authority
     */
    private static function root(): array
    {
        return self::$root ??= self::issue(null, self::ROOT_EXTENSIONS, 'Fixture Root');
    }

    /**
     * @return Authority
     */
    private static function otherRoot(): array
    {
        return self::issue(null, self::ROOT_EXTENSIONS, 'Other Fixture Root');
    }

    /**
     * Issues a certificate: self-signed when $issuer is null, otherwise signed by it. The extensions are one section.
     *
     * @param  Authority|null  $issuer
     * @return Authority
     */
    private static function issue(?array $issuer, string $extensions, string $commonName, ?OpenSSLAsymmetricKey $key = null, int $days = 3650): array
    {
        $key ??= self::ecKey();
        $config = tempnam(sys_get_temp_dir(), 'fiqh-test-cnf');

        if ($config === false) {
            throw new \RuntimeException('Cannot write a temporary openssl config.');
        }

        file_put_contents($config, "[ req ]\ndistinguished_name = req_dn\n[ req_dn ]\n[ ext ]\n".$extensions);

        try {
            $options = ['config' => $config, 'digest_alg' => 'sha256'];
            $csr = openssl_csr_new(['commonName' => $commonName], $key, $options);

            if ($csr === false) {
                throw new \RuntimeException('Cannot make a CSR.');
            }

            $cert = openssl_csr_sign(
                $csr,
                $issuer['cert'] ?? null,
                $issuer['key'] ?? $key,
                $days,
                $options + ['x509_extensions' => 'ext'],
                random_int(1, PHP_INT_MAX),
            );
        } finally {
            unlink($config);
        }

        if ($cert === false) {
            throw new \RuntimeException('Cannot sign a certificate.');
        }

        return ['cert' => $cert, 'key' => $key];
    }

    private static function ecKey(): OpenSSLAsymmetricKey
    {
        $key = openssl_pkey_new(['private_key_type' => OPENSSL_KEYTYPE_EC, 'curve_name' => 'prime256v1']);

        if ($key === false) {
            throw new \RuntimeException('Cannot make an EC key.');
        }

        return $key;
    }

    private static function der(OpenSSLCertificate $certificate): string
    {
        openssl_x509_export($certificate, $pem);

        return (string) base64_decode((string) preg_replace('/-----[^-]+-----|\s+/', '', $pem), true);
    }

    private static function item(int|string $key, CBORObject $value): MapItem
    {
        return MapItem::create(
            is_int($key) ? UnsignedIntegerObject::create($key) : TextStringObject::create($key),
            $value,
        );
    }
}
