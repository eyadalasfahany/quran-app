<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Domains\Duas\Models\DuaKeyAlias;
use Database\Factories\Concerns\CreatesDuasResource;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<DuaKeyAlias>
 */
class DuaKeyAliasFactory extends Factory
{
    use CreatesDuasResource;

    protected $model = DuaKeyAlias::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'resource_id' => fn (): int => $this->duasResourceId(),
            'old_key' => 'FIXTURE old key '.fake()->unique()->numerify('####'),
            'new_key' => 'FIXTURE new key '.fake()->numerify('####'),
        ];
    }
}
