<?php

declare(strict_types=1);

namespace App\Domains\Identity\Console;

use App\Models\User;
use Illuminate\Console\Command;

/**
 * Creates the admin panel account, or resets its password and two-step login (ADR 0103). This is the only way to make an
 * admin and the recovery path when the authenticator app is lost: there is no sign-up and no email password reset.
 */
final class CreateAdminCommand extends Command
{
    private const int MIN_PASSWORD_LENGTH = 12;

    protected $signature = 'taybah:admin {email : The admin\'s email; it must also be listed in ADMIN_EMAILS}';

    protected $description = 'Create the admin panel account, or reset its password and clear its two-step login.';

    public function handle(): int
    {
        $email = mb_strtolower(trim((string) $this->argument('email')));

        if (filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
            $this->error('That is not a valid email address.');

            return self::FAILURE;
        }

        $password = (string) $this->secret('Password');

        if (mb_strlen($password) < self::MIN_PASSWORD_LENGTH) {
            $this->error('The password must be at least '.self::MIN_PASSWORD_LENGTH.' characters.');

            return self::FAILURE;
        }

        $user = User::query()->firstOrNew(['email' => $email]);
        $existed = $user->exists;

        $user->name = $user->name ?? $email;
        $user->password = $password;
        $user->app_authentication_secret = null;
        $user->app_authentication_recovery_codes = null;
        $user->save();

        $this->info($existed
            ? "Reset the password and two-step login of {$email}. Two-step login is set up again at the next sign-in."
            : "Created the admin {$email}. Two-step login is set up at the first sign-in.");

        if (! in_array($email, (array) config('admin.emails', []), true)) {
            $this->warn("{$email} is not in ADMIN_EMAILS yet; add it there or the panel stays closed to this account.");
        }

        return self::SUCCESS;
    }
}
