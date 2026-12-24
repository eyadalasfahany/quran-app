<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Requests;

use App\Domains\QuizRooms\Data\MemberChanges;
use App\Domains\QuizRooms\Enums\RoomIcon;
use App\Domains\QuizRooms\Enums\RoomTeam;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

final class UpdateQuizRoomMemberRequest extends FormRequest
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
            'team' => ['nullable', Rule::enum(RoomTeam::class)],
            'ready' => ['sometimes', 'boolean'],
        ];
    }

    /**
     * Each field counts only when the request sent it (a null icon or name clears nothing; the server decides).
     */
    public function changes(): MemberChanges
    {
        $input = $this->all();
        $icon = $this->validated('icon');
        $name = $this->validated('name');
        $team = $this->validated('team');

        return new MemberChanges(
            hasIcon: array_key_exists('icon', $input) && is_string($icon),
            icon: is_string($icon) ? RoomIcon::from($icon) : null,
            hasName: array_key_exists('name', $input),
            name: is_string($name) ? $name : null,
            hasTeam: array_key_exists('team', $input) && is_string($team),
            team: is_string($team) ? RoomTeam::from($team) : null,
            hasReady: array_key_exists('ready', $input),
            ready: (bool) $this->validated('ready', false),
        );
    }
}
