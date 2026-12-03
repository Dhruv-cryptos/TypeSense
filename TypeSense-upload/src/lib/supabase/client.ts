import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { PUBLIC_KEYS } from '../../config/publicKeys';

// Supabase is used as the database only. Login is handled by Clerk; every request
// carries the Clerk session token, which Supabase verifies (Third-Party Auth) and
// exposes to Row Level Security as auth.jwt().
//
// Only the project URL and the *publishable* key belong in the browser.
// Never put the secret key in VITE_* variables — they are bundled into public JS.
const url = import.meta.env.VITE_SUPABASE_URL || PUBLIC_KEYS.supabaseUrl;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || PUBLIC_KEYS.supabasePublishableKey;

if (key.startsWith('sb_secret_')) {
  throw new Error('VITE_SUPABASE_PUBLISHABLE_KEY contains a SECRET key. Use the publishable key (sb_publishable_…) instead.');
}

type TokenGetter = () => Promise<string | null>;
let getToken: TokenGetter | null = null;

/** Called by the auth bridge whenever the signed-in user changes. */
export function setSupabaseTokenGetter(fn: TokenGetter | null): void {
  getToken = fn;
}

/** null when Supabase isn't configured — the app then runs local-only. */
export const supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, {
        accessToken: async () => (getToken ? await getToken() : null),
      })
    : null;
