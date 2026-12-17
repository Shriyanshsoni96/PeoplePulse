const ZONES = [
  { decision: 'REJECT', label: 'Reject', from: 0, to: 49, size: 50, fill: 'bg-bad', tint: 'bg-[#eed3d0]' },
  { decision: 'HOLD', label: 'Hold', from: 50, to: 74, size: 25, fill: 'bg-[#c07a0c]', tint: 'bg-[#f1e0bd]' },
  { decision: 'SHORTLIST', label: 'Shortlist', from: 75, to: 100, size: 25, fill: 'bg-good', tint: 'bg-[#c9e4d5]' },
];

// The score on the 0 to 100 ruler that decides the recommendation.
export default function ScoreScale({ score, decision }) {
  return (
    <div role="img" aria-label={`Score ${score} out of 100, in the ${decision.toLowerCase()} range`} className="pt-5">
      <div className="relative flex gap-0.5">
        {ZONES.map((zone) => (
          <div key={zone.decision} style={{ width: `${zone.size}%` }}>
            <div className={`h-3 first:rounded-l-sm ${zone.decision === decision ? zone.fill : zone.tint}`} />
            <p className={`mt-1.5 text-sm leading-tight ${zone.decision === decision ? 'font-semibold' : 'text-muted'}`}>
              {zone.label}
              <span className="block">
                {zone.from} to {zone.to}
              </span>
            </p>
          </div>
        ))}
        <div aria-hidden="true" className="absolute -top-2.5 -ml-[7px]" style={{ left: `${score}%` }}>
          <svg width="14" height="26" viewBox="0 0 14 26">
            <path d="M1 1h12v7l-6 6-6-6z" fill="var(--color-navy)" stroke="#fff" strokeWidth="1.5" />
            <path d="M7 13v10" stroke="var(--color-navy)" strokeWidth="2" />
          </svg>
        </div>
      </div>
    </div>
  );
}
