import { RotateCcw, ScanSearch } from 'lucide-react';
import { useRef, useState } from 'react';
import { DEMO_CANDIDATES } from '../../data/demoCandidates.js';
import Button from '../shared/Button.jsx';

export const EMPTY_FORM = { jobDescription: '', resumeText: '', candidateEmail: '' };
const LIMITS = { jobDescription: 20000, resumeText: 30000 };

function validate(form) {
  const errors = {};
  if (!form.jobDescription.trim()) errors.jobDescription = 'Enter the job description.';
  if (!form.resumeText.trim()) errors.resumeText = 'Enter the resume text.';
  for (const [field, limit] of Object.entries(LIMITS)) {
    if (form[field].trim().length > limit) errors[field] = `Shorten this to ${limit.toLocaleString('en-IN')} characters or fewer.`;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.candidateEmail.trim())) {
    errors.candidateEmail = 'Enter an email address like name@example.com.';
  }
  return errors;
}

const CONTROL =
  'w-full rounded-md border border-[#8b94aa] bg-white px-3 py-2.5 text-ink placeholder:text-[#6b748b] aria-invalid:border-bad';

function Field({ as: Control = 'textarea', name, label, hint, error, className = '', ...props }) {
  const describedBy = [hint && `${name}-hint`, error && `${name}-error`].filter(Boolean).join(' ') || undefined;
  return (
    <div className="flex flex-col">
      <label htmlFor={name} className="font-semibold">
        {label}
      </label>
      {hint && (
        <p id={`${name}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      )}
      <Control
        id={name}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`mt-1.5 ${CONTROL} ${className}`}
        {...props}
      />
      {error && (
        <p id={`${name}-error`} className="mt-1 text-sm font-medium text-bad">
          {error}
        </p>
      )}
    </div>
  );
}

export default function ScreeningForm({ form, onChange, onSubmit, onReset, pending }) {
  const [errors, setErrors] = useState({});
  const formRef = useRef(null);

  function fill(values) {
    setErrors({});
    onChange(values);
  }

  function submit(event) {
    event.preventDefault();
    if (pending) return;
    const found = validate(form);
    setErrors(found);
    const [firstInvalid] = Object.keys(EMPTY_FORM).filter((field) => found[field]);
    if (firstInvalid) formRef.current.elements[firstInvalid].focus();
    else onSubmit();
  }

  const bind = (name) => ({
    name,
    value: form[name],
    error: errors[name],
    disabled: pending,
    onChange: (event) => {
      onChange({ ...form, [name]: event.target.value });
      if (errors[name]) setErrors({ ...errors, [name]: undefined });
    },
  });

  return (
    <form ref={formRef} onSubmit={submit} noValidate aria-label="Candidate screening">
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <span id="examples-label" className="mr-1 text-muted">
          Fill in an example:
        </span>
        {DEMO_CANDIDATES.map(({ label, ...values }) => (
          <Button key={label} variant="secondary" disabled={pending} onClick={() => fill(values)} aria-describedby="examples-label">
            {label}
          </Button>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Field {...bind('jobDescription')} label="Job description" hint="Include the must-have requirements." className="h-64 resize-y" />
        <Field
          {...bind('resumeText')}
          label="Resume text"
          hint="Contact and other personal details are removed before Gemini sees it."
          className="h-64 resize-y"
        />
      </div>

      <div className="mt-5 flex flex-wrap items-end gap-x-5 gap-y-4">
        <div className="w-full sm:w-80">
          <Field {...bind('candidateEmail')} as="input" type="email" autoComplete="off" label="Candidate email" hint="Used for the invitation only." />
        </div>
        <div className={`flex gap-2 ${errors.candidateEmail ? 'sm:mb-7' : ''}`}>
          <Button type="submit" icon={ScanSearch} disabled={pending} className="min-h-[2.875rem]">
            {pending ? 'Screening candidate' : 'Screen candidate'}
          </Button>
          <Button
            variant="quiet"
            icon={RotateCcw}
            disabled={pending}
            className="min-h-[2.875rem]"
            onClick={() => {
              setErrors({});
              onReset();
            }}
          >
            Clear
          </Button>
        </div>
      </div>
    </form>
  );
}
