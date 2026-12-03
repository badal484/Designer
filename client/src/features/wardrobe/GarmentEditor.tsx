import { ImagePlus, Sparkles, Trash2 } from 'lucide-react';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { SelectField, TextArea, TextField } from '../../components/ui/Field';
import { InlineError } from '../../components/ui/States';
import { Spinner } from '../../components/ui/Spinner';
import { ApiError, errorMessage } from '../../lib/api';
import { cx } from '../../lib/cx';
import { PHOTO_ACCEPT, PhotoError, preparePhoto } from '../../lib/photo';
import { CATEGORIES, FORMALITY_LABELS, type Garment, type GarmentFields, type GarmentTags, SEASONS } from '../../lib/types';
import { useDeleteGarment, useSaveGarment, useTagPhoto } from './queries';


// Lists are edited as comma-separated text and split on save.
interface FormState extends Omit<GarmentFields, 'colors' | 'occasions' | 'category' | 'price'> {
  category: GarmentFields['category'] | '';
  colors: string;
  occasions: string;
  price: string;
}

const toForm = (garment?: Garment): FormState => ({
  name: garment?.name ?? '',
  category: garment?.category ?? '',
  colors: garment?.colors.join(', ') ?? '',
  pattern: garment?.pattern ?? '',
  seasons: garment?.seasons ?? [],
  occasions: garment?.occasions.join(', ') ?? '',
  formality: garment?.formality ?? 3,
  brand: garment?.brand ?? '',
  notes: garment?.notes ?? '',
  price: garment?.price == null ? '' : String(garment.price),
});

const splitList = (text: string) => [...new Set(text.split(',').map((part) => part.trim().toLowerCase()).filter(Boolean))];

/** True when the user kept every AI suggestion as it was. */
function matchesTags(form: FormState, tags: GarmentTags | null) {
  if (!tags) return false;
  const same = (a: string[], b: string[]) => a.length === b.length && a.every((value, index) => value === b[index]);
  return (
    form.name.trim() === tags.name &&
    form.category === tags.category &&
    same(splitList(form.colors), tags.colors) &&
    form.pattern.trim() === tags.pattern &&
    same([...form.seasons].sort(), [...tags.seasons].sort()) &&
    same(splitList(form.occasions), tags.occasions) &&
    form.formality === tags.formality
  );
}

interface Photo {
  file: File;
  url: string;
}

export function GarmentEditor({ garment, onClose }: { garment?: Garment; onClose: () => void }) {
  const [form, setForm] = useState<FormState>(() => toForm(garment));
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [aiTags, setAiTags] = useState<GarmentTags | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const save = useSaveGarment();
  const remove = useDeleteGarment();
  const tag = useTagPhoto();

  // Free the preview's memory when it is replaced or the dialog closes.
  const photoUrl = photo?.url;
  useEffect(() => () => {
    if (photoUrl) URL.revokeObjectURL(photoUrl);
  }, [photoUrl]);

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((current) => ({ ...current, [key]: value }));

  const runTagging = (file: File) => {
    tag.mutate(file, {
      onSuccess: (tags) => {
        setAiTags(tags);
        setForm((current) => ({
          ...current,
          name: tags.name,
          category: tags.category,
          colors: tags.colors.join(', '),
          pattern: tags.pattern,
          seasons: tags.seasons,
          occasions: tags.occasions.join(', '),
          formality: tags.formality,
        }));
      },
    });
  };

  const choosePhoto = async (chosen: File | undefined) => {
    if (!chosen) return;
    setPhotoError(null);
    let file: File;
    try {
      file = await preparePhoto(chosen);
    } catch (err) {
      setPhotoError(err instanceof PhotoError ? err.message : "That photo couldn't be used. Try another one.");
      return;
    }
    setPhoto({ file, url: URL.createObjectURL(file) });
    setRemovePhoto(false);
    // New items get tagged straight away; when editing, tagging is opt-in.
    if (!garment) runTagging(file);
  };

  const fieldErrors = save.error instanceof ApiError ? save.error.fieldErrors() : {};

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!form.category) return;
    save.mutate(
      {
        id: garment?.id,
        photo: photo?.file,
        fields: {
          name: form.name,
          category: form.category,
          colors: splitList(form.colors),
          pattern: form.pattern,
          seasons: form.seasons,
          occasions: splitList(form.occasions),
          formality: form.formality,
          brand: form.brand,
          notes: form.notes,
          price: form.price.trim() === '' ? null : Math.round(Number(form.price)),
          aiTagged: aiTags ? matchesTags(form, aiTags) : (garment?.aiTagged ?? false),
          ...(garment && removePhoto ? { removeImage: true } : {}),
        },
      },
      { onSuccess: onClose },
    );
  };

  const previewUrl = photo?.url ?? (removePhoto ? null : garment?.imageUrl);
  const busy = save.isPending || remove.isPending;

  return (
    <Dialog
      title={garment ? 'Edit item' : 'Add to your wardrobe'}
      onClose={onClose}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          {garment ? (
            confirmDelete ? (
              <span className="flex items-center gap-2 text-sm">
                Delete for good?
                <Button variant="danger" size="sm" loading={remove.isPending} onClick={() => remove.mutate(garment.id, { onSuccess: onClose })}>
                  Yes, delete
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>
                  Keep
                </Button>
              </span>
            ) : (
              <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(true)} disabled={busy}>
                <Trash2 className="size-4" aria-hidden="true" />
                Delete
              </Button>
            )
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" form="garment-form" loading={save.isPending} disabled={busy || tag.isPending || !form.category}>
              {garment ? 'Save changes' : 'Add item'}
            </Button>
          </div>
        </div>
      }
    >
      <form id="garment-form" onSubmit={submit} className="grid gap-6 sm:grid-cols-[13rem_1fr]">
        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              choosePhoto(event.dataTransfer.files[0]);
            }}
            className={cx(
              'relative grid aspect-[4/3] w-full place-items-center sm:aspect-[4/5] overflow-hidden rounded-lg border-2 border-dashed text-ink-muted transition-colors',
              previewUrl ? 'border-transparent' : 'border-line-strong bg-sunken hover:border-indigo-600 hover:text-indigo-700',
            )}
            aria-label={previewUrl ? 'Change photo' : 'Add a photo'}
          >
            {previewUrl ? (
              <img src={previewUrl} alt="" className="size-full object-cover" />
            ) : (
              <span className="flex flex-col items-center gap-2 px-4 text-center text-sm">
                <ImagePlus className="size-8" aria-hidden="true" />
                Add a photo
                <span className="text-xs">JPEG, PNG or WebP, up to 5 MB</span>
              </span>
            )}
            {tag.isPending && (
              <span className="absolute inset-0 grid place-items-center bg-surface/80 text-indigo-700">
                <Spinner label="Tagging with AI…" />
              </span>
            )}
          </button>
          <input
            ref={fileInput}
            type="file"
            accept={PHOTO_ACCEPT}
            className="sr-only"
            tabIndex={-1}
            onChange={(event) => {
              void choosePhoto(event.target.files?.[0]);
              event.target.value = ''; // allow choosing the same file again
            }}
          />
          {photoError && <InlineError>{photoError}</InlineError>}
          {photo && garment && !tag.isPending && (
            <Button variant="secondary" size="sm" onClick={() => runTagging(photo.file)}>
              <Sparkles className="size-4" aria-hidden="true" />
              Tag this photo with AI
            </Button>
          )}
          {previewUrl && garment && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setPhoto(null);
                setRemovePhoto(true);
              }}
            >
              Remove photo
            </Button>
          )}
        </div>

        <div className="flex flex-col gap-4">
          {tag.isError && (
            <InlineError>{errorMessage(tag.error)} You can still fill in the details yourself.</InlineError>
          )}
          {aiTags && !tag.isPending && (
            <p className="flex items-center gap-2 rounded-md bg-indigo-50 px-3 py-2 text-sm text-indigo-700">
              <Sparkles className="size-4 shrink-0" aria-hidden="true" />
              Filled in by AI. Check the details and change anything that's off.
            </p>
          )}
          <TextField
            label="Name"
            value={form.name}
            onChange={(event) => update('name', event.target.value)}
            placeholder="e.g. Olive cotton kurta"
            maxLength={80}
            required
            error={fieldErrors.name}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField
              label="Category"
              value={form.category}
              onChange={(event) => update('category', event.target.value as FormState['category'])}
              required
              error={fieldErrors.category}
            >
              <option value="" disabled>
                Choose…
              </option>
              {CATEGORIES.map((category) => (
                <option key={category.value} value={category.value}>
                  {category.label}
                </option>
              ))}
            </SelectField>
            <TextField label="Pattern" value={form.pattern} onChange={(event) => update('pattern', event.target.value)} placeholder="e.g. solid, striped" maxLength={40} />
          </div>
          <TextField
            label="Colours"
            hint="Separate with commas, main colour first."
            value={form.colors}
            onChange={(event) => update('colors', event.target.value)}
            placeholder="e.g. olive, gold"
            error={fieldErrors.colors}
          />
          <TextField
            label="Occasions"
            hint="Separate with commas."
            value={form.occasions}
            onChange={(event) => update('occasions', event.target.value)}
            placeholder="e.g. college, festive"
            error={fieldErrors.occasions}
          />

          <fieldset>
            <legend className="mb-1.5 text-sm font-medium">Seasons</legend>
            <div className="flex flex-wrap gap-2">
              {SEASONS.map((season) => {
                const checked = form.seasons.includes(season.value);
                return (
                  <label
                    key={season.value}
                    className={cx(
                      'cursor-pointer rounded-full border px-3 py-1.5 text-sm transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-indigo-600',
                      checked ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-line-strong text-ink-muted hover:bg-sunken',
                    )}
                  >
                    <input
                      type="checkbox"
                      className="sr-only"
                      checked={checked}
                      onChange={() =>
                        update('seasons', checked ? form.seasons.filter((s) => s !== season.value) : [...form.seasons, season.value])
                      }
                    />
                    {season.label}
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="formality" className="flex justify-between text-sm font-medium">
              Dressiness
              <span className="font-normal text-ink-muted">{FORMALITY_LABELS[form.formality - 1]}</span>
            </label>
            <input
              id="formality"
              type="range"
              min={1}
              max={5}
              step={1}
              value={form.formality}
              onChange={(event) => update('formality', Number(event.target.value))}
              aria-valuetext={FORMALITY_LABELS[form.formality - 1]}
              className="accent-indigo-600"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Brand (optional)" value={form.brand} onChange={(event) => update('brand', event.target.value)} maxLength={60} />
            <TextField
              label="Price paid, ₹ (optional)"
              type="number"
              inputMode="numeric"
              min={0}
              max={1000000}
              step={1}
              value={form.price}
              onChange={(event) => update('price', event.target.value)}
              hint="Used for cost per wear in Insights."
              error={fieldErrors.price}
            />
          </div>
          <TextArea label="Notes (optional)" value={form.notes} onChange={(event) => update('notes', event.target.value)} maxLength={500} placeholder="Fit, where you bought it, what it goes with…" />

          {save.isError && <InlineError>{errorMessage(save.error)}</InlineError>}
          {remove.isError && <InlineError>{errorMessage(remove.error)}</InlineError>}
        </div>
      </form>
    </Dialog>
  );
}
