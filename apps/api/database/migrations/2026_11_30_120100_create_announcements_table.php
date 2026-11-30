<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * ADR 0103 (Revision 1): «What's new» release notes written in the admin panel, each with 1–6 ordered items. UI copy
 * only; images live on R2 under image_key.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('announcements', function (Blueprint $table): void {
            $table->charset('utf8mb4');
            $table->collation('utf8mb4_0900_ai_ci');
            $table->innoDb();

            $table->id();
            $table->string('title_ar', 80);
            $table->string('title_en', 80);
            $table->string('intro_ar', 160)->nullable();
            $table->string('intro_en', 160)->nullable();
            $table->string('image_key', 120)->nullable();
            $table->boolean('is_published')->default(false);
            $table->dateTime('published_at', 6)->nullable();
            $table->dateTime('starts_at', 6)->nullable();
            $table->dateTime('ends_at', 6)->nullable();
            $table->dateTime('created_at', 6)->nullable();
            $table->dateTime('updated_at', 6)->nullable();

            $table->index(['is_published', 'starts_at']);
        });

        Schema::create('announcement_items', function (Blueprint $table): void {
            $table->charset('utf8mb4');
            $table->collation('utf8mb4_0900_ai_ci');
            $table->innoDb();

            $table->id();
            $table->unsignedBigInteger('announcement_id');
            $table->unsignedSmallInteger('position');
            $table->string('title_ar', 40);
            $table->string('title_en', 40);
            $table->string('body_ar', 120);
            $table->string('body_en', 120);
            $table->string('destination', 32);
            $table->string('verse_key', 7)->nullable();
            $table->dateTime('created_at', 6)->nullable();
            $table->dateTime('updated_at', 6)->nullable();

            $table->foreign('announcement_id')->references('id')->on('announcements')->cascadeOnDelete();
            $table->index(['announcement_id', 'position']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('announcement_items');
        Schema::dropIfExists('announcements');
    }
};
