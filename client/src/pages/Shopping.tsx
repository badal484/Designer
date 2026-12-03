import { useMutation } from '@tanstack/react-query';
import { ExternalLink, ShoppingBag } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { PageHeader } from '../components/PageHeader';
import { Button } from '../components/ui/Button';
import { TextField } from '../components/ui/Field';
import { Spinner } from '../components/ui/Spinner';
import { InlineError } from '../components/ui/States';
import { api, ApiError, errorMessage } from '../lib/api';
import { cx } from '../lib/cx';
import { rupees } from '../lib/dates';

interface ShoppingPlan {
  strategy: string;
  budget: number;
  total: number;
  items: Array<{
    name: string;
    category: string;
    priority: 1 | 2 | 3;
    quantity: number;
    unitBudget: number;
    reason: string;
    links: Array<{ store: string; url: string }>;
  }>;
}

const PRIORITY = {
  1: { label: 'Essential', className: 'bg-indigo-600 text-white' },
  2: { label: 'Useful', className: 'bg-indigo-50 text-indigo-700' },
  3: { label: 'Nice to have', className: 'bg-sunken text-ink-muted' },
} as const;

const PRESETS = [2000, 5000, 10000, 25000];

export function Shopping() {
  const [budget, setBudget] = useState('5000');
  const [goal, setGoal] = useState('');
  const plan = useMutation({
    mutationFn: async () =>
      (await api<{ plan: ShoppingPlan }>('/shopping/plan', { method: 'POST', json: { budget: Number(budget), goal } })).plan,
  });
  const fieldErrors = plan.error instanceof ApiError ? plan.error.fieldErrors() : {};

  const submit = (event: FormEvent) => {
    event.preventDefault();
    plan.mutate();
  };

  return (
    <>
      <PageHeader title="Shopping planner" description="Tell Styloom your budget. It finds the gaps in your wardrobe and plans what to buy first." />

      <form onSubmit={submit} className="mt-8 grid gap-4 rounded-xl border border-line bg-surface p-5 shadow-card sm:grid-cols-[14rem_1fr_auto] sm:items-start sm:p-6">
        <div className="flex flex-col gap-2">
          <TextField
            label="Budget (₹)"
            type="number"
            inputMode="numeric"
            min={500}
            max={500000}
            step={100}
            required
            value={budget}
            onChange={(event) => setBudget(event.target.value)}
            error={fieldErrors.budget}
          />
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Quick budgets">
            {PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setBudget(String(preset))}
                className="rounded-full border border-line-strong px-2.5 py-0.5 text-xs text-ink-muted hover:border-indigo-600 hover:text-ink"
              >
                {rupees(preset)}
              </button>
            ))}
          </div>
        </div>
        <TextField label="Goal (optional)" value={goal} onChange={(event) => setGoal(event.target.value)} placeholder="e.g. first job, office wear for a hot city" maxLength={200} />
        <Button type="submit" loading={plan.isPending} className="sm:mt-7">
          Plan my shopping
        </Button>
      </form>

      <div className="mt-8" aria-live="polite">
        {plan.isPending && <Spinner label="Looking for gaps in your wardrobe…" />}
        {plan.isError && !plan.isPending && !fieldErrors.budget && <InlineError>{errorMessage(plan.error)}</InlineError>}
        {plan.data && !plan.isPending && (
          <>
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <p className="max-w-2xl text-ink-muted">{plan.data.strategy}</p>
              <p className="font-medium">
                {rupees(plan.data.total)} <span className="text-ink-muted">of {rupees(plan.data.budget)}</span>
              </p>
            </div>
            <ul className="mt-4 grid gap-4 md:grid-cols-2">
              {plan.data.items.map((item) => (
                <li key={item.name} className="flex flex-col rounded-lg border border-line bg-surface p-4 shadow-card">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-medium">
                        {item.name}
                        {item.quantity > 1 && <span className="text-ink-muted"> × {item.quantity}</span>}
                      </h3>
                      <p className="text-sm capitalize text-ink-subtle">{item.category}</p>
                    </div>
                    <span className={cx('shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium', PRIORITY[item.priority].className)}>
                      {PRIORITY[item.priority].label}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-ink-muted">{item.reason}</p>
                  <p className="mt-3 text-sm">
                    Up to <span className="font-medium">{rupees(item.unitBudget)}</span>
                    {item.quantity > 1 && ' each'}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {item.links.map((link) => (
                      <a
                        key={link.store}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-md border border-line-strong px-2.5 py-1 text-sm text-ink-muted hover:border-indigo-600 hover:text-ink"
                      >
                        {link.store}
                        <ExternalLink className="size-3.5" aria-hidden="true" />
                        <span className="sr-only">(opens in a new tab)</span>
                      </a>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
        {!plan.data && !plan.isPending && !plan.isError && (
          <div className="flex items-center gap-3 text-ink-muted">
            <ShoppingBag className="size-5" aria-hidden="true" />
            Links open store searches; Styloom earns nothing from them.
          </div>
        )}
      </div>
    </>
  );
}
