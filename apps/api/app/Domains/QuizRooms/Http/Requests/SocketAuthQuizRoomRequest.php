<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

final class SocketAuthQuizRoomRequest extends FormRequest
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
            'socket_id' => ['required', 'string', 'regex:/\A\d+\.\d+\z/'],
            'channel_name' => ['required', 'string', 'max:200'],
        ];
    }

    public function socketId(): string
    {
        return (string) $this->validated('socket_id');
    }

    public function channelName(): string
    {
        return (string) $this->validated('channel_name');
    }
}
