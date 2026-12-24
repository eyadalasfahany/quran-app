<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms;

use App\Domains\QuizRooms\Console\QuizSocketTestCommand;
use App\Domains\QuizRooms\Console\RunRoomsClockCommand;
use App\Domains\QuizRooms\Contracts\RoomClock;
use App\Domains\QuizRooms\Contracts\RoomSocket;
use App\Domains\QuizRooms\Data\RoomTimings;
use App\Domains\QuizRooms\Repositories\Contracts\ChallengeRepository;
use App\Domains\QuizRooms\Repositories\Contracts\QuestionPoolRepository;
use App\Domains\QuizRooms\Repositories\Contracts\RoomRepository;
use App\Domains\QuizRooms\Repositories\Eloquent\EloquentQuestionPoolRepository;
use App\Domains\QuizRooms\Repositories\Redis\RedisChallengeRepository;
use App\Domains\QuizRooms\Repositories\Redis\RedisRoomRepository;
use App\Domains\QuizRooms\Services\ChallengeEngine;
use App\Domains\QuizRooms\Services\ChallengeService;
use App\Domains\QuizRooms\Services\QuizPreviewService;
use App\Domains\QuizRooms\Services\QuizRoomClock;
use App\Domains\QuizRooms\Services\QuizRoomService;
use App\Domains\QuizRooms\Services\QuizTargets;
use App\Domains\QuizRooms\Services\RoomBroadcaster;
use App\Domains\QuizRooms\Services\RoomEngine;
use App\Domains\QuizRooms\Services\RoomQuestionSelector;
use App\Domains\QuizRooms\Support\IdleSocketSweep;
use App\Domains\QuizRooms\Support\PusherRoomSocket;
use App\Domains\QuizRooms\Support\ReverbKeys;
use App\Domains\QuizRooms\Support\RoomCodeAttempts;
use App\Domains\QuizRooms\Support\SocketErrorLogger;
use App\Domains\QuizRooms\Support\SocketRateLimitCleanup;
use App\Domains\QuizRooms\Support\SystemRoomClock;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Console\Events\CommandStarting;
use Illuminate\Contracts\Foundation\Application;
use Illuminate\Contracts\Redis\Factory as RedisFactory;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\ServiceProvider;
use Laravel\Reverb\Contracts\Logger;
use React\EventLoop\Loop;

/**
 * Quiz rooms over WebSocket (ADR 0152): the bindings of the room domain, its limiters and routes, the clock and socket
 * commands, and the logging and startup checks of reverb:start.
 */
final class QuizRoomsServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->bind(RoomRepository::class, fn (Application $app): RoomRepository => new RedisRoomRepository(
            redis: $app->make(RedisFactory::class),
            connection: (string) config('quiz_rooms.redis_connection', 'default'),
            ttlMs: (int) config('quiz_rooms.room_ttl_ms'),
            conflictAttempts: (int) config('quiz_rooms.conflict.attempts'),
            conflictSleepMinUs: (int) config('quiz_rooms.conflict.sleep_min_us'),
            conflictSleepMaxUs: (int) config('quiz_rooms.conflict.sleep_max_us'),
            publicScan: (int) config('quiz_rooms.public_list_scan'),
        ));

        $this->app->bind(ChallengeRepository::class, fn (Application $app): ChallengeRepository => new RedisChallengeRepository(
            redis: $app->make(RedisFactory::class),
            connection: (string) config('quiz_rooms.redis_connection', 'default'),
            clock: $app->make(RoomClock::class),
            ttlMs: (int) config('quiz_rooms.challenges.ttl_ms'),
            conflictAttempts: (int) config('quiz_rooms.conflict.attempts'),
            conflictSleepMinUs: (int) config('quiz_rooms.conflict.sleep_min_us'),
            conflictSleepMaxUs: (int) config('quiz_rooms.conflict.sleep_max_us'),
        ));

        $this->app->bind(QuestionPoolRepository::class, EloquentQuestionPoolRepository::class);
        $this->app->bind(RoomClock::class, SystemRoomClock::class);
        $this->app->bind(RoomSocket::class, PusherRoomSocket::class);

        $this->app->bind(RoomEngine::class, fn (): RoomEngine => new RoomEngine(
            timings: $this->timings(),
            selector: new RoomQuestionSelector,
        ));

        $this->app->bind(ChallengeEngine::class, fn (): ChallengeEngine => new ChallengeEngine($this->timings()));

        $this->app->bind(QuizTargets::class, fn (Application $app): QuizTargets => new QuizTargets(
            rooms: $app->make(RoomRepository::class),
            challenges: $app->make(ChallengeRepository::class),
            codeAttempts: $app->make(RoomCodeAttempts::class),
        ));

        $this->app->bind(RoomCodeAttempts::class, fn (): RoomCodeAttempts => new RoomCodeAttempts(
            perAddress: (int) config('quiz_rooms.limits.wrong_codes.per_address'),
            everyone: (int) config('quiz_rooms.limits.wrong_codes.everyone'),
            windowSeconds: (int) config('quiz_rooms.limits.wrong_codes.window_seconds'),
        ));

        $this->app->bind(QuizRoomService::class, fn (Application $app): QuizRoomService => new QuizRoomService(
            rooms: $app->make(RoomRepository::class),
            engine: $app->make(RoomEngine::class),
            clock: $app->make(RoomClock::class),
            broadcaster: $app->make(RoomBroadcaster::class),
            targets: $app->make(QuizTargets::class),
            maxOpenRooms: (int) config('quiz_rooms.max_open_rooms'),
            codeAttemptLimit: (int) config('quiz_rooms.code_attempts'),
            publicListLimit: (int) config('quiz_rooms.public_list_limit'),
        ));

        $this->app->bind(ChallengeService::class, fn (Application $app): ChallengeService => new ChallengeService(
            challenges: $app->make(ChallengeRepository::class),
            engine: $app->make(ChallengeEngine::class),
            clock: $app->make(RoomClock::class),
            pool: $app->make(QuestionPoolRepository::class),
            selector: new RoomQuestionSelector,
            targets: $app->make(QuizTargets::class),
            maxOpen: (int) config('quiz_rooms.challenges.max_open'),
            ttlMs: (int) config('quiz_rooms.challenges.ttl_ms'),
            questionCount: (int) config('quiz_rooms.challenges.question_count'),
            seconds: (int) config('quiz_rooms.challenges.seconds'),
            playerLimit: (int) config('quiz_rooms.challenges.player_limit'),
            codeAttempts: (int) config('quiz_rooms.code_attempts'),
        ));

        $this->app->bind(QuizPreviewService::class, fn (Application $app): QuizPreviewService => new QuizPreviewService(
            rooms: $app->make(QuizRoomService::class),
            roomRepository: $app->make(RoomRepository::class),
            challenges: $app->make(ChallengeRepository::class),
            engine: $app->make(ChallengeEngine::class),
            targets: $app->make(QuizTargets::class),
        ));

        $this->app->bind(QuizRoomClock::class, fn (Application $app): QuizRoomClock => new QuizRoomClock(
            rooms: $app->make(RoomRepository::class),
            engine: $app->make(RoomEngine::class),
            clock: $app->make(RoomClock::class),
            broadcaster: $app->make(RoomBroadcaster::class),
            socket: $app->make(RoomSocket::class),
            batch: (int) config('quiz_rooms.clock.batch'),
            retryMs: (int) config('quiz_rooms.clock.retry_ms'),
        ));
    }

    public function boot(): void
    {
        $this->commands([
            QuizSocketTestCommand::class,
            RunRoomsClockCommand::class,
        ]);

        // Reverb's package binds a null logger in its register(); this instance is bound later, so it wins.
        $this->app->instance(Logger::class, new SocketErrorLogger);

        Event::listen(CommandStarting::class, static function (CommandStarting $event): void {
            if ($event->command !== 'reverb:start') {
                return;
            }

            $missing = ReverbKeys::missing();

            if ($missing !== []) {
                // Names only: the values are never written to the log.
                Log::error('Quiz socket: reverb:start cannot accept connections, because '.implode(', ', $missing).' is not set.');
            }

            SocketRateLimitCleanup::schedule(Loop::get());
            IdleSocketSweep::schedule(Loop::get());
        });

        $this->registerLimiters();

        Route::middleware('api')
            ->prefix('api/v1')
            ->name('v1.')
            ->group(__DIR__.'/routes.php');
    }

    private function timings(): RoomTimings
    {
        return new RoomTimings(
            startLeadMs: (int) config('quiz_rooms.timings.start_lead_ms'),
            answerEarlyMs: (int) config('quiz_rooms.timings.answer_early_ms'),
            restartLeadMs: (int) config('quiz_rooms.timings.restart_lead_ms'),
            graceMs: (int) config('quiz_rooms.timings.grace_ms'),
            restartAfterMs: (int) config('quiz_rooms.timings.restart_after_ms'),
            revealMs: (int) config('quiz_rooms.timings.reveal_ms'),
            nextLeadMs: (int) config('quiz_rooms.timings.next_lead_ms'),
            presenceWindowMs: (int) config('quiz_rooms.timings.presence_window_ms'),
            presencePollMs: (int) config('quiz_rooms.timings.presence_poll_ms'),
            hostOfflineMs: (int) config('quiz_rooms.timings.host_offline_ms'),
            aloneIdleMs: (int) config('quiz_rooms.timings.alone_idle_ms'),
            hostIdleMs: (int) config('quiz_rooms.timings.host_idle_ms'),
            lastSeenWriteMs: (int) config('quiz_rooms.timings.last_seen_write_ms'),
            nameMaxLength: (int) config('quiz_rooms.timings.name_max_length'),
        );
    }

    private function registerLimiters(): void
    {
        RateLimiter::for('quiz-rooms-create', fn (Request $request): Limit => Limit::perMinutes(
            (int) config('quiz_rooms.limits.create_decay_minutes'),
            (int) config('quiz_rooms.limits.create_per_address'),
        )->by('ip:'.($request->ip() ?? 'unknown')));

        RateLimiter::for('quiz-rooms-lookup', fn (Request $request): Limit => Limit::perMinute(
            (int) config('quiz_rooms.limits.lookup_per_minute'),
        )->by('ip:'.($request->ip() ?? 'unknown')));

        RateLimiter::for('quiz-challenges-create', fn (Request $request): Limit => Limit::perMinutes(
            (int) config('quiz_rooms.limits.create_decay_minutes'),
            (int) config('quiz_rooms.limits.challenge_create_per_address'),
        )->by('ip:'.($request->ip() ?? 'unknown')));

        RateLimiter::for('quiz-rooms-list', fn (Request $request): Limit => Limit::perMinute(
            (int) config('quiz_rooms.limits.list_per_minute'),
        )->by('ip:'.($request->ip() ?? 'unknown')));

        // Keyed by the member's token hash, so a family on one Wi-Fi does not share a limit; an address when no token is sent.
        RateLimiter::for('quiz-room-member', function (Request $request): Limit {
            $token = $request->header('Quiz-Member-Token');
            $key = is_string($token) && $token !== '' ? 'token:'.hash('sha256', $token) : 'ip:'.($request->ip() ?? 'unknown');

            return Limit::perMinute((int) config('quiz_rooms.limits.member_per_minute'))->by($key);
        });
    }
}
