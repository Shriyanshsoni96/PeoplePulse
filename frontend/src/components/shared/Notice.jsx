import { CircleAlert, Info, TriangleAlert } from 'lucide-react';

const TONES = {
  bad: ['border-bad bg-bad-soft', 'text-bad', CircleAlert],
  warn: ['border-warn bg-warn-soft', 'text-warn', TriangleAlert],
  info: ['border-accent bg-accent-soft', 'text-accent-dark', Info],
};

export default function Notice({ tone = 'info', title, children, actions, role }) {
  const [box, ink, Icon] = TONES[tone];
  return (
    <div role={role} className={`flex gap-3 rounded-md border-l-4 px-4 py-3 ${box}`}>
      <Icon aria-hidden="true" className={`mt-0.5 size-5 shrink-0 ${ink}`} />
      <div className="min-w-0 space-y-1">
        <p className="font-semibold">{title}</p>
        {children && <div>{children}</div>}
        {actions && <div className="flex flex-wrap gap-2 pt-2">{actions}</div>}
      </div>
    </div>
  );
}
