<?php

declare(strict_types=1);

use Illuminate\Console\Command;
use Illuminate\Contracts\Console\Kernel as ConsoleKernelContract;
use Illuminate\Contracts\Foundation\Application;
use Illuminate\Foundation\Console\Kernel as FoundationKernel;

/*
| recitations:setup runs itqan:import --defer-pack after the Way2Quran step, only when the Itqan manifest file exists
| (ADR 0124). The fake steps are the same as SetupRecitationsCommandTest's, which is not edited.
*/

/**
 * Stands in for one real step of recitations:setup so the chain runs without network. Records each call in order.
 */
final class FakeItqanSetupStep extends Command
{
    /**
     * @param  ArrayObject<int, string>  $recordedCalls
     * @param  array<string, int>  $exitCodesByStep  Exit code per step label, e.g. "itqan:import --defer-pack".
     */
    public function __construct(
        string $signature,
        private readonly ArrayObject $recordedCalls,
        private readonly array $exitCodesByStep,
    ) {
        $this->signature = $signature;

        parent::__construct();
    }

    public function handle(): int
    {
        $label = $this->getName();

        foreach ($this->getDefinition()->getOptions() as $name => $option) {
            if ($this->option($name) === true) {
                $label .= ' --'.$name;
            }
        }

        $this->recordedCalls->append($label);

        return $this->exitCodesByStep[$label] ?? Command::SUCCESS;
    }
}

/**
 * Replaces every real step of recitations:setup with a recording fake. Returns the recorder.
 *
 * @param  array<string, int>  $exitCodesByStep
 * @return ArrayObject<int, string>
 */
function fakeItqanSetupSteps(Application $app, array $exitCodesByStep = []): ArrayObject
{
    $recordedCalls = new ArrayObject;
    $kernel = $app->make(ConsoleKernelContract::class);
    assert($kernel instanceof FoundationKernel);

    $kernel->registerCommand(new FakeItqanSetupStep('mp3quran:import {--defer-pack}', $recordedCalls, $exitCodesByStep));
    $kernel->registerCommand(new FakeItqanSetupStep('way2quran:import {--defer-pack}', $recordedCalls, $exitCodesByStep));
    $kernel->registerCommand(new FakeItqanSetupStep('itqan:import {--defer-pack}', $recordedCalls, $exitCodesByStep));
    $kernel->registerCommand(new FakeItqanSetupStep('recitation-timings:import {--defer-pack}', $recordedCalls, $exitCodesByStep));
    $kernel->registerCommand(new FakeItqanSetupStep('content:ensure-packs', $recordedCalls, $exitCodesByStep));

    return $recordedCalls;
}

it('runs itqan:import with --defer-pack between Way2Quran and the timings when the Itqan manifest exists', function (): void {
    $manifest = tempnam(sys_get_temp_dir(), 'itqan-manifest-');
    config([
        'quran.way2quran_manifest_path' => '/nonexistent/way2quran/manifest.json',
        'quran.itqan_manifest_path' => $manifest,
    ]);

    $calls = fakeItqanSetupSteps($this->app);

    $this->artisan('recitations:setup')
        ->assertExitCode(0);

    @unlink($manifest);

    expect($calls->getArrayCopy())->toBe([
        'mp3quran:import --defer-pack',
        'itqan:import --defer-pack',
        'recitation-timings:import --defer-pack',
        'content:ensure-packs',
    ]);
});

it('skips Itqan with a message when the manifest file is missing', function (): void {
    config([
        'quran.way2quran_manifest_path' => '/nonexistent/way2quran/manifest.json',
        'quran.itqan_manifest_path' => '/nonexistent/itqan/manifest.json',
    ]);

    $calls = fakeItqanSetupSteps($this->app);

    $this->artisan('recitations:setup')
        ->expectsOutputToContain('recitations:setup: no Itqan manifest yet; skipped.')
        ->assertExitCode(0);

    expect($calls->getArrayCopy())->not->toContain('itqan:import --defer-pack');
});

it('stops before recitation-timings:import when itqan:import fails', function (): void {
    $manifest = tempnam(sys_get_temp_dir(), 'itqan-manifest-');
    config([
        'quran.way2quran_manifest_path' => '/nonexistent/way2quran/manifest.json',
        'quran.itqan_manifest_path' => $manifest,
    ]);

    $calls = fakeItqanSetupSteps($this->app, ['itqan:import --defer-pack' => Command::FAILURE]);

    $this->artisan('recitations:setup')
        ->expectsOutputToContain('recitations:setup failed at itqan:import.')
        ->assertExitCode(1);

    @unlink($manifest);

    expect($calls->getArrayCopy())->toBe([
        'mp3quran:import --defer-pack',
        'itqan:import --defer-pack',
    ]);
});
