<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Data;

use Spatie\LaravelData\Data;

/** A question of the game, kept in the room document from the start, with its right position (contract §2). */
final class GameQuestion extends Data
{
    /**
     * @param  list<GameOption>  $options
     */
    public function __construct(
        public string $key,
        public string $categorySlug,
        public string $categoryName,
        public int $difficulty,
        public string $text,
        public array $options,
    ) {}

    public function rightPosition(): int
    {
        foreach ($this->options as $option) {
            if ($option->isRight) {
                return $option->position;
            }
        }

        return -1;
    }

    /**
     * @return array{key: string, category_slug: string, category_name: string, difficulty: int, text: string, options: list<array{position: int, text: string, is_right: bool}>}
     */
    public function toStorage(): array
    {
        return [
            'key' => $this->key,
            'category_slug' => $this->categorySlug,
            'category_name' => $this->categoryName,
            'difficulty' => $this->difficulty,
            'text' => $this->text,
            'options' => array_map(static fn (GameOption $option): array => $option->toStorage(), $this->options),
        ];
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public static function fromStorage(array $data): self
    {
        return new self(
            key: (string) $data['key'],
            categorySlug: (string) $data['category_slug'],
            categoryName: (string) $data['category_name'],
            difficulty: (int) $data['difficulty'],
            text: (string) $data['text'],
            options: array_map(static fn (array $option): GameOption => GameOption::fromStorage($option), array_values((array) $data['options'])),
        );
    }
}
