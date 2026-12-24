<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Requests;

use App\Domains\QuizRooms\Data\RoomOptions;
use App\Domains\QuizRooms\Enums\RoomIcon;
use App\Domains\QuizRooms\Enums\RoomVisibility;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

final class CreateQuizRoomRequest extends FormRequest
{
    use ValidatesRoomOptions;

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
            'visibility' => ['required', Rule::enum(RoomVisibility::class)],
            'icon' => ['nullable', Rule::enum(RoomIcon::class)],
            'name' => ['nullable', 'string', 'max:200'],
            'phone_id' => ['required', 'uuid'],
            ...$this->optionRules(),
        ];
    }

    public function visibility(): RoomVisibility
    {
        return RoomVisibility::from((string) $this->validated('visibility'));
    }

    public function icon(): ?RoomIcon
    {
        $icon = $this->validated('icon');

        return is_string($icon) ? RoomIcon::from($icon) : null;
    }

    public function roomName(): ?string
    {
        $name = $this->validated('name');

        return is_string($name) ? $name : null;
    }

    public function phoneId(): string
    {
        return (string) $this->validated('phone_id');
    }

    public function options(): RoomOptions
    {
        return $this->roomOptions();
    }
}
