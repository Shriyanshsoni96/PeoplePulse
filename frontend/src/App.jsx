import AppShell from './components/layout/AppShell.jsx';
import { useHashRoute } from './hooks/useHashRoute.js';
import RecruiterView from './pages/RecruiterView.jsx';
import EmployeeView from './pages/EmployeeView.jsx';

const ROUTES = ['recruiter', 'employee'];

export default function App() {
  const route = useHashRoute(ROUTES);
  // Both stay mounted, so switching never loses a form, a conversation or a pending request.
  return (
    <AppShell route={route}>
      <div hidden={route !== 'recruiter'}>
        <RecruiterView />
      </div>
      <div hidden={route !== 'employee'}>
        <EmployeeView />
      </div>
    </AppShell>
  );
}
