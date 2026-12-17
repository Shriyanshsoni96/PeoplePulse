import { LoaderCircle } from 'lucide-react';
import { useElapsedSeconds } from '../../hooks/useElapsedSeconds.js';
import { useConnection } from '../../services/connection.js';

function Progress({ title, children }) {
  const seconds = useElapsedSeconds();
  return (
    <div className="flex items-start gap-3">
      <LoaderCircle aria-hidden="true" className="mt-0.5 size-5 shrink-0 animate-spin text-accent" />
      <div>
        <p role="status" className="font-semibold">
          {title}
        </p>
        <p className="text-sm text-muted tabular-nums">
          {seconds} s so far. {children}
        </p>
      </div>
    </div>
  );
}

// The server replies once, when everything is finished, so this shows only elapsed time.
// The keys restart the clock when the server is up and the real work begins.
export default function PendingNotice({ children }) {
  const { starting } = useConnection();
  return starting ? (
    <Progress key="starting" title="Starting the server">
      It sleeps when nobody uses it and needs about a minute. Your request is sent once it is ready.
    </Progress>
  ) : (
    <Progress key="working" title={children}>
      This can take up to 30 seconds, and steps appear once it finishes.
    </Progress>
  );
}
