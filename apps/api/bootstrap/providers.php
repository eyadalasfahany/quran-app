<?php

declare(strict_types=1);

use App\Domains\Announcements\AnnouncementsServiceProvider;
use App\Domains\Azkar\AzkarImportServiceProvider;
use App\Domains\Azkar\AzkarServiceProvider;
use App\Domains\Content\ContentServiceProvider;
use App\Domains\Duas\DuasServiceProvider;
use App\Domains\Feedback\FeedbackServiceProvider;
use App\Domains\Fiqh\FiqhServiceProvider;
use App\Domains\Hadith\HadithImportServiceProvider;
use App\Domains\Hadith\HadithServiceProvider;
use App\Domains\Hadith\HadithSourceServiceProvider;
use App\Domains\Identity\IdentityServiceProvider;
use App\Domains\Mosques\MosquesServiceProvider;
use App\Domains\Mushaf\MushafServiceProvider;
use App\Domains\Names\NamesServiceProvider;
use App\Domains\Notifications\NotificationsServiceProvider;
use App\Domains\PrayerFiqh\PrayerFiqhServiceProvider;
use App\Domains\Quiz\QuizServiceProvider;
use App\Domains\QuizRooms\QuizRoomsServiceProvider;
use App\Domains\Seerah\SeerahServiceProvider;
use App\Domains\Sync\SyncServiceProvider;
use App\Domains\Usage\UsageServiceProvider;
use App\Domains\WordMeanings\WordMeaningsServiceProvider;
use App\Domains\Zakat\ZakatServiceProvider;
use App\Integrations\Dorar\DorarServiceProvider;
use App\Integrations\HadithApiCom\HadithApiComServiceProvider;
use App\Integrations\HadithApiFawaz\HadithApiFawazServiceProvider;
use App\Integrations\MetalPrices\MetalPricesServiceProvider;
use App\Integrations\QuranFoundation\QuranFoundationServiceProvider;
use App\Providers\AppServiceProvider;
use App\Providers\Filament\AdminPanelProvider;
use App\Providers\HorizonServiceProvider;

return [
    AppServiceProvider::class,
    HorizonServiceProvider::class,
    SyncServiceProvider::class,
    ContentServiceProvider::class,
    QuranFoundationServiceProvider::class,
    DorarServiceProvider::class,
    MetalPricesServiceProvider::class,
    AzkarServiceProvider::class,
    AzkarImportServiceProvider::class,
    DuasServiceProvider::class,
    NamesServiceProvider::class,
    NotificationsServiceProvider::class,
    PrayerFiqhServiceProvider::class,
    WordMeaningsServiceProvider::class,
    QuizServiceProvider::class,
    QuizRoomsServiceProvider::class,
    FeedbackServiceProvider::class,
    FiqhServiceProvider::class,
    HadithApiFawazServiceProvider::class,
    HadithSourceServiceProvider::class,
    HadithApiComServiceProvider::class,
    HadithImportServiceProvider::class,
    HadithServiceProvider::class,
    SeerahServiceProvider::class,
    MosquesServiceProvider::class,
    MushafServiceProvider::class,
    ZakatServiceProvider::class,
    IdentityServiceProvider::class,
    AnnouncementsServiceProvider::class,
    UsageServiceProvider::class,
    AdminPanelProvider::class,
];
