<?php

declare(strict_types=1);

namespace App\Domains\Notifications\Http\Requests;

use App\Domains\Notifications\Data\PushSubscriptionData;
use App\Domains\Notifications\Enums\PushLocale;
use App\Domains\Notifications\Enums\PushPlatform;
use App\Support\Rules\ExpoPushToken;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

final class StorePushSubscriptionRequest extends FormRequest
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
            'platform' => ['required', Rule::enum(PushPlatform::class)],
            'locale' => ['required', Rule::enum(PushLocale::class)],
        ];
    }

    public function toData(): PushSubscriptionData
    {
        $validated = $this->validated();

        return new PushSubscriptionData(
            token: (string) $validated['token'],
            platform: PushPlatform::from((string) $validated['platform']),
            locale: PushLocale::from((string) $validated['locale']),
        );
    }
}
