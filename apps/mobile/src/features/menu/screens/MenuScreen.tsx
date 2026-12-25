import { router, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { ContentColumn, useListenHref, useTabContentBottom, useWidthClass } from '@/core/layout';
import { useTheme } from '@/core/theme';
import { azkarHref } from '@/features/azkar/routes';
import { useHadithHomeEntry } from '@/features/hadith/availability';
import { hadithHref } from '@/features/hadith/routes';
import { useSeerahMenuCard } from '@/features/seerah/availability';
import { quizRoomHref } from '@/features/quiz-rooms/routes';
import { seerahHref } from '@/features/seerah/routes';
import { useDuasAvailable } from '@/features/duas/data/hooks';
import { MosquesMenuCard } from '@/features/mosques/components/MosquesMenuCard';
import { duasHref } from '@/features/duas/routes';
import { MUHASABA_ICON } from '@/features/muhasaba/art';
import { muhasabaHref } from '@/features/muhasaba/routes';
import { useNamesAvailable } from '@/features/names/data/hooks';
import { namesHref } from '@/features/names/routes';
import { useHijriDate } from '@/features/hijri/hooks/useHijriDate';
import { isHijriCalendarAvailable } from '@/features/hijri/data/hijri-date';
import { useMoonMenuPreview } from '@/features/moon/hooks/useMoonMenuPreview';
import { useSibhaState, useSibhaTodayTotal } from '@/features/sibha/data/store';
import { ScreenHeader, SearchButton, Screen, V2ListGroup, V2ListRow } from '@/shared/ui';

import { MenuCalendarCard } from '../components/MenuCalendarCard';
import { MenuContinueCard } from '../components/MenuContinueCard';
import { MenuGrid } from '../components/MenuGrid';
import { MenuGroup } from '../components/MenuGroup';
import { MenuMisbahaCard } from '../components/MenuMisbahaCard';
import { MenuQiblaCard } from '../components/MenuQiblaCard';
import { MenuResumeAzkarCard } from '../components/MenuResumeAzkarCard';
import { useAzkarMenuPreview } from '../hooks/useAzkarMenuPreview';
import { useMenuPreviews } from '../hooks/useMenuPreviews';
import { MENU_ART as ART } from '../menu-art';
import { MENU_ICON as ICON } from '../menu-icons';


/**
 * The القائمة tab (screens/frames/redesign-v2/MenuV3, ADR 0116): the title and its subtitle with the search button, then
 * six titled groups (تابع, التقويم, العبادة, القرآن, المعرفة, التطبيق), each a grid of cards or a list of rows in its
 * tone. The prayer card is not here: Home's hero opens Salah. Azkar entries show only once Azkar content is installed
 * (ADR 0031 §10). Composition only: the previews and availability come from hooks.
 */
export function MenuScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const listenHref = useListenHref();
  // The list ends clear of the tab bar and the mini player, as Home's does (`useTabContentBottom`).
  const bottom = useTabContentBottom();
  const previews = useMenuPreviews();
  const azkar = useAzkarMenuPreview();
  const duasAvailable = useDuasAvailable();
  const hadithEntry = useHadithHomeEntry();
  const seerahCard = useSeerahMenuCard();
  const namesAvailable = useNamesAvailable();
  const hijriDate = useHijriDate();
  const hijriAvailable = isHijriCalendarAvailable();
  const moonPreview = useMoonMenuPreview();
  // Three columns where the window is wide, a landscape phone included (ADR 0036); two on a phone in portrait.
  const columns = useWidthClass() === 'compact' ? 2 : 3;

  const reading = previews.continueReading;
  const resume = azkar.resume;
  const sibhaToday = useSibhaTodayTotal();
  const sibha = useSibhaState();

  return (
    <Screen testID="screen-menu">
      <ContentColumn gutter={theme.space[5]}>
        <ScrollView
          contentContainerStyle={{
            gap: theme.space[6],
            paddingBottom: bottom + theme.space[4],
          }}
          scrollsToTop={false}
          showsVerticalScrollIndicator={false}
          style={{ flex: 1 }}
          testID="menu-scroll"
        >
          <ScreenHeader
            hint={t('menu.subtitle')}
            testID="menu-title"
            title={t('menu.title')}
            trailing={<SearchButton onPress={() => router.push('/search')} testID="menu-search" />}
          />
          <MenuGroup testID="menu-section-continue" title={t('menu.sections.continue')} tone="gold">
            <MenuGrid columns={columns} testID="menu-section-continue-grid">
              {reading ? (
                <MenuContinueCard
                  caption={t('menu.continueReading.caption')}
                  onPress={() => router.push(reading.href)}
                  preview={reading.preview}
                  testID="menu-card-continue-reading"
                  title={reading.title}
                />
              ) : null}
              {resume ? (
                <MenuResumeAzkarCard
                  caption={resume.caption}
                  icon={resume.icon}
                  onPress={() => router.push(resume.href)}
                  preview={resume.preview}
                  progress={resume.progress ?? 0}
                  testID="menu-card-continue-azkar"
                  title={resume.title}
                />
              ) : null}
            </MenuGrid>
            {/* Figma: Qibla and Misbaha share their own row, under the reading and Azkar cards. */}
            <MenuGrid columns={columns} testID="menu-section-continue-tools-grid">
              <MenuQiblaCard
                bearing={previews.qiblaBearing}
                onPress={() => router.push('/salah/qibla' as Href)}
                preview={previews.qiblaPreview}
                testID="menu-card-qibla"
                title={t('menu.qibla.title')}
              />
              <MenuMisbahaCard
                count={sibha.count}
                onPress={() => router.push('/sibha' as Href)}
                preview={t('menu.sibha.today', { count: formatNumber(sibhaToday, locale) })}
                target={sibha.target}
                testID="menu-card-sibha"
                title={t('menu.sibha.title')}
              />
            </MenuGrid>
          </MenuGroup>
          <MenuGroup testID="menu-section-calendar" title={t('menu.sections.calendar')} tone="rose">
            {/* The Hijri half shows only where the platform computes the calendar (ADR 0048). */}
            <MenuCalendarCard
              hijriDate={hijriAvailable ? hijriDate : undefined}
              moonPreview={moonPreview}
              onHijriPress={() => router.push('/hijri' as Href)}
              onMoonPress={() => router.push('/moon' as Href)}
            />
          </MenuGroup>
          <MenuGroup testID="menu-section-worship" title={t('menu.sections.worship')} tone="gold">
            <MosquesMenuCard onPress={() => router.push('/mosques' as Href)} />
            <V2ListGroup testID="menu-section-worship-list">
              <V2ListRow
                icon={MUHASABA_ICON}
                onPress={() => router.push(muhasabaHref.today)}
                subtitle={t('muhasaba.menuSubtitle')}
                testID="menu-card-muhasaba"
                title={t('muhasaba.title')}
                tone="gold"
              />
              {azkar.available ? (
                <V2ListRow
                  icon={ART.azkar}
                  onPress={() => router.push(azkarHref.home)}
                  subtitle={t('menu.azkar.subtitle')}
                  testID="menu-card-azkar"
                  title={t('menu.azkar.title')}
                  tone="gold"
                />
              ) : null}
              {duasAvailable ? (
                <V2ListRow
                  icon={ART.duas}
                  onPress={() => router.push(duasHref.home)}
                  subtitle={t('duas.menu.subtitle')}
                  testID="menu-card-duas"
                  title={t('duas.menu.title')}
                  tone="gold"
                />
              ) : null}
              <V2ListRow
                icon={ART.prayerGuide}
                onPress={() => router.push('/prayer-guide' as Href)}
                subtitle={t('menu.prayerGuide.subtitle')}
                testID="menu-card-prayer-guide"
                title={t('menu.prayerGuide.title')}
                tone="gold"
              />
              <V2ListRow
                icon={ART.hajjGuide}
                onPress={() => router.push('/worship-guide/hajj' as Href)}
                subtitle={t('menu.hajjGuide.subtitle')}
                testID="menu-card-hajj-guide"
                title={t('menu.hajjGuide.title')}
                tone="gold"
              />
              <V2ListRow
                icon={ART.umrahGuide}
                onPress={() => router.push('/worship-guide/umrah' as Href)}
                subtitle={t('menu.umrahGuide.subtitle')}
                testID="menu-card-umrah-guide"
                title={t('menu.umrahGuide.title')}
                tone="gold"
              />
              <V2ListRow
                icon={ICON.siyamGuide}
                onPress={() => router.push('/worship-guide/siyam' as Href)}
                subtitle={t('menu.siyamGuide.subtitle')}
                testID="menu-card-siyam-guide"
                title={t('menu.siyamGuide.title')}
                tone="gold"
              />
              {azkar.available ? (
                <V2ListRow
                  icon={ART.favorites}
                  onPress={() => router.push(azkarHref.favorites)}
                  subtitle={t('menu.favorites.subtitle')}
                  testID="menu-card-azkar-favorites"
                  title={t('menu.favorites.title')}
                  tone="gold"
                />
              ) : null}
              <V2ListRow
                icon={ART.reminders}
                onPress={() => router.push('/reminders' as Href)}
                subtitle={t('menu.reminders.subtitle')}
                testID="menu-card-reminders"
                title={t('menu.reminders.title')}
                tone="gold"
              />
              {/* The zakat calculator (ADR 0125): a gold row in العبادة. */}
              <V2ListRow
                icon={ICON.zakat}
                onPress={() => router.push('/zakat' as Href)}
                subtitle={t('menu.zakat.preview')}
                testID="menu-card-zakat"
                title={t('menu.zakat.title')}
                tone="gold"
              />
              {/* Zakat al-Fitr (ADR 0151): right after the money calculator, shown all year. */}
              <V2ListRow
                icon={ICON.zakatFitr}
                onPress={() => router.push('/zakat-fitr' as Href)}
                subtitle={t('menu.zakatFitr.preview')}
                testID="menu-card-zakat-fitr"
                title={t('menu.zakatFitr.title')}
                tone="gold"
              />
            </V2ListGroup>
          </MenuGroup>
          <MenuGroup testID="menu-section-quran" title={t('menu.sections.quran')} tone="green">
            <V2ListGroup testID="menu-section-quran-list">
              <V2ListRow
                icon={ART.mushaf}
                onPress={() => router.navigate('/(main)/(mushaf)')}
                subtitle={t('menu.mushaf.subtitle')}
                testID="menu-card-mushaf"
                title={t('menu.mushaf.title')}
                tone="green"
              />
              <V2ListRow
                icon={ART.khatma}
                onPress={() => router.push('/khatma' as Href)}
                subtitle={previews.khatmaPreview ?? undefined}
                testID="menu-card-khatma"
                title={t('menu.khatma.title')}
                tone="green"
              />
              <V2ListRow
                icon={ART.listen}
                onPress={() => router.navigate(listenHref)}
                subtitle={t('menu.listen.subtitle')}
                testID="menu-card-listen"
                title={t('menu.listen.title')}
                tone="green"
              />
              <V2ListRow
                icon={ART.myQuran}
                onPress={() => router.navigate('/(main)/(my-quran)')}
                subtitle={t('menu.myQuran.subtitle')}
                testID="menu-card-my-quran"
                title={t('menu.myQuran.title')}
                tone="green"
              />
              {/* The badges and the reading streak (R9): the same screen as the Home chip opens. */}
              <V2ListRow
                icon={ICON.rewards}
                onPress={() => router.push('/rewards' as Href)}
                testID="menu-card-rewards"
                title={t('rewards.screen.menu')}
                tone="green"
              />
              {/* «اختبر معلوماتك» (ADR 0140): always listed, so the quiz can be downloaded from here too. */}
              <V2ListRow
                icon={ICON.quiz}
                onPress={() => router.push('/quiz' as Href)}
                testID="menu-card-quiz"
                title={t('quiz.menu.title')}
                tone="green"
              />
              {/* The quiz rooms (ADR 0152): needs no pack, so it is always listed. */}
              <V2ListRow
                icon={ICON.quizRooms}
                onPress={() => router.push(quizRoomHref.hub)}
                subtitle={t('quizRooms.home.menuLine')}
                testID="menu-card-quiz-rooms"
                title={t('quizRooms.home.title')}
                tone="green"
              />
            </V2ListGroup>
          </MenuGroup>
          <MenuGroup testID="menu-section-learn" title={t('menu.sections.learn')} tone="blue">
            <V2ListGroup testID="menu-section-learn-list">
              {hadithEntry.menuCard ? (
                <V2ListRow
                  icon={ART.hadith}
                  onPress={() => router.push(hadithHref.home)}
                  subtitle={t('hadith.menu.subtitle')}
                  testID="menu-card-hadith"
                  title={t('hadith.menu.title')}
                  tone="blue"
                />
              ) : null}
              {namesAvailable ? (
                <V2ListRow
                  icon={ICON.names}
                  onPress={() => router.push(namesHref.home)}
                  subtitle={t('names.menu.subtitle')}
                  testID="menu-card-names"
                  title={t('names.menu.title')}
                  tone="blue"
                />
              ) : null}
              {seerahCard ? (
                <V2ListRow
                  icon={ART.seerah}
                  onPress={() => router.push(seerahHref.home)}
                  subtitle={t('seerah.menu.subtitle')}
                  testID="menu-card-seerah"
                  title={t('seerah.menu.title')}
                  tone="blue"
                />
              ) : null}
              <V2ListRow
                icon={ART.discover}
                onPress={() => router.push('/discover' as Href)}
                subtitle={t('menu.discover.subtitle')}
                testID="menu-card-discover"
                title={t('menu.discover.title')}
                tone="blue"
              />
            </V2ListGroup>
          </MenuGroup>
          <MenuGroup testID="menu-section-app" title={t('menu.sections.app')} tone="neutral">
            <V2ListGroup testID="menu-section-app-list">
              <V2ListRow
                icon={ART.settings}
                onPress={() => router.push('/settings')}
                subtitle={t('menu.settings.subtitle')}
                testID="menu-card-settings"
                title={t('menu.settings.title')}
                tone="neutral"
              />
              <V2ListRow
                icon={ART.sources}
                onPress={() => router.push('/settings/sources')}
                subtitle={t('menu.sources.subtitle')}
                testID="menu-card-sources"
                title={t('menu.sources.title')}
                tone="neutral"
              />
            </V2ListGroup>
          </MenuGroup>
        </ScrollView>
      </ContentColumn>
    </Screen>
  );
}
