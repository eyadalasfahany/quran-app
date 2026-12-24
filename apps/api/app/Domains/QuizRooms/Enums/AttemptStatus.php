<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Enums;

/** Where one player's attempt stands (contract §6): not started, a question open, a question closed, or all done. */
enum AttemptStatus: string
{
    case Ready = 'ready';
    case Question = 'question';
    case Reveal = 'reveal';
    case Finished = 'finished';
}
