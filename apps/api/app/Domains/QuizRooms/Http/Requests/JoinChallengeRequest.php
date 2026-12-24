<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Requests;

use App\Domains\QuizRooms\Data\RoomLookup;
use App\Domains\QuizRooms\Enums\RoomIcon;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Exactly one of code and invite key names the challenge (contract §6). */
final class JoinChallengeRequest extends FormRequest
{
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
            'code' => ['required_without:invite_key', 'prohibits:invite_key', 'string', 'regex:/\A\d{6}\z/'],
            'invite_key' => ['required_without:code', 'prohibits:code', 'string', 'regex:/\A[0-9a-f]{32}\z/'],
            'icon' => ['nullable', Rule::enum(RoomIcon::class)],
            'name' => ['nullable', 'string', 'max:200'],
            'phone_id' => ['required', 'uuid'],
        ];
    }

    public function roomLookup(): RoomLookup
    {
        /** @var array{code?: ?string, invite_key?: ?string} $validated */
        $validated = $this->validated();

        return new RoomLookup(
            code: $validated['code'] ?? null,
            roomId: null,
            inviteKey: $validated['invite_key'] ?? null,
            ip: (string) $this->ip(),
        );
    }

    public function icon(): ?RoomIcon
    {
        $icon = $this->validated('icon');

        return is_string($icon) ? RoomIcon::from($icon) : null;
    }

    public function challengeName(): ?string
    {
        $name = $this->validated('name');

        return is_string($name) ? $name : null;
    }

    public function phoneId(): string
    {
        return (string) $this->validated('phone_id');
    }
}
