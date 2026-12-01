<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/*
 * ADR 0105 (developer, 1 Dec 2026): a Hisn morning-and-evening dua sits under both «الصباح» and «المساء», so one target may
 * link to several topics. The unique key gains topic_id. No row changes; the device table has no such unique index.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('dua_topic_links', function (Blueprint $table): void {
            // Added first: the resource_id foreign key needs an index starting with resource_id at every step.
            $table->unique(['resource_id', 'topic_id', 'target_kind', 'target_key'], 'dua_topic_links_topic_target_unique');
        });

        Schema::table('dua_topic_links', function (Blueprint $table): void {
            $table->dropUnique('dua_topic_links_target_unique');
        });
    }

    public function down(): void
    {
        Schema::table('dua_topic_links', function (Blueprint $table): void {
            $table->unique(['resource_id', 'target_kind', 'target_key'], 'dua_topic_links_target_unique');
        });

        Schema::table('dua_topic_links', function (Blueprint $table): void {
            $table->dropUnique('dua_topic_links_topic_target_unique');
        });
    }
};
