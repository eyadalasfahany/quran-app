<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Requests;

use App\Domains\QuizRooms\Data\RoomLookup;
use Illuminate\Foundation\Http\FormRequest;

final class PreviewQuizRoomRequest extends FormRequest
{
    use ValidatesRoomLookup;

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
            ...$this->lookupRules(),
            'phone_id' => ['nullable', 'uuid'],
        ];
    }

    public function roomLookup(): RoomLookup
    {
        return $this->lookup();
    }

    public function phoneId(): ?string
    {
        $phone = $this->validated('phone_id');

        return is_string($phone) ? $phone : null;
    }
}
