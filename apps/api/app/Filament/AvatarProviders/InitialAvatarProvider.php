<?php

declare(strict_types=1);

namespace App\Filament\AvatarProviders;

use Filament\AvatarProviders\Contracts\AvatarProvider;
use Filament\Facades\Filament;
use Illuminate\Contracts\Auth\Authenticatable;
use Illuminate\Database\Eloquent\Model;

/**
 * The admin's initial in a token circle, drawn locally. Filament's default sends the name to ui-avatars.com; the panel
 * makes no third-party calls (ADR 0103).
 */
final class InitialAvatarProvider implements AvatarProvider
{
    public function get(Model|Authenticatable $record): string
    {
        $initial = mb_strtoupper(mb_substr(trim(Filament::getNameForDefaultAvatar($record)), 0, 1));

        $svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36"><rect width="36" height="36" fill="#efe8d8"/>'
            .'<text x="18" y="23.5" text-anchor="middle" font-family="IBM Plex Sans Arabic, sans-serif" font-size="15" font-weight="600" fill="#13231f">'
            .htmlspecialchars($initial, ENT_XML1).'</text></svg>';

        return 'data:image/svg+xml,'.rawurlencode($svg);
    }
}
