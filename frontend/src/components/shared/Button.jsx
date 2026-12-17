const STYLES = {
  primary: 'bg-accent text-white enabled:hover:bg-accent-dark disabled:bg-[#a3a9bd]',
  secondary: 'border border-line bg-white text-ink enabled:hover:border-accent enabled:hover:text-accent disabled:text-[#767f95]',
  quiet: 'text-accent enabled:hover:bg-accent-soft disabled:text-[#767f95]',
};

export default function Button({ variant = 'primary', icon: Icon, className = '', children, ...props }) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-md px-4 py-2 font-semibold transition-colors disabled:cursor-not-allowed ${STYLES[variant]} ${className}`}
      {...props}
    >
      {Icon && <Icon aria-hidden="true" className="size-4 shrink-0" />}
      {children}
    </button>
  );
}
