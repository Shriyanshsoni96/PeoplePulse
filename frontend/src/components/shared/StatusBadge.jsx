import { CircleCheck, CircleDashed, CircleMinus, CirclePause, CircleX, TriangleAlert } from 'lucide-react';

const TONES = {
  good: ['bg-good-soft text-good', CircleCheck],
  hold: ['bg-warn-soft text-warn', CirclePause],
  warn: ['bg-warn-soft text-warn', TriangleAlert],
  bad: ['bg-bad-soft text-bad', CircleX],
  neutral: ['bg-sunken text-muted', CircleMinus],
  waiting: ['bg-accent-soft text-accent-dark', CircleDashed],
};

export default function StatusBadge({ tone, children }) {
  const [style, Icon] = TONES[tone];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full py-0.5 pr-3 pl-2 text-sm font-semibold whitespace-nowrap ${style}`}>
      <Icon aria-hidden="true" className="size-4" />
      {children}
    </span>
  );
}
