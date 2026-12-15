import { Redirect } from 'expo-router';

import { isOnboardingComplete } from '@/features/onboarding/onboarding-state';
import { seedTabIntrosForUpgrade } from '@/features/onboarding/tab-intro-state';

export default function Index() {
  // Idempotent: it writes only while the seen key is absent, so it runs once per install (ADR 0119).
  seedTabIntrosForUpgrade();
  if (!isOnboardingComplete()) {
    return <Redirect href="/(onboarding)/language" />;
  }
  return <Redirect href="/(main)/(home)" />;
}
