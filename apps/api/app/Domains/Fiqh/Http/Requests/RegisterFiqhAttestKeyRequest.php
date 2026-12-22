<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Http\Requests;

use App\Domains\Fiqh\Data\RegisterFiqhAttestKeyData;
use Closure;
use Illuminate\Foundation\Http\FormRequest;

final class RegisterFiqhAttestKeyRequest extends FormRequest
{
    /** The attestation object is a few kilobytes; this is a sanity cap. */
    public const int MAX_ATTESTATION_LENGTH = 32768;

    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'key_id' => ['required', 'string', 'size:44', $this->keyIdRule(...)],
            'attestation' => ['required', 'string', 'max:'.self::MAX_ATTESTATION_LENGTH, $this->base64Rule(...)],
            'challenge' => ['required', 'string', 'regex:/\A[A-Za-z0-9_-]{43}\z/'],
        ];
    }

    public function toData(): RegisterFiqhAttestKeyData
    {
        $validated = $this->validated();

        return new RegisterFiqhAttestKeyData(
            keyId: (string) $validated['key_id'],
            attestation: (string) $validated['attestation'],
            challenge: (string) $validated['challenge'],
        );
    }

    /**
     * The key id is base64 of exactly 32 bytes, spelled canonically: one key has one id.
     */
    private function keyIdRule(string $attribute, mixed $value, Closure $fail): void
    {
        if (! is_string($value)) {
            return;
        }

        $bytes = base64_decode($value, true);

        if ($bytes === false || strlen($bytes) !== 32 || base64_encode($bytes) !== $value) {
            $fail(__('validation.fiqh_key_id'));
        }
    }

    private function base64Rule(string $attribute, mixed $value, Closure $fail): void
    {
        if (is_string($value) && base64_decode($value, true) === false) {
            $fail(__('validation.fiqh_attestation'));
        }
    }
}
