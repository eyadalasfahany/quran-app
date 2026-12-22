<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('broadcasts', function (Blueprint $table): void {
            $table->id();
            $table->string('title_ar', 80);
            $table->string('title_en', 80);
            $table->string('body_ar', 240);
            $table->string('body_en', 240);
            $table->string('destination', 32);
            $table->string('verse_key', 7)->nullable();
            $table->string('status', 16)->default('draft')->index();
            $table->unsignedInteger('recipients')->default(0);
            $table->unsignedInteger('accepted')->default(0);
            $table->unsignedInteger('failed')->default(0);
            $table->unsignedInteger('removed')->default(0);
            $table->dateTime('sent_at', 6)->nullable();
            $table->timestamps(6);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('broadcasts');
    }
};
