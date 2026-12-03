import { Footprints, Gem, Shirt, Sparkles } from 'lucide-react';
import { categoryLabel, type Garment } from '../../lib/types';
import { swatchFor } from './colors';

function PlaceholderIcon({ category }: { category: string }) {
  const props = { className: 'size-10', strokeWidth: 1.25 };
  if (category === 'footwear') return <Footprints {...props} />;
  if (category === 'accessory') return <Gem {...props} />;
  return <Shirt {...props} />;
}

export function GarmentCard({ garment, onOpen }: { garment: Garment; onOpen: () => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="group flex w-full flex-col overflow-hidden rounded-lg border border-line bg-surface text-left shadow-card transition hover:-translate-y-0.5 hover:border-line-strong hover:shadow-raised"
      >
        <div className="relative aspect-[4/5] w-full bg-sunken">
          {garment.imageUrl ? (
            <img
              src={garment.imageUrl}
              alt=""
              loading="lazy"
              className="size-full object-cover transition duration-300 group-hover:scale-[1.02]"
            />
          ) : (
            <div className="grid size-full place-items-center text-ink-subtle" aria-hidden="true">
              <PlaceholderIcon category={garment.category} />
            </div>
          )}
          {garment.aiTagged && (
            <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-surface/90 px-2 py-0.5 text-xs font-medium text-indigo-700 backdrop-blur">
              <Sparkles className="size-3" aria-hidden="true" />
              AI tagged
            </span>
          )}
        </div>
        <div className="flex flex-col gap-1 p-3">
          <span className="truncate font-medium text-ink">{garment.name}</span>
          <span className="flex items-center justify-between gap-2 text-sm text-ink-muted">
            {categoryLabel(garment.category)}
            {garment.colors.length > 0 && (
              <span className="flex -space-x-1" aria-label={`Colours: ${garment.colors.join(', ')}`}>
                {garment.colors.map((color) => {
                  const swatch = swatchFor(color);
                  return swatch ? (
                    <span key={color} className="size-3.5 rounded-full border border-line-strong" style={{ background: swatch }} />
                  ) : null;
                })}
              </span>
            )}
          </span>
        </div>
      </button>
    </li>
  );
}
