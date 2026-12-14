import { useRef, useState, type DragEvent } from 'react';
import type { Task, TaskStatus } from '@/lib/api';

/** Where the dragged card would land: before a card, or at the end of the column. */
export type DropSpot = { status: TaskStatus; beforeId: string | null };
type Card = { id: string; height: number };
export type Drag = Card & DropSpot;

/**
 * Dragging cards between columns with the browser's own drag and drop. The card itself stays mounted (hidden) while it is
 * dragged, because a drag whose source leaves the page never reports its end; the board shows a gap at `drag` instead.
 * `card` is what is being dragged; `drag` only draws it, and can be a render behind the pointer.
 */
export function useBoardDrag(onMove: (id: string, spot: DropSpot) => void) {
  const card = useRef<Card | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);

  const end = () => {
    card.current = null;
    setDrag(null);
  };

  const cardProps = (task: Task) => ({
    draggable: true,
    onDragStart: (event: DragEvent<HTMLElement>) => {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', task.id);
      card.current = { id: task.id, height: event.currentTarget.offsetHeight };
      const spot = { status: task.status, beforeId: nextCardId(event.currentTarget) };
      // After the browser took its picture of the card; hiding it right away would cancel the drag.
      setTimeout(() => setDrag((shown) => shown ?? (card.current && { ...card.current, ...spot })));
    },
    onDragEnd: end,
  });

  const columnProps = (status: TaskStatus) => ({
    onDragOver: (event: DragEvent<HTMLElement>) => {
      if (!card.current) return;
      event.preventDefault();
      const next = { ...card.current, status, beforeId: cardBelow(event.currentTarget, event.clientY, card.current.id) };
      if (drag?.status !== next.status || drag.beforeId !== next.beforeId) setDrag(next);
    },
    onDrop: (event: DragEvent<HTMLElement>) => {
      if (!card.current) return;
      event.preventDefault();
      const { id } = card.current;
      onMove(id, { status, beforeId: cardBelow(event.currentTarget, event.clientY, id) });
      end();
    },
  });

  return { drag, cardProps, columnProps };
}

function nextCardId(card: HTMLElement): string | null {
  const next = card.nextElementSibling as HTMLElement | null;
  return next?.dataset.flip ?? null;
}

/** offsetTop is where a card belongs, whatever glide it is in the middle of; the column is its offset parent. */
function cardBelow(column: HTMLElement, clientY: number, draggedId: string): string | null {
  const y = clientY - column.getBoundingClientRect().top;
  const cards = [...column.querySelectorAll<HTMLElement>('[data-flip]')];
  const below = cards.find((card) => card.dataset.flip !== draggedId && y < card.offsetTop + card.offsetHeight / 2);
  return below?.dataset.flip ?? null;
}
