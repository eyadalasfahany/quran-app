<?php

declare(strict_types=1);

namespace App\Providers\Filament;

use App\Domains\Announcements\Http\Controllers\AnnouncementImagePreviewController;
use App\Filament\AvatarProviders\InitialAvatarProvider;
use App\Filament\Pages\Auth\Login;
use App\Filament\Widgets\BadgesEarnedWidget;
use App\Filament\Widgets\BadgeTiersChart;
use App\Filament\Widgets\PushReachWidget;
use App\Filament\Widgets\ReadersOverviewWidget;
use App\Filament\Widgets\ReadingTotalsChart;
use App\Filament\Widgets\StreakBandsChart;
use App\Support\Http\Middleware\NoIndex;
use App\Support\Http\Middleware\UseEnglishLocale;
use Filament\Auth\MultiFactor\App\AppAuthentication;
use Filament\Enums\UserMenuPosition;
use Filament\FontProviders\LocalFontProvider;
use Filament\Http\Middleware\Authenticate;
use Filament\Http\Middleware\AuthenticateSession;
use Filament\Http\Middleware\DisableBladeIconComponents;
use Filament\Http\Middleware\DispatchServingFilamentEvent;
use Filament\Pages\Dashboard;
use Filament\Panel;
use Filament\PanelProvider;
use Filament\Support\Assets\Css;
use Filament\Support\Colors\Color;
use Filament\Support\Facades\FilamentAsset;
use Illuminate\Cookie\Middleware\AddQueuedCookiesToResponse;
use Illuminate\Cookie\Middleware\EncryptCookies;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Routing\Middleware\SubstituteBindings;
use Illuminate\Session\Middleware\StartSession;
use Illuminate\Support\Facades\Route;
use Illuminate\View\Middleware\ShareErrorsFromSession;
use Leandrocfe\FilamentApexCharts\FilamentApexChartsPlugin;

/**
 * The Taybah admin panel at /admin (ADR 0103): English, one admin from ADMIN_EMAILS, two-step login required.
 * Asset URLs are closures so they follow each request's scheme and host behind Railway's proxy.
 * Themed without a Vite build: token colours and font here, the rest in resources/css/admin.css.
 */
final class AdminPanelProvider extends PanelProvider
{
    public function boot(): void
    {
        FilamentAsset::register([
            Css::make('taybah-admin', resource_path('css/admin.css')),
        ]);
    }

    public function panel(Panel $panel): Panel
    {
        return $panel
            ->default()
            ->id('admin')
            ->path('admin')
            ->login(Login::class)
            ->topbar(false)
            ->userMenu(position: UserMenuPosition::Sidebar)
            ->brandName('Taybah')
            ->brandLogo(static fn (): string => asset('images/admin-logo.svg'))
            ->darkModeBrandLogo(static fn (): string => asset('images/admin-logo-dark.svg'))
            ->brandLogoHeight('6rem')
            ->sidebarWidth('300px')
            ->defaultAvatarProvider(InitialAvatarProvider::class)
            ->colors([
                'primary' => Color::hex('#1f4d40'),
                'warning' => Color::hex('#a07c33'),
                'danger' => Color::hex('#a3392b'),
                'gray' => Color::Stone,
            ])
            ->font('IBM Plex Sans Arabic', url: static fn (): string => asset('fonts/IBMPlexSansArabic/font.css'), provider: LocalFontProvider::class)
            ->darkMode()
            ->multiFactorAuthentication([
                AppAuthentication::make()->recoverable(),
            ], isRequired: true)
            ->discoverResources(in: app_path('Filament/Resources'), for: 'App\Filament\Resources')
            ->pages([
                Dashboard::class,
            ])
            ->plugins([
                FilamentApexChartsPlugin::make(),
            ])
            ->widgets([
                PushReachWidget::class,
                ReadersOverviewWidget::class,
                ReadingTotalsChart::class,
                StreakBandsChart::class,
                BadgeTiersChart::class,
                BadgesEarnedWidget::class,
            ])
            ->middleware([
                NoIndex::class,
                EncryptCookies::class,
                AddQueuedCookiesToResponse::class,
                StartSession::class,
                AuthenticateSession::class,
                ShareErrorsFromSession::class,
                PreventRequestForgery::class,
                SubstituteBindings::class,
                DisableBladeIconComponents::class,
                DispatchServingFilamentEvent::class,
            ])
            ->middleware([
                UseEnglishLocale::class,
            ], isPersistent: true)
            ->authMiddleware([
                Authenticate::class,
            ])
            ->authenticatedRoutes(static function (): void {
                Route::get('announcement-images/{hash}', AnnouncementImagePreviewController::class)
                    ->where('hash', '[0-9a-f]{64}')
                    ->name('announcement-image');
            });
    }
}
