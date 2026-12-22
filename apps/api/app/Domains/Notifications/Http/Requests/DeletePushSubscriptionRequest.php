<?php

declare(strict_types=1);

namespace App\Domains\Notifications\Http\Requests;

use App\Support\Rules\ExpoPushToken;
use Illuminate\Foundation\Http\FormRequest;

final class DeletePushSubscriptionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * The token and fields come from the JSON body only, never from the URL (ADR 0134).
     *
     * @return array<string, mixed>
     */
    public function validationData(): array
    {
        return $this->json()->all();
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'token' => ['required', ...ExpoPushToken::rules()],
        ];
    }

    public function token(): string
    {
        return (string) $this->validated()['token'];
    }
}
