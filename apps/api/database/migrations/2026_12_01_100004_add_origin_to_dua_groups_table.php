<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// ADR 0105 (plan docs/plans/duas-v2.md, step 6). origin null = HadeethEnc category (every existing row, no backfill).
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('dua_groups', function (Blueprint $table): void {
            $table->string('origin', 16)->nullable()->after('position');
            $table->string('source_key', 96)->nullable()->after('origin');
            $table->unsignedInteger('parent_id')->nullable()->after('source_key');
            $table->index(['resource_id', 'origin', 'position'], 'dua_groups_origin_index');
        });
    }

    public function down(): void
    {
        Schema::table('dua_groups', function (Blueprint $table): void {
            $table->dropIndex('dua_groups_origin_index');
            $table->dropColumn(['origin', 'source_key', 'parent_id']);
        });
    }
};
