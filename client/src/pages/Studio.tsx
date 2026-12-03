import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Camera, Download, Palette as PaletteIcon, ScanFace, Shirt, Sparkles } from 'lucide-react';
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ME_KEY } from '../auth/auth-context';
import { useAuth } from '../auth/useAuth';
import { PageHeader } from '../components/PageHeader';
import { Button } from '../components/ui/Button';
import { buttonClasses } from '../components/ui/button-classes';
import { SelectField } from '../components/ui/Field';
import { Spinner } from '../components/ui/Spinner';
import { InlineError } from '../components/ui/States';
import { useWardrobe } from '../features/wardrobe/queries';
import { api, errorMessage } from '../lib/api';
import { cx } from '../lib/cx';
import { PHOTO_ACCEPT, PhotoError, preparePhoto } from '../lib/photo';
import { OCCASIONS, type Palette, type Swatch, type User } from '../lib/types';

type Tab = 'feedback' | 'palette' | 'try-on';

const TABS: Array<{ id: Tab; label: string; icon: typeof Camera }> = [
  { id: 'feedback', label: 'Outfit check', icon: Camera },
  { id: 'palette', label: 'Colour palette', icon: PaletteIcon },
  { id: 'try-on', label: 'Try on', icon: ScanFace },
];

function upload(path: string, photo: File, data?: object) {
  const form = new FormData();
  form.append('photo', photo);
  if (data) form.append('data', JSON.stringify(data));
  return api<unknown>(path, { method: 'POST', form });
}

/** Choose or take a photo, with a preview. The photo is shrunk before upload. */
function PhotoPicker({ label, hint, photo, onChange }: { label: string; hint: string; photo: File | null; onChange: (file: File) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  // Free the previous preview's memory when it is replaced or the picker unmounts.
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  const choose = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    try {
      const prepared = await preparePhoto(file);
      setPreview(URL.createObjectURL(prepared));
      onChange(prepared);
    } catch (err) {
      setError(err instanceof PhotoError ? err.message : "That photo couldn't be used.");
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium">{label}</span>
      <button
        type="button"
        onClick={() => input.current?.click()}
        className="relative grid aspect-[4/3] w-full place-items-center sm:aspect-[3/4] overflow-hidden rounded-lg border border-dashed border-line-strong bg-sunken text-ink-muted hover:border-indigo-600"
        aria-label={photo ? `${label}: change photo` : `${label}: choose a photo`}
      >
        {preview ? (
          <img src={preview} alt="" className="size-full object-cover" />
        ) : (
          <span className="flex flex-col items-center gap-2 px-6 text-center text-sm">
            <Camera className="size-8" strokeWidth={1.25} aria-hidden="true" />
            {hint}
          </span>
        )}
      </button>
      <input
        ref={input}
        type="file"
        accept={PHOTO_ACCEPT}
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          void choose(event.target.files?.[0]);
          event.target.value = '';
        }}
      />
      {error && <InlineError>{error}</InlineError>}
    </div>
  );
}

function Meter({ label, value }: { label: string; value: number }) {
  return (
    <div className="text-sm">
      <div className="flex justify-between">
        <span>{label}</span>
        <span className="tabular-nums text-ink-muted">{value}/10</span>
      </div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-sunken" aria-hidden="true">
        <div className="h-full rounded-full bg-indigo-600" style={{ width: `${value * 10}%` }} />
      </div>
    </div>
  );
}

function ResultPanel({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-line bg-surface p-5 shadow-card sm:p-6">{children}</div>;
}

interface Feedback {
  score: number;
  headline: string;
  ratings: { fit: number; colour: number; occasion: number };
  strengths: string[];
  improvements: Array<{ area: string; suggestion: string }>;
}

function FeedbackTool() {
  const [photo, setPhoto] = useState<File | null>(null);
  const [occasion, setOccasion] = useState('');
  const check = useMutation({
    mutationFn: async () => ((await upload('/studio/feedback', photo!, { occasion })) as { feedback: Feedback }).feedback,
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (photo) check.mutate();
  };

  return (
    <div className="grid gap-6 md:grid-cols-[18rem_1fr]">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <PhotoPicker label="Your outfit" hint="A full-length photo of what you're wearing" photo={photo} onChange={setPhoto} />
        <SelectField label="Occasion (optional)" value={occasion} onChange={(event) => setOccasion(event.target.value)}>
          <option value="">Any</option>
          {OCCASIONS.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </SelectField>
        <Button type="submit" disabled={!photo} loading={check.isPending}>
          Check my outfit
        </Button>
        {check.isError && <InlineError>{errorMessage(check.error)}</InlineError>}
      </form>
      <div aria-live="polite">
        {check.isPending && <Spinner label="Looking at your outfit…" />}
        {check.data && !check.isPending && (
          <ResultPanel>
            <div className="flex items-start gap-4">
              <p className="grid size-16 shrink-0 place-items-center rounded-full bg-indigo-600 font-display text-2xl text-white">
                {check.data.score}
                <span className="sr-only"> out of 10</span>
              </p>
              <h2 className="font-display text-2xl">{check.data.headline}</h2>
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <Meter label="Fit" value={check.data.ratings.fit} />
              <Meter label="Colour" value={check.data.ratings.colour} />
              <Meter label="Occasion" value={check.data.ratings.occasion} />
            </div>
            <h3 className="mt-6 font-medium">What works</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-ink-muted">
              {check.data.strengths.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            {check.data.improvements.length > 0 && (
              <>
                <h3 className="mt-5 font-medium">Try this</h3>
                <ul className="mt-2 space-y-2">
                  {check.data.improvements.map((item) => (
                    <li key={item.area + item.suggestion} className="rounded-md bg-sunken px-3 py-2 text-sm">
                      <span className="font-medium capitalize">{item.area}:</span> {item.suggestion}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </ResultPanel>
        )}
      </div>
    </div>
  );
}

function Swatches({ title, swatches }: { title: string; swatches: Swatch[] }) {
  return (
    <div>
      <h3 className="font-medium">{title}</h3>
      <ul className="mt-2 flex flex-wrap gap-3">
        {swatches.map((swatch) => (
          <li key={swatch.hex + swatch.name} className="flex w-16 flex-col items-center gap-1 text-center text-xs text-ink-muted">
            <span className="size-12 rounded-full border border-line-strong shadow-card" style={{ background: swatch.hex }} aria-hidden="true" />
            {swatch.name}
          </li>
        ))}
      </ul>
    </div>
  );
}

function PaletteTool() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [photo, setPhoto] = useState<File | null>(null);
  const setPalette = (palette: Palette | null) => queryClient.setQueryData<User | null>(ME_KEY, (old) => (old ? { ...old, palette } : old));

  const analyse = useMutation({
    mutationFn: async () => ((await upload('/studio/palette', photo!)) as { palette: Palette }).palette,
    onSuccess: setPalette,
  });
  const reset = useMutation({
    mutationFn: () => api<void>('/studio/palette', { method: 'DELETE' }),
    onSuccess: () => setPalette(null),
  });
  const palette = user?.palette;

  return (
    <div className="grid gap-6 md:grid-cols-[18rem_1fr]">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (photo) analyse.mutate();
        }}
        className="flex flex-col gap-4"
      >
        <PhotoPicker label="A selfie" hint="Face the camera in natural daylight, no filter or makeup if you can" photo={photo} onChange={setPhoto} />
        <Button type="submit" disabled={!photo} loading={analyse.isPending}>
          {palette ? 'Analyse again' : 'Find my colours'}
        </Button>
        <p className="text-xs text-ink-subtle">The photo is analysed and discarded; only the palette is saved. Results are a styling guide, not a fact about you.</p>
        {analyse.isError && <InlineError>{errorMessage(analyse.error)}</InlineError>}
      </form>
      <div aria-live="polite">
        {analyse.isPending && <Spinner label="Reading your colouring…" />}
        {palette && !analyse.isPending && (
          <ResultPanel>
            <p className="text-sm uppercase tracking-wide text-ink-subtle">
              {palette.undertone} undertone · {palette.confidence} confidence
            </p>
            <h2 className="mt-1 font-display text-3xl capitalize">{palette.season}</h2>
            <p className="mt-2 text-ink-muted">{palette.summary}</p>
            <div className="mt-6 space-y-5">
              <Swatches title="Your best colours" swatches={palette.best} />
              {palette.neutrals.length > 0 && <Swatches title="Neutrals" swatches={palette.neutrals} />}
              {palette.avoid.length > 0 && <Swatches title="Keep away from your face" swatches={palette.avoid} />}
            </div>
            <Button variant="ghost" size="sm" className="mt-6" loading={reset.isPending} onClick={() => reset.mutate()}>
              Delete my palette
            </Button>
          </ResultPanel>
        )}
        {!palette && !analyse.isPending && (
          <ResultPanel>
            <h2 className="font-display text-2xl">Which colours light you up?</h2>
            <p className="mt-2 text-ink-muted">
              Upload a selfie and Styloom estimates your colour season and undertone, then suggests the shades to wear near your face. The stylist uses it too.
            </p>
          </ResultPanel>
        )}
      </div>
    </div>
  );
}

function TryOnTool() {
  const wardrobe = useWardrobe();
  const [photo, setPhoto] = useState<File | null>(null);
  const [garmentId, setGarmentId] = useState('');
  const withPhotos = (wardrobe.data ?? []).filter((item) => item.imageUrl && item.category !== 'accessory' && item.category !== 'footwear');
  const tryOn = useMutation({
    mutationFn: async () => ((await upload('/studio/try-on', photo!, { garmentId })) as { image: string }).image,
  });

  if (wardrobe.isSuccess && withPhotos.length === 0) {
    return (
      <ResultPanel>
        <h2 className="font-display text-2xl">Add a photo of a piece first</h2>
        <p className="mt-2 text-ink-muted">Try-on uses the photos in your wardrobe. Add a top, dress or ethnic piece with a photo.</p>
        <Link to="/wardrobe" className={buttonClasses('primary', 'md', 'mt-5')}>
          <Shirt className="size-5" aria-hidden="true" />
          Go to wardrobe
        </Link>
      </ResultPanel>
    );
  }

  return (
    <div className="grid gap-6 md:grid-cols-[18rem_1fr]">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (photo && garmentId) tryOn.mutate();
        }}
        className="flex flex-col gap-4"
      >
        <PhotoPicker label="Your photo" hint="Stand facing the camera, full or half length" photo={photo} onChange={setPhoto} />
        <SelectField label="Piece to try on" value={garmentId} onChange={(event) => setGarmentId(event.target.value)}>
          <option value="">Choose from your wardrobe…</option>
          {withPhotos.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </SelectField>
        <Button type="submit" disabled={!photo || !garmentId} loading={tryOn.isPending}>
          <Sparkles className="size-4" aria-hidden="true" />
          Try it on
        </Button>
        <p className="text-xs text-ink-subtle">Neither photo is stored. The result is AI-generated and may not match the real fit.</p>
        {tryOn.isError && <InlineError>{errorMessage(tryOn.error)}</InlineError>}
      </form>
      <div aria-live="polite">
        {tryOn.isPending && <Spinner label="Dressing you up… this can take up to a minute" />}
        {tryOn.data && !tryOn.isPending && (
          <ResultPanel>
            <img src={tryOn.data} alt="AI-generated preview of you wearing the chosen piece" className="mx-auto max-h-[36rem] rounded-lg" />
            <a href={tryOn.data} download="styloom-try-on.png" className={buttonClasses('secondary', 'sm', 'mt-4')}>
              <Download className="size-4" aria-hidden="true" />
              Download
            </a>
          </ResultPanel>
        )}
      </div>
    </div>
  );
}

export function Studio() {
  const [tab, setTab] = useState<Tab>('feedback');
  return (
    <>
      <PageHeader title="Studio" description="Photo tools: get honest feedback on an outfit, find your colours, or preview a piece on you." />
      <div role="tablist" aria-label="Studio tools" className="-mx-4 mt-8 flex gap-1 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:px-0">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            id={`tab-${id}`}
            role="tab"
            type="button"
            aria-selected={tab === id}
            aria-controls={`panel-${id}`}
            onClick={() => setTab(id)}
            className={cx(
              '-mb-px flex shrink-0 items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium',
              tab === id ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-ink-muted hover:text-ink',
            )}
          >
            <Icon className="size-4" aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="mt-6">
        {tab === 'feedback' && <FeedbackTool />}
        {tab === 'palette' && <PaletteTool />}
        {tab === 'try-on' && <TryOnTool />}
      </div>
    </>
  );
}
