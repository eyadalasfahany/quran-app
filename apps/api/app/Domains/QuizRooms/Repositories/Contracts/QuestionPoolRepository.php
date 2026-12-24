<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Repositories\Contracts;

use App\Domains\QuizRooms\Data\PoolQuestion;

/** The questions a room game may use, from the active quiz resource (ADR 0140). */
interface QuestionPoolRepository
{
    /**
     * Random candidates of every difficulty, enough to fill any game: not played in this room first, and played ones for
     * when no other is left.
     *
     * @param  list<string>  $categories  Category slugs; empty means all of them.
     * @param  list<string>  $played  Question keys already played in this room.
     * @return list<PoolQuestion>
     */
    public function forCategories(array $categories, array $played = []): array;
}
