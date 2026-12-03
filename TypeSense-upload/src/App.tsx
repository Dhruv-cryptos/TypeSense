import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { Shell } from './components/Layout';
import { Toaster } from './components/ui';
import { AnalyticsPage } from './pages/Analytics';
import { DashboardPage } from './pages/Dashboard';
import { HistoryPage } from './pages/History';
import { PracticePage } from './pages/Practice';
import { ResultsPage } from './pages/Results';
import { SettingsPage } from './pages/Settings';
import { useApp } from './state/AppStore';
import { useRoute, type Route } from './state/router';

function Page({ route }: { route: Route }) {
  switch (route.name) {
    case 'practice':
      return <PracticePage route={route} />;
    case 'results':
      return <ResultsPage id={route.param} />;
    case 'analytics':
      return <AnalyticsPage />;
    case 'history':
      return <HistoryPage />;
    case 'settings':
      return <SettingsPage />;
    default:
      return <DashboardPage />;
  }
}

export default function App() {
  const route = useRoute();
  const { prefs } = useApp();
  const reducedMotion = prefs.motion === 'reduced' ? 'always' : prefs.motion === 'full' ? 'never' : 'user';

  return (
    <MotionConfig reducedMotion={reducedMotion}>
      <Shell route={route.name}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={route.name + (route.param ?? '')}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <Page route={route} />
          </motion.div>
        </AnimatePresence>
      </Shell>
      <Toaster />
    </MotionConfig>
  );
}
