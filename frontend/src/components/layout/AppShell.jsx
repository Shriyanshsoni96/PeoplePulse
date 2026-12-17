import { useEffect } from 'react';
import { FileSearch, MessagesSquare } from 'lucide-react';
import { useReadiness } from '../../hooks/useReadiness.js';
import { useConnection } from '../../services/connection.js';

const NAVIGATION = [
  { route: 'recruiter', label: 'Recruiter Workspace', icon: FileSearch },
  { route: 'employee', label: 'Employee Copilot', icon: MessagesSquare },
];

const CONNECTION = {
  starting: ['bg-[#f0b429]', 'Starting the server'],
  checking: ['bg-[#9aa5c4]', 'Checking services'],
  ready: ['bg-[#4cc38a]', 'Connected'],
  'ai-down': ['bg-[#f0b429]', 'Gemini unavailable'],
  'database-down': ['bg-[#ff8a7d]', 'Database unavailable'],
  offline: ['bg-[#ff8a7d]', 'Server offline'],
};

function ConnectionStatus() {
  const readiness = useReadiness();
  const { starting } = useConnection();
  const [dot, label] = CONNECTION[starting ? 'starting' : readiness];
  return (
    <p role="status" className="flex items-center gap-2 text-sm text-[#d5dbeb]">
      <span aria-hidden="true" className={`size-2.5 rounded-full ${dot}`} />
      {label}
    </p>
  );
}

export default function AppShell({ route, showNavigation, children }) {
  useEffect(() => {
    document.title = `${NAVIGATION.find((item) => item.route === route).label} | PeoplePulse`;
  }, [route]);

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" onClick={(event) => { event.preventDefault(); document.getElementById('main').focus(); }} className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:bg-white focus:p-3">
        Skip to content
      </a>
      <header className="bg-navy text-white">
        <div className="mx-auto flex max-w-[84rem] flex-wrap items-center gap-x-10 px-4 sm:px-6">
          <p className="flex items-center gap-2.5 py-3 text-lg font-bold">
            <img src="/favicon.svg" alt="" className="size-7" />
            PeoplePulse
          </p>
          <nav aria-label="Workspaces" hidden={!showNavigation} className="order-last flex w-full gap-1 md:order-none md:w-auto">
            {NAVIGATION.map(({ route: target, label, icon: Icon }) => (
              <a
                key={target}
                href={`#/${target}`}
                aria-current={route === target ? 'page' : undefined}
                className="flex flex-1 items-center justify-center gap-2 border-b-[3px] border-transparent px-3 py-3.5 text-sm font-semibold whitespace-nowrap text-[#c3cbe0] transition-colors hover:text-white focus-visible:outline-white aria-[current=page]:border-[#8f98ff] aria-[current=page]:text-white sm:text-[0.9375rem] md:flex-none md:px-4"
              >
                <Icon aria-hidden="true" className="hidden size-4 min-[26rem]:block" />
                {label}
              </a>
            ))}
          </nav>
          <div className="ml-auto">
            <ConnectionStatus />
          </div>
        </div>
      </header>

      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[84rem] flex-1 px-4 py-6 outline-none sm:px-6 sm:py-8">
        {children}
      </main>

      <footer className="border-t border-line">
        <p className="mx-auto max-w-[84rem] px-4 py-3 text-sm text-muted sm:px-6">
          Demonstration prototype with synthetic data. Do not enter details of real people.
        </p>
      </footer>
    </div>
  );
}
