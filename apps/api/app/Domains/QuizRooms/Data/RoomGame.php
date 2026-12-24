<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Data;

use Spatie\LaravelData\Data;

/**
 * The game in progress or just finished (contract §2). `limitMs` is the question time (seconds × 1000). `answers` are the
 * answers to the current question only; `reveal` is the last closed question's reveal, and `history` keeps every closed
 * question's reveal by its index, for «إجابات الجميع» after the game.
 */
final class RoomGame extends Data
{
    /**
     * @param  list<GameQuestion>  $questions
     * @param  list<GamePlayer>  $players
     * @param  list<GameAnswer>  $answers
     * @param  array<int, GameReveal>  $history
     */
    public function __construct(
        public int $number,
        public int $questionIndex,
        public int $limitMs,
        public int $startsAtMs,
        public int $closesAtMs,
        public ?int $nextAtMs,
        public array $questions,
        public array $players,
        public array $answers,
        public ?GameReveal $reveal,
        public array $history = [],
    ) {}

    public function currentQuestion(): ?GameQuestion
    {
        return $this->questions[$this->questionIndex] ?? null;
    }

    /**
     * The closed questions in the order they were asked, each with everyone's answers.
     *
     * @return list<PlayedQuestion>
     */
    public function playedQuestions(): array
    {
        $played = [];

        foreach ($this->questions as $index => $question) {
            $reveal = $this->history[$index] ?? null;

            if ($reveal !== null) {
                $played[] = new PlayedQuestion($index, $question, $reveal);
            }
        }

        return $played;
    }

    public function playerBySeat(int $seat): ?GamePlayer
    {
        foreach ($this->players as $player) {
            if ($player->seat === $seat) {
                return $player;
            }
        }

        return null;
    }

    public function answerBySeat(int $seat): ?GameAnswer
    {
        foreach ($this->answers as $answer) {
            if ($answer->seat === $seat) {
                return $answer;
            }
        }

        return null;
    }

    /**
     * @return array<string, mixed>
     */
    public function toStorage(): array
    {
        return [
            'number' => $this->number,
            'question_index' => $this->questionIndex,
            'limit_ms' => $this->limitMs,
            'starts_at_ms' => $this->startsAtMs,
            'closes_at_ms' => $this->closesAtMs,
            'next_at_ms' => $this->nextAtMs,
            'questions' => array_map(static fn (GameQuestion $question): array => $question->toStorage(), $this->questions),
            'players' => array_map(static fn (GamePlayer $player): array => $player->toStorage(), $this->players),
            'answers' => array_map(static fn (GameAnswer $answer): array => $answer->toStorage(), $this->answers),
            'reveal' => $this->reveal?->toStorage(),
            'history' => array_map(static fn (GameReveal $reveal): array => $reveal->toStorage(), $this->history),
        ];
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public static function fromStorage(array $data): self
    {
        return new self(
            number: (int) $data['number'],
            questionIndex: (int) $data['question_index'],
            limitMs: (int) $data['limit_ms'],
            startsAtMs: (int) $data['starts_at_ms'],
            closesAtMs: (int) $data['closes_at_ms'],
            nextAtMs: is_int($data['next_at_ms']) ? $data['next_at_ms'] : null,
            questions: array_map(static fn (array $question): GameQuestion => GameQuestion::fromStorage($question), array_values((array) $data['questions'])),
            players: array_map(static fn (array $player): GamePlayer => GamePlayer::fromStorage($player), array_values((array) $data['players'])),
            answers: array_map(static fn (array $answer): GameAnswer => GameAnswer::fromStorage($answer), array_values((array) $data['answers'])),
            reveal: is_array($data['reveal'] ?? null) ? GameReveal::fromStorage($data['reveal']) : null,
            // A game stored before this field has none.
            history: array_map(static fn (array $reveal): GameReveal => GameReveal::fromStorage($reveal), (array) ($data['history'] ?? [])),
        );
    }
}
