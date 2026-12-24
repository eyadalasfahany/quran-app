<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Data;

use Spatie\LaravelData\Data;

/** A question the game may use, as read from the active quiz resource (ADR 0140). `text` is byte for byte the bank's. */
final class PoolQuestion extends Data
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

    public function toGameQuestion(): GameQuestion
    {
        return new GameQuestion($this->key, $this->categorySlug, $this->categoryName, $this->difficulty, $this->text, $this->options);
    }
}
