<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Services;

use App\Domains\Fiqh\Exceptions\FiqhDeviceUntrustedException;
use App\Support\Der\DerReader;
use Carbon\CarbonImmutable;
use CBOR\ByteStringObject;
use CBOR\CBORObject;
use CBOR\Decoder;
use CBOR\ListObject;
use CBOR\MapObject;
use CBOR\Stream;
use CBOR\StringStream;
use CBOR\TextStringObject;
use CBOR\UnsignedIntegerObject;
use Closure;
use InvalidArgumentException;
use Throwable;

/**
 * Apple App Attest checks (ADR 0133), following Apple's «Validating apps that connect to your server». The attestation
 * registers a key once; the assertion proves each question with that key. Every check refuses on failure, and any
 * error while reading the input refuses too: no detail is returned or logged.
 */
final class AppAttestVerifier
{
    /** The nonce extension, 1.2.840.113635.100.8.2, as the DER content bytes of its OID. */
    private const string NONCE_OID = "\x2A\x86\x48\x86\xF7\x63\x64\x08\x02";

    private const string ATTESTATION_FORMAT = 'apple-appattest';

    private const string DEVELOPMENT_AAGUID = 'appattestdevelop';

    private const string PRODUCTION_AAGUID = "appattest\x00\x00\x00\x00\x00\x00\x00";

    private const string VALIDATION_CATEGORY = 'apple_validation_category_01';

    /** Apple's category: 2 is TestFlight, 4 is the App Store. */
    private const array PRODUCTION_CATEGORIES = ['2', '4'];

    /** The same two as a 4-byte string, big-endian then little-endian. */
    private const array PRODUCTION_CATEGORY_BYTES = ["\x00\x00\x00\x02", "\x00\x00\x00\x04", "\x02\x00\x00\x00", "\x04\x00\x00\x00"];

    /** rpIdHash (32), flags (1), counter (4), aaguid (16), credential id length (2), credential id (32). */
    private const int ATTESTED_DATA_LENGTH = 87;

    private const int FLAG_ATTESTED_CREDENTIAL_DATA = 0x40;

    private const int FLAG_EXTENSION_DATA = 0x80;

    /**
     * @param  Closure(): CarbonImmutable  $now  the clock, so tests can move time
     */
    public function __construct(
        private readonly string $rootCaPath,
        private readonly string $teamId,
        private readonly string $bundleId,
        private readonly string $environment,
        private readonly Closure $now,
    ) {}

    /**
     * Checks an attestation of a new key and returns the key's public key as PEM. The challenge is the string as sent.
     */
    public function attestedPublicKey(string $keyId, string $attestation, string $challenge): string
    {
        try {
            return $this->checkAttestation($keyId, $attestation, $challenge);
        } catch (Throwable) {
            throw new FiqhDeviceUntrustedException;
        }
    }

    /**
     * Checks one assertion against the stored public key and returns the counter it carries. The caller stores it.
     */
    public function assertionCounter(string $keyId, string $publicKeyPem, int $storedCounter, string $assertion, string $question): int
    {
        try {
            return $this->checkAssertion($keyId, $publicKeyPem, $storedCounter, $assertion, $question);
        } catch (Throwable) {
            throw new FiqhDeviceUntrustedException;
        }
    }

    private function checkAttestation(string $keyId, string $attestation, string $challenge): string
    {
        $keyIdBytes = $this->decodeKeyId($keyId);

        if (! in_array($this->environment, ['production', 'development'], true)) {
            self::refuse();
        }

        $stream = StringStream::create($this->decodeBase64($attestation));
        $object = $this->decodeOne($stream);
        $this->assertNoTrailing($stream);

        $map = $this->asMap($object);

        if ($this->textValue($map, 'fmt') !== self::ATTESTATION_FORMAT) {
            self::refuse();
        }

        $attStmt = $this->asMap($this->item($map, 'attStmt'));
        $x5c = $this->item($attStmt, 'x5c');

        if (! $x5c instanceof ListObject || $x5c->count() !== 2) {
            self::refuse();
        }

        $leafDer = $this->bytesOf($x5c->get(0));
        $intermediateDer = $this->bytesOf($x5c->get(1));
        $authData = $this->bytesValue($map, 'authData');

        $now = ($this->now)()->getTimestamp();
        $root = $this->readRoot();
        $leaf = openssl_x509_read(self::pem($leafDer));
        $intermediate = openssl_x509_read(self::pem($intermediateDer));

        if ($leaf === false || $intermediate === false) {
            self::refuse();
        }

        foreach ([$leaf, $intermediate, $root] as $certificate) {
            $this->assertValidAt($certificate, $now);
        }

        if (openssl_x509_verify($leaf, $intermediate) !== 1 || openssl_x509_verify($intermediate, $root) !== 1) {
            self::refuse();
        }

        $intermediateInfo = openssl_x509_parse($intermediate);

        if ($intermediateInfo === false || ! str_contains((string) ($intermediateInfo['extensions']['basicConstraints'] ?? ''), 'CA:TRUE')) {
            self::refuse();
        }

        $nonceValue = $this->extensionValue($leafDer, self::NONCE_OID) ?? self::refuse();
        $nonce = $this->nonceFromExtension($nonceValue) ?? self::refuse();

        if (! hash_equals(hash('sha256', $authData.hash('sha256', $challenge, true), true), $nonce)) {
            self::refuse();
        }

        $publicKey = openssl_pkey_get_public($leaf);
        $details = $publicKey === false ? false : openssl_pkey_get_details($publicKey);

        if (! is_array($details) || ($details['type'] ?? null) !== OPENSSL_KEYTYPE_EC) {
            self::refuse();
        }

        $ec = $details['ec'] ?? null;

        if (! is_array($ec) || ($ec['curve_name'] ?? null) !== 'prime256v1') {
            self::refuse();
        }

        $x = $ec['x'] ?? null;
        $y = $ec['y'] ?? null;

        if (! is_string($x) || ! is_string($y) || strlen($x) > 32 || strlen($y) > 32 || ! is_string($details['key'] ?? null)) {
            self::refuse();
        }

        $point = "\x04".str_pad($x, 32, "\x00", STR_PAD_LEFT).str_pad($y, 32, "\x00", STR_PAD_LEFT);

        if (! hash_equals($keyIdBytes, hash('sha256', $point, true))) {
            self::refuse();
        }

        $this->checkAttestedAuthData($authData, $keyIdBytes);
        $this->checkAttestationExtras($authData);

        return (string) $details['key'];
    }

    /**
     * The attested credential data (ADR 0133 step e), then the extension map when the flag says there is one.
     */
    private function checkAttestedAuthData(string $authData, string $keyIdBytes): void
    {
        if (strlen($authData) < self::ATTESTED_DATA_LENGTH) {
            self::refuse();
        }

        if (! hash_equals($this->rpIdHash(), substr($authData, 0, 32))) {
            self::refuse();
        }

        $flags = ord($authData[32]);

        if (($flags & self::FLAG_ATTESTED_CREDENTIAL_DATA) === 0) {
            self::refuse();
        }

        if (self::uint32($authData, 33) !== 0) {
            self::refuse();
        }

        $expectedAaguid = $this->environment === 'development' ? self::DEVELOPMENT_AAGUID : self::PRODUCTION_AAGUID;

        if (! hash_equals($expectedAaguid, substr($authData, 37, 16))) {
            self::refuse();
        }

        if (self::uint16($authData, 53) !== 32 || ! hash_equals($keyIdBytes, substr($authData, 55, 32))) {
            self::refuse();
        }
    }

    /**
     * The COSE key follows the credential id; an extension map follows it only when the flag is set (ADR 0133 step f).
     */
    private function checkAttestationExtras(string $authData): void
    {
        $stream = StringStream::create(substr($authData, self::ATTESTED_DATA_LENGTH));
        $this->decodeOne($stream);

        if ((ord($authData[32]) & self::FLAG_EXTENSION_DATA) !== 0) {
            $extensions = $this->asMap($this->decodeOne($stream));

            if ($this->environment === 'production' && $extensions->has(self::VALIDATION_CATEGORY)) {
                $category = $extensions->get(self::VALIDATION_CATEGORY);

                // Apple says only «UInt32». Either byte order is safe to read: 2 or 4 swapped is not a category.
                $allowed = match (true) {
                    $category instanceof UnsignedIntegerObject => in_array($category->getValue(), self::PRODUCTION_CATEGORIES, true),
                    $category instanceof ByteStringObject => in_array($category->getValue(), self::PRODUCTION_CATEGORY_BYTES, true),
                    default => false,
                };

                if (! $allowed) {
                    self::refuse();
                }
            }
        }

        $this->assertNoTrailing($stream);
    }

    private function checkAssertion(string $keyId, string $publicKeyPem, int $storedCounter, string $assertion, string $question): int
    {
        $stream = StringStream::create($this->decodeBase64($assertion));
        $map = $this->asMap($this->decodeOne($stream));
        $this->assertNoTrailing($stream);

        $signature = $this->bytesValue($map, 'signature');
        $authData = $this->bytesValue($map, 'authenticatorData');

        if (strlen($authData) < 37) {
            self::refuse();
        }

        // Apple signs the nonce; openssl_verify hashes its input again, which is the right check.
        $clientData = 'fiqh:v1:ios:'.$keyId.':'.$question;
        $nonce = hash('sha256', $authData.hash('sha256', $clientData, true), true);

        if (openssl_verify($nonce, $signature, $publicKeyPem, OPENSSL_ALGO_SHA256) !== 1) {
            self::refuse();
        }

        if (! hash_equals($this->rpIdHash(), substr($authData, 0, 32))) {
            self::refuse();
        }

        $counter = self::uint32($authData, 33);

        if ($counter <= $storedCounter) {
            self::refuse();
        }

        return $counter;
    }

    /**
     * The nonce extension's value, found by reading the certificate's DER level by level: the extensions are the last
     * field of the TBSCertificate. Every extension is read in full, so a malformed one refuses even when it is not the
     * nonce. Returns null when the extension is absent or appears twice.
     */
    private function extensionValue(string $certificateDer, string $oid): ?string
    {
        $certificate = (new DerReader($certificateDer))->elements();

        if (count($certificate) !== 1 || $certificate[0]['tag'] !== 0x30) {
            return null;
        }

        $certificateFields = (new DerReader($certificate[0]['content']))->elements();

        if ($certificateFields === [] || $certificateFields[0]['tag'] !== 0x30) {
            return null;
        }

        $tbsFields = (new DerReader($certificateFields[0]['content']))->elements();

        if ($tbsFields === [] || $tbsFields[array_key_last($tbsFields)]['tag'] !== 0xA3) {
            return null;
        }

        $extensionsList = (new DerReader($tbsFields[array_key_last($tbsFields)]['content']))->elements();

        if (count($extensionsList) !== 1 || $extensionsList[0]['tag'] !== 0x30) {
            return null;
        }

        $found = null;

        foreach ((new DerReader($extensionsList[0]['content']))->elements() as $extension) {
            if ($extension['tag'] !== 0x30) {
                return null;
            }

            // Extension ::= SEQUENCE { extnID OID, critical BOOLEAN DEFAULT FALSE, extnValue OCTET STRING }
            $parts = (new DerReader($extension['content']))->elements();
            $count = count($parts);

            if ($count < 2 || $count > 3 || $parts[0]['tag'] !== 0x06 || $parts[$count - 1]['tag'] !== 0x04) {
                return null;
            }

            if ($count === 3 && $parts[1]['tag'] !== 0x01) {
                return null;
            }

            if ($parts[0]['content'] === $oid) {
                if ($found !== null) {
                    return null;
                }

                $found = $parts[$count - 1]['content'];
            }
        }

        return $found;
    }

    /**
     * SEQUENCE { [1] { OCTET STRING(32) } } (ADR 0133 step c): exactly this shape, nothing else.
     */
    private function nonceFromExtension(string $value): ?string
    {
        $outer = new DerReader($value);
        $sequence = new DerReader($outer->expect(0x30));

        if (! $outer->isAtEnd()) {
            return null;
        }

        $tagged = new DerReader($sequence->expect(0xA1));

        if (! $sequence->isAtEnd()) {
            return null;
        }

        $nonce = $tagged->expect(0x04);

        if (! $tagged->isAtEnd() || strlen($nonce) !== 32) {
            return null;
        }

        return $nonce;
    }

    /**
     * The pinned Apple root (ADR 0133 step g): a missing or unreadable file refuses.
     */
    private function readRoot(): \OpenSSLCertificate
    {
        $pem = is_readable($this->rootCaPath) ? file_get_contents($this->rootCaPath) : false;
        $root = $pem === false ? false : openssl_x509_read($pem);

        if ($root === false) {
            self::refuse();
        }

        return $root;
    }

    private function assertValidAt(\OpenSSLCertificate $certificate, int $now): void
    {
        $info = openssl_x509_parse($certificate);

        if ($info === false || $now < (int) $info['validFrom_time_t'] || $now > (int) $info['validTo_time_t']) {
            self::refuse();
        }
    }

    private function rpIdHash(): string
    {
        if ($this->teamId === '' || $this->bundleId === '') {
            self::refuse();
        }

        return hash('sha256', $this->teamId.'.'.$this->bundleId, true);
    }

    private function decodeKeyId(string $keyId): string
    {
        $bytes = $this->decodeBase64($keyId);

        // Only the canonical spelling is accepted, so one key cannot be registered under two ids.
        if (strlen($bytes) !== 32 || base64_encode($bytes) !== $keyId) {
            self::refuse();
        }

        return $bytes;
    }

    private function decodeBase64(string $value): string
    {
        $decoded = base64_decode($value, true);

        if ($decoded === false) {
            self::refuse();
        }

        return $decoded;
    }

    private function decodeOne(Stream $stream): CBORObject
    {
        return Decoder::create()->decode($stream);
    }

    /**
     * Refuses bytes left after a CBOR item: StringStream throws when there is nothing left to read.
     */
    private function assertNoTrailing(Stream $stream): void
    {
        try {
            $stream->read(1);
        } catch (InvalidArgumentException) {
            return;
        }

        self::refuse();
    }

    private function asMap(CBORObject $object): MapObject
    {
        if (! $object instanceof MapObject) {
            self::refuse();
        }

        return $object;
    }

    private function item(MapObject $map, string $key): CBORObject
    {
        if (! $map->has($key)) {
            self::refuse();
        }

        return $map->get($key);
    }

    private function textValue(MapObject $map, string $key): string
    {
        $value = $this->item($map, $key);

        if (! $value instanceof TextStringObject) {
            self::refuse();
        }

        return $value->getValue();
    }

    private function bytesValue(MapObject $map, string $key): string
    {
        return $this->bytesOf($this->item($map, $key));
    }

    private function bytesOf(CBORObject $value): string
    {
        if (! $value instanceof ByteStringObject) {
            self::refuse();
        }

        return $value->getValue();
    }

    private static function uint16(string $bytes, int $offset): int
    {
        return (ord($bytes[$offset]) << 8) | ord($bytes[$offset + 1]);
    }

    private static function uint32(string $bytes, int $offset): int
    {
        return (ord($bytes[$offset]) << 24)
            | (ord($bytes[$offset + 1]) << 16)
            | (ord($bytes[$offset + 2]) << 8)
            | ord($bytes[$offset + 3]);
    }

    private static function pem(string $der): string
    {
        return "-----BEGIN CERTIFICATE-----\n".chunk_split(base64_encode($der), 64, "\n").'-----END CERTIFICATE-----'."\n";
    }

    private static function refuse(): never
    {
        throw new FiqhDeviceUntrustedException;
    }
}
