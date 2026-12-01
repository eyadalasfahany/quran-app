<?php

declare(strict_types=1);

namespace App\Domains\Duas\AllowList;

final readonly class AllowListReport
{
    /**
     * @param  list<AllowListIssue>  $issues
     * @param  array<string, int>  $counts
     */
    public function __construct(
        public array $issues,
        public array $counts,
        public string $sha256,
    ) {}

    /**
     * @return list<AllowListIssue>
     */
    public function errors(): array
    {
        return array_values(array_filter($this->issues, static fn (AllowListIssue $issue): bool => $issue->severity === AllowListIssue::ERROR));
    }

    /**
     * @return list<AllowListIssue>
     */
    public function warnings(): array
    {
        return array_values(array_filter($this->issues, static fn (AllowListIssue $issue): bool => $issue->severity === AllowListIssue::WARNING));
    }

    /**
     * @return list<string>
     */
    public function staleIds(): array
    {
        $ids = [];

        foreach ($this->issues as $issue) {
            if (in_array($issue->code, ['stale', 'stale_excerpt'], true) && $issue->id !== null) {
                $ids[$issue->id] = $issue->id;
            }
        }

        return array_values($ids);
    }

    public function passed(): bool
    {
        return $this->errors() === [];
    }
}
