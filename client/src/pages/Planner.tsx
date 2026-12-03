import { CalendarPlus, Check, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '../components/PageHeader';
import { Button } from '../components/ui/Button';
import { buttonClasses } from '../components/ui/button-classes';
import { Dialog } from '../components/ui/Dialog';
import { Spinner } from '../components/ui/Spinner';
import { EmptyState, ErrorState, InlineError } from '../components/ui/States';
import { OutfitCollage } from '../features/outfits/OutfitCollage';
import { useOutfits } from '../features/outfits/queries';
import { useClearDay, useMarkWorn, usePlanDay, usePlans } from '../features/planner/queries';
import { errorMessage } from '../lib/api';
import { cx } from '../lib/cx';
import { addDays, formatDay, isoDay, startOfWeek } from '../lib/dates';
import type { OutfitPlan } from '../lib/types';

function ChooseOutfit({ date, onClose }: { date: Date; onClose: () => void }) {
  const outfits = useOutfits();
  const plan = usePlanDay();
  return (
    <Dialog title={`Outfit for ${formatDay(date, { weekday: 'long', day: 'numeric', month: 'long' })}`} onClose={onClose}>
      {outfits.isPending && <Spinner label="Loading outfits…" />}
      {outfits.isError && <ErrorState message={errorMessage(outfits.error)} onRetry={() => outfits.refetch()} />}
      {outfits.isSuccess && outfits.data.length === 0 && (
        <EmptyState
          icon={<CalendarPlus className="size-7" />}
          title="No saved outfits"
          action={
            <Link to="/outfits" className={buttonClasses()}>
              Create outfits
            </Link>
          }
        >
          Save a few outfits first, then plan them here.
        </EmptyState>
      )}
      {plan.isError && (
        <div className="mb-4">
          <InlineError>{errorMessage(plan.error)}</InlineError>
        </div>
      )}
      {outfits.isSuccess && outfits.data.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {outfits.data.map((outfit) => (
            <li key={outfit.id}>
              <button
                type="button"
                disabled={plan.isPending}
                onClick={() => plan.mutate({ date: isoDay(date), outfitId: outfit.id }, { onSuccess: onClose })}
                className="flex w-full flex-col overflow-hidden rounded-lg border border-line bg-surface text-left hover:border-indigo-600 disabled:opacity-60"
              >
                <OutfitCollage pieces={outfit.items} />
                <span className="truncate p-2 text-sm font-medium">{outfit.title}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}

function DayCard({ date, plan, today, onChoose }: { date: Date; plan: OutfitPlan | undefined; today: string; onChoose: () => void }) {
  const day = isoDay(date);
  const worn = useMarkWorn();
  const clear = useClearDay();
  const isToday = day === today;
  const canMarkWorn = day <= today;
  const error = worn.error ?? clear.error;

  return (
    <li
      className={cx(
        'flex flex-col rounded-lg border bg-surface p-3 shadow-card',
        isToday ? 'border-indigo-600 ring-1 ring-indigo-600' : 'border-line',
      )}
    >
      <p className="flex items-baseline justify-between gap-2">
        <span className="font-medium">{formatDay(date, { weekday: 'short' })}</span>
        <span className="text-sm text-ink-muted">
          {isToday ? 'Today' : formatDay(date, { day: 'numeric', month: 'short' })}
        </span>
      </p>

      {plan?.outfit ? (
        <>
          <button type="button" onClick={onChoose} disabled={plan.worn} className="mt-2 rounded-md text-left disabled:cursor-default" aria-label={`Change outfit for ${formatDay(date, { weekday: 'long' })}`}>
            <OutfitCollage pieces={plan.outfit.items} />
          </button>
          <p className="mt-2 truncate text-sm">{plan.outfit.title}</p>
          <div className="mt-auto flex flex-wrap gap-1.5 pt-2">
            {canMarkWorn && (
              <Button
                size="sm"
                variant={plan.worn ? 'primary' : 'secondary'}
                aria-pressed={plan.worn}
                loading={worn.isPending}
                onClick={() => worn.mutate({ date: day, worn: !plan.worn })}
              >
                {!worn.isPending && <Check className="size-4" aria-hidden="true" />}
                {plan.worn ? 'Worn' : 'Mark worn'}
              </Button>
            )}
            {!plan.worn && (
              <Button size="sm" variant="ghost" loading={clear.isPending} onClick={() => clear.mutate(day)} aria-label={`Clear ${formatDay(date, { weekday: 'long' })}`}>
                <X className="size-4" aria-hidden="true" />
              </Button>
            )}
          </div>
        </>
      ) : (
        <button
          type="button"
          onClick={onChoose}
          className="mt-2 grid aspect-square place-items-center rounded-md border border-dashed border-line-strong text-ink-subtle hover:border-indigo-600 hover:text-indigo-700"
        >
          <span className="flex flex-col items-center gap-1 text-sm">
            <CalendarPlus className="size-6" aria-hidden="true" />
            Plan outfit
          </span>
        </button>
      )}
      {error && (
        <div className="mt-2">
          <InlineError>{errorMessage(error)}</InlineError>
        </div>
      )}
    </li>
  );
}

export function Planner() {
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const [choosing, setChoosing] = useState<Date | null>(null);
  const days = useMemo(() => Array.from({ length: 7 }, (_, index) => addDays(weekStart, index)), [weekStart]);
  const today = isoDay(new Date());
  const plans = usePlans(isoDay(days[0]!), isoDay(days[6]!));
  const byDate = useMemo(() => new Map((plans.data ?? []).map((plan) => [plan.date, plan])), [plans.data]);

  const range = `${formatDay(days[0]!, { day: 'numeric', month: 'short' })} – ${formatDay(days[6]!, { day: 'numeric', month: 'short', year: 'numeric' })}`;

  return (
    <>
      <PageHeader
        title="Planner"
        description="Plan the week's outfits. Mark a day as worn and Styloom keeps count, so you can see what you really wear."
      />
      <div className="mt-8 flex flex-wrap items-center gap-2">
        <Button variant="secondary" size="sm" onClick={() => setWeekStart(addDays(weekStart, -7))} aria-label="Previous week">
          <ChevronLeft className="size-4" aria-hidden="true" />
        </Button>
        <Button variant="secondary" size="sm" onClick={() => setWeekStart(addDays(weekStart, 7))} aria-label="Next week">
          <ChevronRight className="size-4" aria-hidden="true" />
        </Button>
        <h2 className="ml-2 font-medium" aria-live="polite">
          {range}
        </h2>
        <Button variant="ghost" size="sm" className="ml-auto" onClick={() => setWeekStart(startOfWeek(new Date()))}>
          This week
        </Button>
      </div>

      {plans.isError ? (
        <div className="mt-6">
          <ErrorState message={errorMessage(plans.error)} onRetry={() => plans.refetch()} />
        </div>
      ) : (
        <ul className={cx('mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7', plans.isPending && 'opacity-60')} aria-busy={plans.isPending}>
          {days.map((date) => (
            <DayCard key={isoDay(date)} date={date} plan={byDate.get(isoDay(date))} today={today} onChoose={() => setChoosing(date)} />
          ))}
        </ul>
      )}

      {choosing && <ChooseOutfit date={choosing} onClose={() => setChoosing(null)} />}
    </>
  );
}
