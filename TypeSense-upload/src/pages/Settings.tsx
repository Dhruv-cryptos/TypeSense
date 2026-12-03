import { Database, Gauge, Moon, Palette, RotateCcw, Sun, User, Volume2, VolumeX, Zap } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { AccountCard } from '../components/AccountCard';
import { Button, Card, ConfirmModal, PageHeader, Segmented, cx } from '../components/ui';
import { DIFFICULTY_LABEL } from '../lib/format';
import { playKey } from '../lib/sound';
import { useApp } from '../state/AppStore';
import { DIFFICULTIES, DURATIONS } from '../types';

function Row({ icon: Icon, title, body, control }: { icon: typeof Sun; title: string; body: string; control: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 border-b border-line py-5 last:border-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg border border-line bg-surface text-muted">
          <Icon size={15} />
        </span>
        <div>
          <div className="text-sm font-medium">{title}</div>
          <p className="mt-0.5 max-w-md text-xs leading-relaxed text-faint">{body}</p>
        </div>
      </div>
      <div className="sm:shrink-0">{control}</div>
    </div>
  );
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cx(
        'relative h-6 w-11 rounded-full border transition-colors',
        checked ? 'border-accent/60 bg-accent' : 'border-line-strong bg-surface',
      )}
    >
      <span
        className={cx(
          'absolute top-0.5 size-[18px] rounded-full bg-white shadow transition-transform',
          checked ? 'translate-x-[22px]' : 'translate-x-0.5',
        )}
      />
    </button>
  );
}

export function SettingsPage() {
  const { prefs, updatePrefs, resetAll, attempts, cloud } = useApp();
  const [confirm, setConfirm] = useState(false);

  return (
    <div className="max-w-3xl">
      <PageHeader title="Settings" subtitle={cloud.user ? 'Preferences sync to your account' : 'Preferences are saved on this device'} />

      <AccountCard />

      <div className="label mb-3 mt-8">Preferences</div>
      <Card className="px-5 sm:px-6">
        <Row
          icon={User}
          title="Display name"
          body="Used for the dashboard greeting. Stays on this device."
          control={
            <input
              value={prefs.displayName}
              maxLength={40}
              onChange={(e) => updatePrefs({ displayName: e.target.value })}
              placeholder="Your name"
              aria-label="Display name"
              className="h-9 w-full rounded-xl border border-line bg-surface px-3 text-sm text-fg placeholder:text-faint focus:border-accent/50 focus:outline-none sm:w-56"
            />
          }
        />
        <Row
          icon={Palette}
          title="Theme"
          body="Dark is the default. Midnight uses true black for OLED screens."
          control={
            <Segmented
              label="Theme"
              value={prefs.theme}
              onChange={(theme) => updatePrefs({ theme })}
              options={[
                { value: 'dark', label: 'Dark' },
                { value: 'midnight', label: 'Midnight' },
                { value: 'light', label: 'Light' },
              ]}
            />
          }
        />
        <Row
          icon={Gauge}
          title="Default duration"
          body="Used for quick starts and new practice sessions."
          control={
            <Segmented
              label="Default duration"
              value={prefs.defaultDuration}
              onChange={(defaultDuration) => updatePrefs({ defaultDuration })}
              options={DURATIONS.map((d) => ({ value: d, label: `${d}s` }))}
            />
          }
        />
        <Row
          icon={Moon}
          title="Default difficulty"
          body="Beginner is lowercase prose; Advanced adds numbers, symbols and code."
          control={
            <Segmented
              label="Default difficulty"
              value={prefs.defaultDifficulty}
              onChange={(defaultDifficulty) => updatePrefs({ defaultDifficulty })}
              options={DIFFICULTIES.map((d) => ({ value: d, label: DIFFICULTY_LABEL[d] }))}
            />
          }
        />
        <Row
          icon={prefs.soundEffects ? Volume2 : VolumeX}
          title="Sound effects"
          body="Soft click on each keystroke, a lower tone on errors. Generated in the browser, zero latency."
          control={
            <Toggle
              label="Sound effects"
              checked={prefs.soundEffects}
              onChange={(soundEffects) => {
                updatePrefs({ soundEffects });
                if (soundEffects) playKey('ok');
              }}
            />
          }
        />
        <Row
          icon={Zap}
          title="Motion"
          body="“System” follows your operating system's reduced-motion setting. Typing is never animated in a way that delays input."
          control={
            <Segmented
              label="Motion"
              value={prefs.motion}
              onChange={(motion) => updatePrefs({ motion })}
              options={[
                { value: 'system', label: 'System' },
                { value: 'reduced', label: 'Reduced' },
                { value: 'full', label: 'Full' },
              ]}
            />
          }
        />
      </Card>

      <div className="label mb-3 mt-8">Data</div>
      <Card className="px-5 sm:px-6">
        <Row
          icon={Database}
          title="Reset all data"
          body={`Deletes ${attempts.length} saved attempt${attempts.length === 1 ? '' : 's'}${cloud.user ? ' from this device and your account' : ''} and restores default settings. This can't be undone.`}
          control={
            <Button variant="danger" size="sm" icon={RotateCcw} onClick={() => setConfirm(true)}>
              Reset data
            </Button>
          }
        />
      </Card>

      <ConfirmModal
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Reset all data?"
        body={cloud.user ? "Every saved attempt, all analytics and your settings will be permanently removed from your account and every device." : "Every saved attempt, all analytics and your settings will be permanently removed from this device."}
        confirmLabel="Reset everything"
        onConfirm={resetAll}
      />
    </div>
  );
}
