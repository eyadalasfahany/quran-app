<?php

declare(strict_types=1);

namespace App\Domains\Usage\Http\Requests;

use App\Domains\Usage\Data\DailyReportData;
use App\Domains\Usage\Data\UsageActivityData;
use App\Domains\Usage\Data\UsageBadgesData;
use App\Domains\Usage\Enums\StreakBand;
use App\Domains\Usage\Enums\UsagePlatform;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

final class StoreUsageDailyReportRequest extends FormRequest
{
    /**
     * A real App Attest attestation is up to 32 KB in base64 (the fiqh key request uses the same limit), plus the ids.
     */
    private const int MAX_PROOF_LENGTH = 34000;

    private const int MAX_PASS_LENGTH = 500;

    /** Badge ids a report may list (ADR 0137): at most 500, each at most 64 characters, all distinct. */
    private const int MAX_BADGE_IDS = 500;

    private const int MAX_BADGE_ID_LENGTH = 64;

    /** A report may be for the last 14 days or for tomorrow, on the UTC server clock. */
    private const int DAYS_BACK = 14;

    public function authorize(): bool
    {
        return true;
    }

    /**
     * The body only, never the URL.
     *
     * @return array<string, mixed>
     */
    public function validationData(): array
    {
        return $this->json()->all();
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $today = CarbonImmutable::now('UTC')->startOfDay();
        $count = ['required', 'integer', 'min:0'];

        return [
            'date' => [
                'required',
                'date_format:Y-m-d',
                'after_or_equal:'.$today->subDays(self::DAYS_BACK)->format('Y-m-d'),
                'before_or_equal:'.$today->addDay()->format('Y-m-d'),
            ],
            'platform' => ['required', Rule::enum(UsagePlatform::class)],
            'pages' => $count,
            'ayahs' => $count,
            'reading_minutes' => $count,
            'listening_minutes' => $count,
            'tasbih' => $count,
            'azkar_sessions' => $count,
            'hadith_read' => $count,
            'duas_read' => $count,
            'badges' => ['required', 'array'],
            'badges.bronze' => $count,
            'badges.silver' => $count,
            'badges.gold' => $count,
            'badges.platinum' => $count,
            'streak_band' => ['required', Rule::enum(StreakBand::class)],
            'first_of_week' => ['required', 'boolean'],
            'first_of_month' => ['required', 'boolean'],
            'proof' => ['required', 'string', 'max:'.self::MAX_PROOF_LENGTH],
            'pass' => ['nullable', 'string', 'max:'.self::MAX_PASS_LENGTH],
            'badge_ids' => ['nullable', 'array', 'max:'.self::MAX_BADGE_IDS],
            'badge_ids.*' => ['string', 'max:'.self::MAX_BADGE_ID_LENGTH, 'distinct'],
        ];
    }

    public function toData(): DailyReportData
    {
        $validated = $this->validated();

        return new DailyReportData(
            date: CarbonImmutable::parse((string) $validated['date'], 'UTC')->startOfDay(),
            platform: UsagePlatform::from((string) $validated['platform']),
            activity: new UsageActivityData(
                pages: (int) $validated['pages'],
                ayahs: (int) $validated['ayahs'],
                readingMinutes: (int) $validated['reading_minutes'],
                listeningMinutes: (int) $validated['listening_minutes'],
                tasbih: (int) $validated['tasbih'],
                azkarSessions: (int) $validated['azkar_sessions'],
                hadithRead: (int) $validated['hadith_read'],
                duasRead: (int) $validated['duas_read'],
            ),
            badges: new UsageBadgesData(
                bronze: (int) $validated['badges']['bronze'],
                silver: (int) $validated['badges']['silver'],
                gold: (int) $validated['badges']['gold'],
                platinum: (int) $validated['badges']['platinum'],
            ),
            streakBand: StreakBand::from((string) $validated['streak_band']),
            firstOfWeek: $this->boolean('first_of_week'),
            firstOfMonth: $this->boolean('first_of_month'),
            proof: (string) $validated['proof'],
            pass: isset($validated['pass']) ? (string) $validated['pass'] : null,
            badgeIds: $this->badgeIds(),
        );
    }

    /**
     * The badge ids as sent, sorted, so the signed string and the counting use the same order.
     *
     * @return list<string>
     */
    private function badgeIds(): array
    {
        $ids = array_map(strval(...), (array) ($this->validated()['badge_ids'] ?? []));
        sort($ids, SORT_STRING);

        return $ids;
    }
}
