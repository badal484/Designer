import { Footprints, Gem, Shirt } from 'lucide-react';
import { cx } from '../../lib/cx';
import type { OutfitPiece } from '../../lib/types';

function Tile({ piece }: { piece: OutfitPiece }) {
  const Icon = piece.category === 'footwear' ? Footprints : piece.category === 'accessory' ? Gem : Shirt;
  return (
    <div className="relative size-full overflow-hidden rounded-md bg-sunken">
      {piece.imageUrl ? (
        <img src={piece.imageUrl} alt="" loading="lazy" className="size-full object-cover" />
      ) : (
        <div className="grid size-full place-items-center text-ink-subtle" aria-hidden="true">
          <Icon className="size-7" strokeWidth={1.25} />
        </div>
      )}
    </div>
  );
}

/** The pieces of an outfit as a small photo grid; names are listed for screen readers. */
export function OutfitCollage({ pieces, className }: { pieces: OutfitPiece[]; className?: string }) {
  const shown = pieces.slice(0, 4);
  // 1 piece fills the square; 2 sit side by side; 3 put the first one tall on the left; 4 make a 2×2 grid.
  const layout = ['grid-cols-1 grid-rows-1', 'grid-cols-1 grid-rows-1', 'grid-cols-2 grid-rows-1', 'grid-cols-2 grid-rows-2', 'grid-cols-2 grid-rows-2'][shown.length];
  return (
    <div className={cx('grid aspect-square gap-1 overflow-hidden', layout, className)}>
      <span className="sr-only">{pieces.map((piece) => piece.name).join(', ')}</span>
      {shown.map((piece, index) => (
        <div key={piece.id} className={cx('min-h-0', shown.length === 3 && index === 0 && 'row-span-2')} aria-hidden="true">
          <Tile piece={piece} />
        </div>
      ))}
    </div>
  );
}

export function PieceList({ pieces }: { pieces: OutfitPiece[] }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {pieces.map((piece) => (
        <li key={piece.id} className="rounded-full bg-sunken px-2.5 py-0.5 text-xs text-ink-muted">
          {piece.name}
        </li>
      ))}
    </ul>
  );
}
