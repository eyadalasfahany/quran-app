// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { Stack } from 'expo-router';

// The fiqh preview's stack (ADR 0106). The tab is a root with no push, so the stack only keeps the route registered.
export default function FiqhLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
