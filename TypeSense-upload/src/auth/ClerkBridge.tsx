import { useAuth, useClerk, useUser } from '@clerk/react';
import { useEffect, useRef } from 'react';
import { useApp } from '../state/AppStore';

/**
 * Connects Clerk (login) to the app store, which uses Supabase as the database.
 * The only place in the app that knows about Clerk — swap this file to change auth providers.
 */
export function ClerkBridge() {
  const { isLoaded, isSignedIn, userId, getToken } = useAuth();
  const { user } = useUser();
  const clerk = useClerk();
  const { connectAuth } = useApp();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const email = user?.primaryEmailAddress?.emailAddress ?? '';

  useEffect(() => {
    if (!isLoaded) return;
    connectAuth({
      user: isSignedIn && userId ? { id: userId, email } : null,
      // Clerk's session token; Supabase verifies it via the Third-Party Auth integration
      getToken: () => getTokenRef.current(),
      openSignIn: () => clerk.openSignIn(),
      signOut: () => clerk.signOut(),
    });
  }, [isLoaded, isSignedIn, userId, email, clerk, connectAuth]);

  useEffect(() => () => connectAuth(null), [connectAuth]);
  return null;
}
