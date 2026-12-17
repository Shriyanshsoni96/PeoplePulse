import { LoaderCircle } from 'lucide-react';
import { useElapsedSeconds } from '../../hooks/useElapsedSeconds.js';

// The server replies once, when everything is finished, so this shows only elapsed time.
export default function PendingNotice({ children }) {
  const seconds = useElapsedSeconds();
  return (
    <div className="flex items-start gap-3">
      <LoaderCircle aria-hidden="true" className="mt-0.5 size-5 shrink-0 animate-spin text-accent" />
      <div>
        <p role="status" className="font-semibold">
          {children}
        </p>
        <p className="text-sm text-muted tabular-nums">
          {seconds} s so far. This can take up to 30 seconds, and steps appear once it finishes.
        </p>
      </div>
    </div>
  );
}
