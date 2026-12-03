import { Bookmark, BookmarkCheck, CloudRain, Heart, RefreshCw, Sparkles, Sun, Thermometer, Trash2, Wand2 } from 'lucide-react';
import { type FormEvent, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../auth/useAuth';
import { PageHeader } from '../components/PageHeader';
import { Button } from '../components/ui/Button';
import { buttonClasses } from '../components/ui/button-classes';
import { TextField } from '../components/ui/Field';
import { Spinner } from '../components/ui/Spinner';
import { EmptyState, ErrorState, InlineError } from '../components/ui/States';
import { OutfitCollage, PieceList } from '../features/outfits/OutfitCollage';
import { useDeleteOutfit, useGenerateOutfits, useOutfits, useSaveOutfit, useUpdateOutfit } from '../features/outfits/queries';
import { errorMessage } from '../lib/api';
import { cx } from '../lib/cx';
import { OCCASIONS, type Outfit, type OutfitPiece, type SuggestedOutfit, type Weather } from '../lib/types';

function WeatherBadge({ weather }: { weather: Weather }) {
  const Icon = weather.season === 'monsoon' ? CloudRain : weather.season === 'winter' ? Thermometer : Sun;
  return (
    <p className="inline-flex items-center gap-2 rounded-full bg-saffron-300/40 px-3 py-1 text-sm text-ink">
      <Icon className="size-4" aria-hidden="true" />
      {weather.city}: {Math.round(weather.temperatureC)}°C, {weather.condition.toLowerCase()}
      {weather.rainChance >= 30 && `, ${weather.rainChance}% rain`}
    </p>
  );
}

function SuggestionCard({
  suggestion,
  pieces,
  occasion,
}: {
  suggestion: SuggestedOutfit;
  pieces: OutfitPiece[];
  occasion: string;
}) {
  const save = useSaveOutfit();
  return (
    <li className="flex flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-card">
      <OutfitCollage pieces={pieces} className="rounded-none" />
      <div className="flex flex-1 flex-col gap-3 p-4">
        <h3 className="font-display text-xl">{suggestion.title}</h3>
        <PieceList pieces={pieces} />
        <p className="text-sm text-ink-muted">{suggestion.reason}</p>
        {suggestion.tip && (
          <p className="rounded-md bg-indigo-50 px-3 py-2 text-sm text-indigo-700">
            <span className="font-medium">Tip:</span> {suggestion.tip}
          </p>
        )}
        {save.isError && <InlineError>{errorMessage(save.error)}</InlineError>}
        <div className="mt-auto pt-1">
          <Button
            variant={save.isSuccess ? 'secondary' : 'primary'}
            size="sm"
            loading={save.isPending}
            disabled={save.isSuccess}
            onClick={() =>
              save.mutate({ title: suggestion.title, itemIds: suggestion.itemIds, occasion, reason: suggestion.reason, source: 'ai' })
            }
          >
            {save.isSuccess ? <BookmarkCheck className="size-4" aria-hidden="true" /> : <Bookmark className="size-4" aria-hidden="true" />}
            {save.isSuccess ? 'Saved' : 'Save outfit'}
          </Button>
        </div>
      </div>
    </li>
  );
}

function SavedCard({ outfit }: { outfit: Outfit }) {
  const update = useUpdateOutfit();
  const remove = useDeleteOutfit();
  const [confirming, setConfirming] = useState(false);
  return (
    <li className="flex flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-card">
      <OutfitCollage pieces={outfit.items} className="rounded-none" />
      <div className="flex flex-1 flex-col gap-2 p-3">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-medium">{outfit.title}</h3>
          <button
            type="button"
            aria-pressed={outfit.favorite}
            aria-label={outfit.favorite ? `Remove ${outfit.title} from favourites` : `Add ${outfit.title} to favourites`}
            onClick={() => update.mutate({ id: outfit.id, favorite: !outfit.favorite })}
            className="-m-1 rounded-md p-1 text-ink-subtle hover:bg-sunken hover:text-danger-600"
          >
            <Heart className={cx('size-5', outfit.favorite && 'fill-danger-600 text-danger-600')} aria-hidden="true" />
          </button>
        </div>
        {outfit.occasion && <p className="text-xs uppercase tracking-wide text-ink-subtle">{outfit.occasion}</p>}
        <PieceList pieces={outfit.items} />
        {remove.isError && <InlineError>{errorMessage(remove.error)}</InlineError>}
        <div className="mt-auto flex gap-2 pt-2">
          {confirming ? (
            <>
              <Button variant="danger" size="sm" loading={remove.isPending} onClick={() => remove.mutate(outfit.id)}>
                Delete
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setConfirming(false)}>
                Keep
              </Button>
            </>
          ) : (
            <>
              <Link to="/planner" className={buttonClasses('secondary', 'sm')}>
                Plan it
              </Link>
              <Button variant="ghost" size="sm" onClick={() => setConfirming(true)} aria-label={`Delete ${outfit.title}`}>
                <Trash2 className="size-4" aria-hidden="true" />
              </Button>
            </>
          )}
        </div>
      </div>
    </li>
  );
}

export function Outfits() {
  const { user } = useAuth();
  const [occasion, setOccasion] = useState<string>('Everyday');
  const [city, setCity] = useState(user?.city ?? '');
  const [notes, setNotes] = useState('');
  const [shown, setShown] = useState<string[][]>([]);
  const generate = useGenerateOutfits();
  const saved = useOutfits();

  const piecesById = useMemo(() => new Map((generate.data?.items ?? []).map((piece) => [piece.id, piece])), [generate.data]);

  const run = (avoid: string[][]) =>
    generate.mutate(
      { occasion, city: city.trim() || undefined, notes: notes.trim() || undefined, avoid },
      { onSuccess: (result) => setShown([...avoid, ...result.outfits.map((outfit) => outfit.itemIds)].slice(-20)) },
    );

  const submit = (event: FormEvent) => {
    event.preventDefault();
    run([]);
  };

  return (
    <>
      <PageHeader title="Outfits" description="Looks made only from clothes you own, for the day and the weather you have." />

      <form onSubmit={submit} className="mt-8 rounded-xl border border-line bg-surface p-5 shadow-card sm:p-6">
        <fieldset>
          <legend className="text-sm font-medium">Occasion</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {OCCASIONS.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={occasion === option}
                onClick={() => setOccasion(option)}
                className={cx(
                  'rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors',
                  occasion === option ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-line-strong bg-surface text-ink-muted hover:text-ink',
                )}
              >
                {option}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="mt-5 grid gap-4 sm:grid-cols-[1fr_2fr]">
          <TextField label="City (for weather)" value={city} onChange={(event) => setCity(event.target.value)} placeholder="e.g. Pune" maxLength={60} />
          <TextField label="Anything else? (optional)" value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="e.g. no heels, want to wear the green kurta" maxLength={200} />
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button type="submit" loading={generate.isPending}>
            {!generate.isPending && <Wand2 className="size-5" aria-hidden="true" />}
            Style me
          </Button>
          {generate.data?.weather && <WeatherBadge weather={generate.data.weather} />}
        </div>
      </form>

      <section aria-labelledby="ideas" className="mt-8" aria-busy={generate.isPending}>
        <h2 id="ideas" className="sr-only">
          Suggestions
        </h2>
        {generate.isPending && (
          <div className="grid place-items-center rounded-xl border border-dashed border-line-strong py-14">
            <Spinner label="Putting looks together from your wardrobe…" />
          </div>
        )}
        {generate.isError && !generate.isPending && <InlineError>{errorMessage(generate.error)}</InlineError>}
        {generate.data && !generate.isPending && (
          <>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {generate.data.outfits.map((suggestion) => (
                <SuggestionCard
                  key={suggestion.itemIds.join('|')}
                  suggestion={suggestion}
                  occasion={occasion}
                  pieces={suggestion.itemIds.map((id) => piecesById.get(id)).filter((piece): piece is OutfitPiece => Boolean(piece))}
                />
              ))}
            </ul>
            <Button variant="secondary" className="mt-4" onClick={() => run(shown)}>
              <RefreshCw className="size-4" aria-hidden="true" />
              Show different looks
            </Button>
          </>
        )}
      </section>

      <section aria-labelledby="saved" className="mt-12">
        <h2 id="saved" className="font-display text-2xl">
          Saved outfits
        </h2>
        <div className="mt-4">
          {saved.isPending && <Spinner label="Loading saved outfits…" />}
          {saved.isError && <ErrorState message={errorMessage(saved.error)} onRetry={() => saved.refetch()} />}
          {saved.isSuccess && saved.data.length === 0 && (
            <EmptyState icon={<Sparkles className="size-7" />} title="No saved outfits yet">
              Generate a few looks above and save the ones you like. You can then plan them on your calendar.
            </EmptyState>
          )}
          {saved.isSuccess && saved.data.length > 0 && (
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {saved.data.map((outfit) => (
                <SavedCard key={outfit.id} outfit={outfit} />
              ))}
            </ul>
          )}
        </div>
      </section>
    </>
  );
}
