import { Redirect } from 'expo-router';

import { isOnboardingComplete } from '@/features/onboarding/onboarding-state';

export default function Index() {
  // The upgrade seed for tab intros runs in app/_layout.tsx at start, not here (ADR 0119 §5).
  if (!isOnboardingComplete()) {
    return <Redirect href="/(onboarding)/language" />;
  }
  return <Redirect href="/(main)/(home)" />;
}
