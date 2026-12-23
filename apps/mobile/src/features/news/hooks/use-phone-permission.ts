import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { readPhonePermission, type PhonePermission } from '../permission';

/** The phone's permission, read now and again on each return to the foreground. Null until the first read settles. */
export function usePhonePermission(): PhonePermission | null {
  const [permission, setPermission] = useState<PhonePermission | null>(null);
  useEffect(() => {
    let active = true;
    const read = () => {
      readPhonePermission().then(
        (next) => {
          if (active) setPermission(next);
        },
        () => {
          if (active) setPermission(null);
        },
      );
    };
    read();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') read();
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);
  return permission;
}
