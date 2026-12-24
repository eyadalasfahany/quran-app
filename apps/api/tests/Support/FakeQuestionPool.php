<?php

declare(strict_types=1);

namespace Tests\Support;

use App\Domains\QuizRooms\Repositories\Contracts\QuestionPoolRepository;

/**
 * Placeholder questions (marked «FIXTURE»): ten per level. The right position of key `fixture-L-I` is I mod 3.
 */
final class FakeQuestionPool implements QuestionPoolRepository
{
    public function forCategories(array $categories, array $played = []): array
    {
        return QuizRoomsFixture::pool(10);
    }

    /**
     * The position the fixture makes right for a question key.
     */
    public static function rightPositionOf(string $key): int
    {
        $parts = explode('-', $key);

        return ((int) $parts[2]) % 3;
    }
}
