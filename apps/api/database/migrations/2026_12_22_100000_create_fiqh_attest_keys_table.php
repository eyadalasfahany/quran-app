<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * App Attest device keys for the fiqh assistant (ADR 0133). Only the key id, its public key and the last counter: no
 * address, user agent, question or push token. Base64 is case sensitive, so key_id compares in a binary collation.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('fiqh_attest_keys', function (Blueprint $table): void {
            $table->id();
            $table->string('key_id', 64)->collation('utf8mb4_bin')->unique();
            $table->text('public_key');
            $table->unsignedInteger('counter')->default(0);
            $table->dateTime('created_at', 6)->nullable();
            $table->dateTime('updated_at', 6)->nullable();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('fiqh_attest_keys');
    }
};
