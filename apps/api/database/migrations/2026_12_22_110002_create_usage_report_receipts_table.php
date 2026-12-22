<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Receipts that stop a retried report from counting twice (ADR 0137). The receipt is a keyed hash of the day, the
 * platform and the install id: the day is inside it, so two days of one phone cannot be linked. Pruned after expiry.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('usage_report_receipts', function (Blueprint $table): void {
            $table->char('receipt', 64)->primary();
            $table->dateTime('expires_at', 6)->index();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('usage_report_receipts');
    }
};
