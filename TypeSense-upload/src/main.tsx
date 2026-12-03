import { ClerkProvider } from '@clerk/react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { PUBLIC_KEYS } from './config/publicKeys';
import { ClerkBridge } from './auth/ClerkBridge';
import './index.css';
import { readPreferencesSync } from './lib/storage/localStorage';
import { AppStoreProvider } from './state/AppStore';

// Apply the saved theme before first paint to avoid a flash.
document.documentElement.className = `theme-${readPreferencesSync().theme}`;

const clerkKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY || PUBLIC_KEYS.clerkPublishableKey;
if (clerkKey.startsWith('sk_')) throw new Error('A Clerk SECRET key was configured. Use the publishable key (pk_…).');

const app = (
  <AppStoreProvider>
    <App />
    {clerkKey && <ClerkBridge />}
  </AppStoreProvider>
);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {clerkKey ? (
      <ClerkProvider publishableKey={clerkKey} afterSignOutUrl={window.location.pathname} appearance={{ variables: { colorPrimary: '#8b5cf6' } }}>
        {app}
      </ClerkProvider>
    ) : (
      app
    )}
  </StrictMode>,
);
