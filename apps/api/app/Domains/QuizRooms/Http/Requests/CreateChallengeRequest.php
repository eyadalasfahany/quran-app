<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Requests;

use App\Domains\QuizRooms\Enums\RoomIcon;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

final class CreateChallengeRequest extends FormRequest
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
            'icon' => ['nullable', Rule::enum(RoomIcon::class)],
            'name' => ['nullable', 'string', 'max:200'],
            'phone_id' => ['required', 'uuid'],
        ];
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
