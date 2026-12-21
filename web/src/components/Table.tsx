import { useEffect, useRef, type KeyboardEvent, type MouseEvent } from 'react';
import { Table as MuiTable, type SxProps, type TableProps, type Theme } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { BRAND } from '../theme';
import { useIsPhone } from './useIsPhone';

const CONTROLS = 'a, button, input, label, select, textarea, [role="button"], [role="combobox"]';
/** A column headed by a day number or date: in an opened row these sit side by side as small tiles. */
const DAY_HEADING = /^\d/;

/** The heading over each column, following merged header cells; the lowest heading in a column wins. */
function headings(table: HTMLTableElement) {
  const out: string[] = [];
  const taken: boolean[][] = [];
  Array.from(table.tHead?.rows ?? []).forEach((row, r) => {
    let col = 0;
    for (const th of Array.from(row.cells)) {
      while (taken[r]?.[col]) col++;
      // The heading's own words, so a unit or caption under them is left out. React splits "Amount ({currency})" into
      // several text nodes; a heading that is only an element (a link, say) uses that element's text.
      const own = Array.from(th.childNodes).filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent).join('');
      const text = (own.trim() || th.firstElementChild?.textContent || '').trim();
      for (let c = col; c < col + th.colSpan; c++) {
        for (let down = r; down < r + th.rowSpan; down++) (taken[down] ??= [])[c] = true;
        if (text) out[c] = text;
      }
      col += th.colSpan;
    }
  });
  return out;
}

/** Marks up the rows with what the phone styles and taps need: labels, which cell heads the row, what stays hidden. */
function describe(table: HTMLTableElement, alwaysOpen: boolean) {
  const names = headings(table);
  for (const body of Array.from(table.tBodies)) {
    for (const row of Array.from(body.rows)) {
      const cells = Array.from(row.cells);
      const lone = cells.length < 2;
      const picks = cells.filter((c) => !c.querySelector('input[type="checkbox"]:only-child, .MuiCheckbox-root'));
      const primary = cells.find((c) => c.hasAttribute('data-primary')) ?? picks[0] ?? cells[0];
      let col = 0;
      let hidden = false;
      for (const cell of cells) {
        const role = lone || cell === primary ? 'primary'
          : cell.hasAttribute('data-keep') ? 'keep'
          : cell.querySelector(':scope > .MuiCheckbox-root') ? 'select' : 'detail';
        cell.dataset.role = role;
        cell.dataset.label = names[col] ?? '';
        cell.toggleAttribute('data-day', role === 'detail' && DAY_HEADING.test(cell.dataset.label));
        // A column of buttons needs no label: it becomes the foot of the card.
        cell.toggleAttribute('data-actions', role === 'detail' && ['', 'Actions'].includes(cell.dataset.label)
          && !!cell.querySelector('button, a'));
        if (role === 'detail') hidden = true;
        col += cell.colSpan;
      }
      row.toggleAttribute('data-expandable', hidden && !alwaysOpen);
      row.toggleAttribute('data-lone', lone);
      if (alwaysOpen || lone) row.setAttribute('data-open', '');
      if (hidden && !alwaysOpen) {
        primary.tabIndex = 0;
        primary.setAttribute('aria-expanded', String(row.hasAttribute('data-open')));
      }
    }
  }
}

function setOpen(row: Element, open: boolean) {
  row.toggleAttribute('data-open', open);
  row.querySelector(':scope > [data-role="primary"]')?.setAttribute('aria-expanded', String(open));
}

/** Doubled `&` so the card layout wins over a page's own cell padding and alignment. */
const card = '&& > tbody > tr';
const tint = (strength: number) => (t: Theme) => alpha(t.palette.primary.main, strength);
const primaryColour = (t: Theme) => t.palette.primary.main;
const CHEVRON = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M7 10l5 5 5-5' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center / contain no-repeat`;
const open = `${card}[data-expandable][data-open]`;
const phoneStyles: SxProps<Theme> = {
  '@media screen and (max-width: 899.95px)': {
    '&, & > tbody': { display: 'block', width: '100%' },
    // The headings become each value's label. Only a "select all" box is worth keeping.
    '& > thead': { display: 'none' },
    '& > thead:has(input[type="checkbox"])': {
      display: 'block',
      '& > tr, & > tr > th': { display: 'none' },
      '& > tr:first-of-type': { display: 'block' },
      '& > tr > th:has(input[type="checkbox"])': {
        display: 'block', width: 'auto !important', border: 0, bgcolor: 'transparent', whiteSpace: 'nowrap', pl: 2.5,
        '&::after': { content: '"Select all"' },
      },
    },
    '@keyframes cardReveal': { from: { opacity: 0, transform: 'translateY(-4px)' } },

    /* the card */
    [card]: {
      display: 'flex', flexWrap: 'wrap', alignItems: 'stretch', position: 'relative', overflow: 'hidden', mx: 1.5, my: 1.25,
      bgcolor: '#fff', border: `1px solid ${BRAND.border}`, borderRadius: '12px', boxShadow: BRAND.cardShadow,
      transition: 'border-color .15s',
    },
    [`${card} > td`]: {
      position: 'relative !important', width: '100% !important', minWidth: '0 !important', maxWidth: 'none !important',
      border: 0, boxSizing: 'border-box', textAlign: 'left', whiteSpace: 'normal', overflowWrap: 'anywhere',
      py: 1.25, px: 2, fontSize: 14,
    },

    /* its heading */
    [`${card} > td[data-role="primary"]`]: {
      display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'flex-start', flex: 1,
      width: 'auto !important', minHeight: 56, py: 1, pr: 6, fontSize: 15, fontWeight: 600,
    },
    [`${card}[data-expandable] > td[data-role="primary"]`]: {
      cursor: 'pointer', WebkitTapHighlightColor: 'transparent', '&:active': { bgcolor: tint(0.08) },
    },
    [`${card} > td[data-role="select"]`]: {
      order: -1, display: 'flex', alignItems: 'center', width: '52px !important', pr: 0, pl: 1,
    },
    [`${card} > td[data-role="select"] ~ td[data-role="primary"]`]: { pl: 0.5 },
    [`${card}[data-expandable]::after`]: {
      content: '""', position: 'absolute', right: 14, top: 16, width: 24, height: 24, pointerEvents: 'none',
      bgcolor: BRAND.muted, mask: CHEVRON, WebkitMask: CHEVRON, transition: 'transform .2s',
    },
    [open]: { borderColor: tint(0.5) },
    [`${open}::after`]: { transform: 'rotate(180deg)', bgcolor: primaryColour },
    [`${open} > td[data-role="primary"], ${open} > td[data-role="select"]`]: { bgcolor: tint(0.07) },

    /* the rest: label on the left, value on the right, a line between */
    [`${card} > td[data-role="detail"]`]: { display: 'none', order: 2 },
    [`${card}[data-open] > td[data-role="detail"]`]: {
      display: 'block', flexBasis: '100%', pl: '36%', textAlign: 'right', fontWeight: 500, color: BRAND.text,
      borderTop: `1px solid ${BRAND.border}`, animation: 'cardReveal .18s ease',
    },
    [`${card}[data-open] > td[data-role="detail"]:empty`]: { display: 'none' },
    [`${card}[data-open] > td[data-role="detail"]::before`]: {
      content: 'attr(data-label)', position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', width: '31%',
      textAlign: 'left', fontSize: 13, fontWeight: 400, color: BRAND.muted,
    },
    [`${card} > td > .MuiStack-root`]: { justifyContent: 'flex-end' },
    [`${card} > td[data-role="primary"] > .MuiStack-root`]: { justifyContent: 'flex-start' },
    '@media (prefers-reduced-motion: reduce)': { [`${card} > td, ${card}::after`]: { animation: 'none', transition: 'none' } },

    /* buttons at the foot of the card */
    [`${card}[data-open] > td[data-actions]`]: {
      pl: 2, py: 0.75, bgcolor: tint(0.03),
      '&::before': { content: 'none' },
      '& > .MuiButton-root': { width: '100%', minHeight: 44 },
      '& .MuiIconButton-root': { width: 44, height: 44 },
    },

    /* controls people act on, always in view */
    [`${card} > td[data-role="keep"]`]: {
      order: 1, flexBasis: '100%', pt: 0.5, pb: 1.5,
      '& > .MuiStack-root': { justifyContent: 'flex-start' },
      '& > .MuiStack-root > .MuiButtonBase-root': { flex: 1, height: 44 },
    },
    [`${open} > td[data-role="keep"]`]: { pt: 1.5 },

    /* a day-by-day grid: small tiles, five to a row */
    [`${card}[data-expandable][data-open] > td[data-day]`]: {
      flexBasis: '20%', width: '20% !important', px: 0.25, py: 0.75, textAlign: 'center', border: 0,
      '& > *': { mx: 'auto' },
      '&::before': {
        content: 'attr(data-label)', position: 'static', transform: 'none', display: 'block', width: 'auto',
        textAlign: 'center', fontSize: 11, mb: 0.25,
      },
    },

    /* a row that is a message, such as "nothing found", is not a card */
    [`${card}[data-lone]`]: { display: 'block', border: 0, boxShadow: 'none', bgcolor: 'transparent' },
    [`${card}[data-lone] > td`]: { display: 'block', textAlign: 'center', fontWeight: 400, pr: 2 },
  },
};

/**
 * MUI's table, which on a phone shows each row as a card headed by its main value; tapping it shows the rest.
 * The first column heads the row unless a cell has `data-primary`. A cell with `data-keep` (something people act on,
 * such as the attendance toggle) is always visible. `phone="open"` is for tables being edited: nothing is hidden.
 */
export function Table({ phone: mode = 'collapse', sx, ...props }: TableProps & { phone?: 'collapse' | 'open' }) {
  const phone = useIsPhone();
  const ref = useRef<HTMLTableElement>(null);

  // Rows arrive and change after the first render, often without this component rendering again.
  useEffect(() => {
    const table = ref.current;
    if (!table || !phone) return;
    const update = () => describe(table, mode === 'open');
    update();
    const watch = new MutationObserver(update);
    watch.observe(table, { childList: true, subtree: true });
    return () => {
      watch.disconnect();
      table.querySelectorAll('[tabindex="0"][data-role]').forEach((c) => c.removeAttribute('tabindex'));
    };
  }, [phone, mode]);

  /** The row a tap or key press belongs to, if it can open and close. */
  function rowOf(target: EventTarget) {
    const row = (target as Element).closest('tr[data-expandable]');
    return phone && row && row.closest('table') === ref.current ? row : null;
  }

  function onClickCapture(e: MouseEvent<HTMLTableElement>) {
    const row = rowOf(e.target);
    const cell = (e.target as Element).closest('td');
    if (!row || cell?.dataset.role === 'select' || cell?.dataset.role === 'keep') return;
    const open = row.hasAttribute('data-open');
    // A first tap only opens the row, even on a link; once open, links and the row's own action work as usual.
    if (open && !(cell?.dataset.role === 'primary' && !(e.target as Element).closest(CONTROLS))) return;
    e.preventDefault();
    e.stopPropagation();
    setOpen(row, !open);
  }

  function onKeyDown(e: KeyboardEvent<HTMLTableElement>) {
    const row = rowOf(e.target);
    if (!row || (e.key !== 'Enter' && e.key !== ' ') || (e.target as HTMLElement).dataset.role !== 'primary') return;
    e.preventDefault();
    setOpen(row, !row.hasAttribute('data-open'));
  }

  return (
    <MuiTable {...props} ref={ref} onClickCapture={onClickCapture} onKeyDown={onKeyDown}
      sx={[phoneStyles, ...(Array.isArray(sx) ? sx : [sx])]} />
  );
}
