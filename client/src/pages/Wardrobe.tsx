import { Plus, Search, Shirt } from 'lucide-react';
import { useDeferredValue, useMemo, useState } from 'react';
import { Button } from '../components/ui/Button';
import { EmptyState, ErrorState } from '../components/ui/States';
import { GarmentCard } from '../features/wardrobe/GarmentCard';
import { GarmentEditor } from '../features/wardrobe/GarmentEditor';
import { useWardrobe } from '../features/wardrobe/queries';
import { errorMessage } from '../lib/api';
import { cx } from '../lib/cx';
import { CATEGORIES, type Category, type Garment } from '../lib/types';

type Editing = { mode: 'new' } | { mode: 'edit'; garment: Garment } | null;

const matches = (garment: Garment, query: string) =>
  [garment.name, garment.brand, garment.pattern, ...garment.colors, ...garment.occasions].some((text) =>
    text.toLowerCase().includes(query),
  );

function SkeletonGrid() {
  return (
    <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4" aria-hidden="true">
      {Array.from({ length: 8 }, (_, index) => (
        <li key={index} className="overflow-hidden rounded-lg border border-line bg-surface">
          <div className="aspect-[4/5] animate-pulse bg-sunken" />
          <div className="space-y-2 p-3">
            <div className="h-4 w-3/4 animate-pulse rounded bg-sunken" />
            <div className="h-3 w-1/3 animate-pulse rounded bg-sunken" />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Wardrobe() {
  const wardrobe = useWardrobe();
  const [category, setCategory] = useState<Category | 'all'>('all');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Editing>(null);
  // Filtering is instant; React keeps typing responsive on large wardrobes.
  const query = useDeferredValue(search.trim().toLowerCase());

  const items = useMemo(() => wardrobe.data ?? [], [wardrobe.data]);
  const counts = useMemo(() => {
    const byCategory = new Map<string, number>();
    for (const item of items) byCategory.set(item.category, (byCategory.get(item.category) ?? 0) + 1);
    return byCategory;
  }, [items]);
  const visible = useMemo(
    () => items.filter((item) => (category === 'all' || item.category === category) && (!query || matches(item, query))),
    [items, category, query],
  );

  const addButton = (
    <Button onClick={() => setEditing({ mode: 'new' })}>
      <Plus className="size-5" aria-hidden="true" />
      Add item
    </Button>
  );

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl tracking-tight">Your wardrobe</h1>
          <p className="mt-1 text-ink-muted" aria-live="polite">
            {wardrobe.isSuccess && (items.length === 1 ? '1 piece' : `${items.length} pieces`)}
          </p>
        </div>
        {items.length > 0 && addButton}
      </div>

      {wardrobe.isPending && (
        <div className="mt-8">
          <SkeletonGrid />
        </div>
      )}

      {wardrobe.isError && (
        <div className="mt-8">
          <ErrorState message={errorMessage(wardrobe.error)} onRetry={() => wardrobe.refetch()} />
        </div>
      )}

      {wardrobe.isSuccess && items.length === 0 && (
        <div className="mt-8">
          <EmptyState icon={<Shirt className="size-7" />} title="Your wardrobe is empty" action={addButton}>
            Add your first piece. Take a photo and the AI fills in the details for you.
          </EmptyState>
        </div>
      )}

      {wardrobe.isSuccess && items.length > 0 && (
        <>
          <div className="mt-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div role="group" aria-label="Filter by category" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:px-0">
              {[{ value: 'all' as const, label: 'All' }, ...CATEGORIES].map((option) => {
                const count = option.value === 'all' ? items.length : (counts.get(option.value) ?? 0);
                const active = category === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCategory(option.value)}
                    disabled={count === 0 && !active}
                    className={cx(
                      'shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50',
                      active ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-line-strong bg-surface text-ink-muted hover:text-ink',
                    )}
                  >
                    {option.label} <span className={active ? 'text-indigo-100' : 'text-ink-subtle'}>{count}</span>
                  </button>
                );
              })}
            </div>
            <label className="relative block lg:w-72">
              <span className="sr-only">Search your wardrobe</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" aria-hidden="true" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search name, colour, occasion…"
                className="h-11 w-full rounded-md border border-line-strong bg-surface pl-9 pr-3 placeholder:text-ink-subtle focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/30"
              />
            </label>
          </div>

          {visible.length > 0 ? (
            <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {visible.map((garment) => (
                <GarmentCard key={garment.id} garment={garment} onOpen={() => setEditing({ mode: 'edit', garment })} />
              ))}
            </ul>
          ) : (
            <div className="mt-6">
              <EmptyState
                icon={<Search className="size-6" />}
                title="Nothing matches"
                action={
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setCategory('all');
                      setSearch('');
                    }}
                  >
                    Clear filters
                  </Button>
                }
              >
                Try another search or category.
              </EmptyState>
            </div>
          )}
        </>
      )}

      {editing && (
        <GarmentEditor
          key={editing.mode === 'edit' ? editing.garment.id : 'new'}
          garment={editing.mode === 'edit' ? editing.garment : undefined}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}
