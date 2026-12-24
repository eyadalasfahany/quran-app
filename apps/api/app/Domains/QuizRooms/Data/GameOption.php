<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Data;

use Spatie\LaravelData\Data;

/** One of the three options. `isRight` is the secret: it leaves the server only in a reveal (contract §1). */
final class GameOption extends Data
{
    public function __construct(
        public int $position,
        public string $text,
        public bool $isRight,
    ) {}

    /**
     * @return array{position: int, text: string, is_right: bool}
     */
    public function toStorage(): array
    {
        return ['position' => $this->position, 'text' => $this->text, 'is_right' => $this->isRight];
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public static function fromStorage(array $data): self
    {
        return new self(position: (int) $data['position'], text: (string) $data['text'], isRight: (bool) $data['is_right']);
    }
}
