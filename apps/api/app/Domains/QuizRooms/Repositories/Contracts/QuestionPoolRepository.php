<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Repositories\Contracts;

use App\Domains\QuizRooms\Data\PoolQuestion;

/** The questions a room game may use, from the active quiz resource (ADR 0140). */
interface QuestionPoolRepository
{
    /**
     * @param  list<string>  $categories  Category slugs; empty means all of them.
     * @return list<PoolQuestion>
     */
    public function forCategories(array $categories): array;
}
