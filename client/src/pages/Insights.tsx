import { useQuery } from '@tanstack/react-query';
import { BarChart3 } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '../components/PageHeader';
import { buttonClasses } from '../components/ui/button-classes';
import { Spinner } from '../components/ui/Spinner';
import { EmptyState, ErrorState } from '../components/ui/States';
import { swatchFor } from '../features/wardrobe/colors';
import { api, errorMessage } from '../lib/api';
import { rupees } from '../lib/dates';
import { categoryLabel } from '../lib/types';

interface PieceStat {
  id: string;
  name: string;
  category: string;
  wearCount: number;
  price: number | null;
  perWear?: number;
}

interface InsightsData {
  pieces: number;
  worn: number;
  wears: number;
  value: number;
  utilisation: number;
  outfits: number;
  byCategory: Array<{ category: string; count: number; wears: number }>;
  colors: Array<{ color: string; count: number }>;
  mostWorn: PieceStat[];
  neverWorn: PieceStat[];
  costPerWear: PieceStat[];
}

function Stat({ label, value, note }: { label: string; value: ReactNode; note?: string }) {
  return (
    <div className="rounded-lg border border-line bg-surface p-4 shadow-card">
      <dt className="text-sm text-ink-muted">{label}</dt>
      <dd className="mt-1 font-display text-3xl">{value}</dd>
      {note && <dd className="mt-0.5 text-xs text-ink-subtle">{note}</dd>}
    </div>
  );
}

function Panel({ title, children, description }: { title: string; children: ReactNode; description?: string }) {
  return (
    <section className="rounded-xl border border-line bg-surface p-5 shadow-card">
      <h2 className="font-display text-xl">{title}</h2>
      {description && <p className="mt-0.5 text-sm text-ink-muted">{description}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** Horizontal bars with the value written out, so nothing depends on reading bar length. */
function Bars({ rows }: { rows: Array<{ label: ReactNode; value: number; key: string }> }) {
  const max = Math.max(1, ...rows.map((row) => row.value));
  return (
    <ul className="space-y-2.5">
      {rows.map((row) => (
        <li key={row.key} className="grid grid-cols-[7rem_1fr_2rem] items-center gap-3 text-sm">
          <span className="truncate">{row.label}</span>
          <span className="h-2.5 overflow-hidden rounded-full bg-sunken" aria-hidden="true">
            <span className="block h-full rounded-full bg-indigo-600" style={{ width: `${(row.value / max) * 100}%` }} />
          </span>
          <span className="text-right tabular-nums text-ink-muted">{row.value}</span>
        </li>
      ))}
    </ul>
  );
}

function PieceRows({ pieces, detail, empty }: { pieces: PieceStat[]; detail: (piece: PieceStat) => string; empty: string }) {
  if (!pieces.length) return <p className="text-sm text-ink-muted">{empty}</p>;
  return (
    <ul className="divide-y divide-line">
      {pieces.map((piece) => (
        <li key={piece.id} className="flex items-center justify-between gap-3 py-2 text-sm">
          <span className="min-w-0">
            <span className="block truncate font-medium">{piece.name}</span>
            <span className="text-ink-subtle">{categoryLabel(piece.category)}</span>
          </span>
          <span className="shrink-0 tabular-nums text-ink-muted">{detail(piece)}</span>
        </li>
      ))}
    </ul>
  );
}

export function Insights() {
  const insights = useQuery({ queryKey: ['insights'], queryFn: () => api<InsightsData>('/insights') });

  return (
    <>
      <PageHeader title="Insights" description="What you own, what you actually wear, and what each piece costs you per wear." />
      <div className="mt-8">
        {insights.isPending && <Spinner label="Crunching your wardrobe…" />}
        {insights.isError && <ErrorState message={errorMessage(insights.error)} onRetry={() => insights.refetch()} />}
        {insights.isSuccess && insights.data.pieces === 0 && (
          <EmptyState
            icon={<BarChart3 className="size-7" />}
            title="Nothing to measure yet"
            action={
              <Link to="/wardrobe" className={buttonClasses()}>
                Add clothes
              </Link>
            }
          >
            Add pieces to your wardrobe and mark outfits as worn in the planner to see your stats.
          </EmptyState>
        )}
        {insights.isSuccess && insights.data.pieces > 0 && <Dashboard data={insights.data} />}
      </div>
    </>
  );
}

function Dashboard({ data }: { data: InsightsData }) {
  return (
    <div className="space-y-6">
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Pieces" value={data.pieces} note={`${data.outfits} saved outfits`} />
        <Stat label="Worn at least once" value={`${data.utilisation}%`} note={`${data.worn} of ${data.pieces} pieces`} />
        <Stat label="Wears logged" value={data.wears} />
        <Stat label="Wardrobe value" value={data.value ? rupees(data.value) : '—'} note={data.value ? 'from prices you entered' : 'add prices to see this'} />
      </dl>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="By category">
          <Bars rows={data.byCategory.map((row) => ({ key: row.category, label: categoryLabel(row.category), value: row.count }))} />
        </Panel>
        <Panel title="Main colours">
          <Bars
            rows={data.colors.map((row) => {
              const swatch = swatchFor(row.color);
              return {
                key: row.color,
                value: row.count,
                label: (
                  <span className="flex items-center gap-2 capitalize">
                    {swatch && <span className="size-3 shrink-0 rounded-full border border-line-strong" style={{ background: swatch }} aria-hidden="true" />}
                    {row.color}
                  </span>
                ),
              };
            })}
          />
        </Panel>
        <Panel title="Most worn">
          <PieceRows pieces={data.mostWorn} detail={(piece) => `${piece.wearCount}×`} empty="Mark outfits as worn in the planner to see favourites." />
        </Panel>
        <Panel title="Waiting to be worn" description="In your wardrobe for over a month, never worn.">
          <PieceRows pieces={data.neverWorn} detail={() => '0×'} empty="Nothing is gathering dust. Nice." />
        </Panel>
        <Panel title="Highest cost per wear" description="Price divided by wears. Wear these more to bring it down.">
          <PieceRows pieces={data.costPerWear} detail={(piece) => `${rupees(piece.perWear ?? 0)} / wear`} empty="Add prices to pieces you have worn to see this." />
        </Panel>
      </div>
    </div>
  );
}
