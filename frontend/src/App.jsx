import { useCallback, useState } from 'react';
import AccessGate from './components/layout/AccessGate.jsx';
import AppShell from './components/layout/AppShell.jsx';
import { useHashRoute } from './hooks/useHashRoute.js';
import RecruiterView from './pages/RecruiterView.jsx';
import EmployeeView from './pages/EmployeeView.jsx';
import { useConnection } from './services/connection.js';

const ROUTES = ['recruiter', 'employee'];

export default function App() {
  const route = useHashRoute(ROUTES);
  const { accessDenied } = useConnection();
  const [opened, setOpened] = useState(false);
  const open = useCallback(() => setOpened(true), []);
  const locked = !opened || accessDenied;
  // Both stay mounted once opened, so neither switching nor a changed access code loses a
  // form, a conversation or a pending request.
  return (
    <AppShell route={route} showNavigation={!locked}>
      {locked && <AccessGate onOpen={open} />}
      {opened && (
        <>
          <div hidden={locked || route !== 'recruiter'}>
            <RecruiterView />
          </div>
          <div hidden={locked || route !== 'employee'}>
            <EmployeeView />
          </div>
        </>
      )}
    </AppShell>
  );
}
