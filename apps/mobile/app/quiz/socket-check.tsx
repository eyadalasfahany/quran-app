import { Redirect } from 'expo-router';

import { quizHref } from '@/features/quiz/routes';
import { SocketCheckScreen } from '@/features/quiz/screens/SocketCheckScreen';

/** Developer-only: outside a development build this route goes back to the quiz. */
export default function SocketCheckRoute() {
  if (!__DEV__) {
    return <Redirect href={quizHref.home} />;
  }
  return <SocketCheckScreen />;
}
