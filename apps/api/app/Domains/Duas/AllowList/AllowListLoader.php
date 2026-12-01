<?php

declare(strict_types=1);

namespace App\Domains\Duas\AllowList;

use App\Domains\Duas\Exceptions\DuasAllowListException;
use Illuminate\Support\Facades\File;
use JsonException;

/**
 * Reads the reviewed allow-list. It refuses any file that carries text fields (ids and spans only) and does not check the pin.
 */
final class AllowListLoader
{
    /** Text fields are never allowed at any depth (ADR 0105). Keys only; values are never inspected or printed. */
    private const array FORBIDDEN_KEYS = [
        'arabic', 'arabic_text', 'text', 'text_ar', 'text_en', 'english', 'english_text', 'translation', 'hadeeth', 'content',
    ];

    /**
     * @throws DuasAllowListException
     */
    public function load(?string $path = null): AllowList
    {
        $path ??= (string) config('duas.allow_list.path');

        if (! File::isFile($path)) {
            throw new DuasAllowListException('The allow-list file does not exist or is not readable.');
        }

        $bytes = File::get($path);

        try {
            $decoded = json_decode($bytes, true, 512, JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            throw new DuasAllowListException('The allow-list is not valid JSON.');
        }

        if (! is_array($decoded) || ! is_string($decoded['schema'] ?? null) || ! is_string($decoded['reviewed'] ?? null)
            || ! is_array($decoded['items'] ?? null) || ! array_is_list($decoded['items'])) {
            throw new DuasAllowListException('The allow-list has the wrong top-level shape.');
        }

        $this->assertNoForbiddenKeys(array_diff_key($decoded, ['items' => true]), null);

        $items = [];

        foreach ($decoded['items'] as $raw) {
            if (! is_array($raw)) {
                throw new DuasAllowListException('An allow-list item is not an object.');
            }

            $this->assertNoForbiddenKeys($raw, is_string($raw['id'] ?? null) ? $raw['id'] : null);
            $items[] = AllowListItem::fromArray($raw);
        }

        return new AllowList($decoded['schema'], $decoded['reviewed'], $items, hash('sha256', $bytes));
    }

    /**
     * @param  array<mixed>  $node
     *
     * @throws DuasAllowListException
     */
    private function assertNoForbiddenKeys(array $node, ?string $itemId): void
    {
        foreach ($node as $key => $value) {
            if (is_string($key) && in_array($key, self::FORBIDDEN_KEYS, true)) {
                $where = $itemId === null ? 'top level' : 'item '.$itemId;

                throw new DuasAllowListException('forbidden key ['.$key.'] at '.$where);
            }

            if (is_array($value)) {
                $this->assertNoForbiddenKeys($value, $itemId);
            }
        }
    }
}
