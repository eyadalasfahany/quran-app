<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Requests;

use App\Domains\QuizRooms\Data\RoomOptions;
use Illuminate\Foundation\Http\FormRequest;

final class UpdateQuizRoomOptionsRequest extends FormRequest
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
        return $this->optionRules();
    }

    public function options(): RoomOptions
    {
        return $this->roomOptions();
    }
}
