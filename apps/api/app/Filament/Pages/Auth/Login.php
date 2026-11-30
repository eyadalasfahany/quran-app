<?php

declare(strict_types=1);

namespace App\Filament\Pages\Auth;

use Filament\Auth\Pages\Login as BaseLogin;
use Filament\Forms\Components\TextInput;
use Filament\Schemas\Schema;

/**
 * The admin sign-in, with the AdminLogin frame's copy (ADR 0103): email and password, then the authenticator code.
 * No "remember me": the session ends with the browser.
 */
final class Login extends BaseLogin
{
    public function form(Schema $schema): Schema
    {
        return $schema->components([
            TextInput::make('email')
                ->label('Email')
                ->email()
                ->required()
                ->autocomplete()
                ->autofocus(),
            $this->getPasswordFormComponent(),
        ]);
    }

    public function getHeading(): string
    {
        return filled($this->userUndertakingMultiFactorAuthentication) ? 'Two-step verification' : 'Sign in';
    }

    public function getSubheading(): string
    {
        return filled($this->userUndertakingMultiFactorAuthentication)
            ? 'Enter the 6-digit code from your authenticator app.'
            : 'Use the admin email and password.';
    }
}
