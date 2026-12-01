<?php

declare(strict_types=1);

namespace App\Domains\Duas\AllowList;

final readonly class AllowList
{
    /**
     * @param  list<AllowListItem>  $items
     */
    public function __construct(
        public string $schema,
        public string $reviewed,
        public array $items,
        public string $sha256,
    ) {}

    /**
     * @return list<AllowListItem>
     */
    public function keep(): array
    {
        return array_values(array_filter($this->items, static fn (AllowListItem $item): bool => $item->isKeep()));
    }

    public function byId(string $id): ?AllowListItem
    {
        foreach ($this->items as $item) {
            if ($item->id === $id) {
                return $item;
            }
        }

        return null;
    }
}
