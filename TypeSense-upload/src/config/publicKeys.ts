// Public, browser-safe keys. These are designed to be shipped to the browser:
// - Supabase publishable key: access is limited by Row Level Security (supabase/schema.sql)
// - Clerk publishable key: identifies your Clerk instance only
// NEVER put a secret key (sb_secret_… / sk_…) in this file or anywhere in the frontend.
// Values in .env.local (VITE_*) override these, e.g. for a production deployment.
export const PUBLIC_KEYS = {
  supabaseUrl: 'https://svktapnsexbjfqqnevyw.supabase.co',
  supabasePublishableKey: 'sb_publishable_LVWH8uuzYZ87LLLhgqeaxA_s9ArIEPN',
  clerkPublishableKey: 'pk_test_Y29tcGxldGUtdG9hZC04MjExLmNsZXJrLmFjY291bnRzLmRldiQ',
};
