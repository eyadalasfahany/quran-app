<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Expo push tokens of the phones that agreed to «أخبار طيبة» (ADR 0134). Only the token, platform, language and
 * last-seen date: no account, address or activity. Tokens are case sensitive, so the token compares in a binary collation.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('push_subscriptions', function (Blueprint $table): void {
            $table->id();
            $table->string('token', 255)->charset('ascii')->collation('ascii_bin')->unique();
            $table->string('platform', 16);
            $table->string('locale', 8);
            $table->dateTime('last_seen_at', 6)->index();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('push_subscriptions');
    }
};
