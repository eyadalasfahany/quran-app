<?php

declare(strict_types=1);

namespace App\Domains\Duas\Console;

use App\Domains\Duas\AllowList\AllowListIssue;
use App\Domains\Duas\AllowList\AllowListLoader;
use App\Domains\Duas\AllowList\AllowListValidator;
use App\Domains\Duas\Exceptions\DuasAllowListException;
use Illuminate\Console\Command;

/**
 * Reports, per item, whether the reviewed allow-list can ship. Prints ids, codes and counts only; writes nothing.
 */
final class ValidateAllowListCommand extends Command
{
    protected $signature = 'duas:v2-validate
        {--path= : allow-list file (default config duas.allow_list.path)}
        {--hadeethenc-date= : HadeethEnc snapshot date to check against (default config duas.hadeethenc.snapshot_date)}
        {--json : print the report as JSON}';

    protected $description = 'Validate the reviewed Duas allow-list (ADR 0105). Ids, spans and hashes only; writes nothing.';

    public function handle(AllowListLoader $loader, AllowListValidator $validator): int
    {
        $path = (string) $this->option('path');
        $date = (string) $this->option('hadeethenc-date');

        try {
            $list = $loader->load($path === '' ? null : $path);
        } catch (DuasAllowListException $exception) {
            $this->error($exception->getMessage());

            return self::FAILURE;
        }

        $report = $validator->validate($list, $date === '' ? null : $date);

        if ($this->option('json')) {
            $this->line((string) json_encode([
                'sha256' => $report->sha256,
                'passed' => $report->passed(),
                'counts' => $report->counts,
                'issues' => array_map(static fn (AllowListIssue $issue): array => [
                    'severity' => $issue->severity,
                    'code' => $issue->code,
                    'id' => $issue->id,
                ], $report->issues),
            ], JSON_PRETTY_PRINT | JSON_THROW_ON_ERROR));

            return $report->passed() ? self::SUCCESS : self::FAILURE;
        }

        $this->table(['count', 'value'], array_map(
            static fn (string $key, int $value): array => [$key, (string) $value],
            array_keys($report->counts),
            array_values($report->counts),
        ));

        foreach ($report->issues as $issue) {
            $this->line($issue->severity.' '.$issue->code.' '.($issue->id ?? '-'));
        }

        $this->line($report->passed() ? 'passed' : 'failed');

        return $report->passed() ? self::SUCCESS : self::FAILURE;
    }
}
