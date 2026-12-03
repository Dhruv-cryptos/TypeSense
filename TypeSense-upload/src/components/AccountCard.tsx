import { Cloud, CloudOff, LogIn, LogOut, RefreshCw } from 'lucide-react';
import { relativeDate } from '../lib/format';
import { useApp } from '../state/AppStore';
import { Badge, Button, Card, CardHeader, cx } from './ui';

export function AccountCard() {
  const { cloud, attempts, signIn, signOut, syncNow } = useApp();

  if (!cloud.enabled) {
    return (
      <Card className="p-5 sm:p-6">
        <CardHeader title="Cloud sync" subtitle="Not configured" icon={CloudOff} />
        <p className="text-sm leading-relaxed text-muted">
          Results are saved on this device only. To sync across devices, add <code className="kbd">VITE_SUPABASE_URL</code>,{' '}
          <code className="kbd">VITE_SUPABASE_PUBLISHABLE_KEY</code> and <code className="kbd">VITE_CLERK_PUBLISHABLE_KEY</code> to{' '}
          <code className="kbd">.env.local</code>, then restart the dev server.
        </p>
      </Card>
    );
  }

  if (cloud.user) {
    const statusBadge = {
      local: <Badge>Local</Badge>,
      syncing: <Badge tone="accent">Syncing…</Badge>,
      synced: <Badge tone="success">Synced</Badge>,
      error: <Badge tone="error">Sync error</Badge>,
    }[cloud.status];
    return (
      <Card className="p-5 sm:p-6">
        <CardHeader title="Cloud sync" subtitle="Your results follow you to any device" icon={Cloud} right={statusBadge} />
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="truncate text-sm font-medium">{cloud.user.email}</div>
            <div className="mt-0.5 text-xs text-faint">
              {attempts.length} result{attempts.length === 1 ? '' : 's'} in your account
              {cloud.lastSyncedAt ? ` · synced ${relativeDate(cloud.lastSyncedAt.toISOString())}` : ''}
            </div>
            {cloud.error && <div className="mt-1 text-xs text-error">{cloud.error}</div>}
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              icon={RefreshCw}
              disabled={cloud.status === 'syncing'}
              onClick={() => void syncNow()}
              className={cx(cloud.status === 'syncing' && '[&_svg]:animate-spin')}
            >
              Sync now
            </Button>
            <Button size="sm" variant="ghost" icon={LogOut} onClick={() => void signOut()}>
              Sign out
            </Button>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card className="p-5 sm:p-6">
      <CardHeader title="Cloud sync" subtitle="Sign in to keep your results on every device" icon={Cloud} right={<Badge>This device only</Badge>} />
      {attempts.length > 0 && (
        <p className="mb-4 rounded-xl border border-accent/25 bg-accent/5 px-3 py-2.5 text-xs leading-relaxed text-muted">
          Your {attempts.length} existing result{attempts.length === 1 ? '' : 's'} on this device will be uploaded to your account when you sign in.
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-faint">Sign in with email or a social account. New here? You can create an account from the same window.</p>
        <Button variant="primary" size="sm" icon={LogIn} onClick={signIn}>
          Sign in
        </Button>
      </div>
    </Card>
  );
}
