'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';

export interface SearchableOption {
  value: string;
  label: string;
  hint?: string;
}

export function unaccent(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

/**
 * O chon co tim kiem theo mau combobox WAI-ARIA: go de loc (khong dau van khop),
 * mui ten len/xuong, Enter chon, Escape dong, xoa chon duoc.
 */
export default function SearchableSelect({
  label, placeholder, options, value, onChange, disabled, required, hideLabel,
}: {
  label: string;
  hideLabel?: boolean;
  placeholder: string;
  options: SearchableOption[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  required?: boolean;
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  const selected = options.find((o) => o.value === value);
  const filtered = useMemo(() => {
    const q = unaccent(query.trim());
    const list = q
      ? options.filter((o) => unaccent(o.label + ' ' + (o.hint ?? '')).includes(q))
      : options;
    return list.slice(0, 30);
  }, [options, query]);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  function choose(option: SearchableOption) {
    onChange(option.value);
    setQuery('');
    setOpen(false);
  }

  return (
    <div ref={rootRef} className="relative">
      <label className="block text-sm font-semibold text-ink">
        {!hideLabel && label}
        <span className={`relative block ${hideLabel ? '' : 'mt-1'}`}>
          <input
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-label={label}
            disabled={disabled}
            required={required && !value}
            placeholder={selected ? selected.label : placeholder}
            value={open ? query : selected ? selected.label : query}
            onFocus={() => { setOpen(true); setQuery(''); setHighlight(0); }}
            onChange={(e) => { setQuery(e.target.value); setOpen(true); setHighlight(0); }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault(); setOpen(true);
                setHighlight((h) => Math.min(h + 1, filtered.length - 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setHighlight((h) => Math.max(h - 1, 0));
              } else if (e.key === 'Enter' && open && filtered[highlight]) {
                e.preventDefault(); choose(filtered[highlight]);
              } else if (e.key === 'Escape') {
                setOpen(false); setQuery('');
              }
            }}
            className="h-full min-h-[50px] w-full rounded-xl border border-cardline bg-white px-4 py-3 pr-16 font-normal text-ink outline-none focus:border-petrol disabled:opacity-60"
          />
          {value && !disabled && (
            <button type="button" aria-label={`Xóa chọn ${label}`}
              onClick={() => { onChange(''); setQuery(''); }}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full px-2 py-1 text-sm font-semibold text-teal hover:bg-pagebg">
              Xóa
            </button>
          )}
        </span>
      </label>
      {open && !disabled && (
        <ul id={listId} role="listbox"
          className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-xl border border-cardline bg-white py-1 shadow-lg">
          {filtered.length === 0 ? (
            <li className="px-4 py-2 text-sm text-muted">Không tìm thấy kết quả khớp.</li>
          ) : filtered.map((o, i) => (
            <li key={o.value} role="option" aria-selected={o.value === value}>
              <button type="button" onMouseDown={(e) => { e.preventDefault(); choose(o); }}
                onMouseEnter={() => setHighlight(i)}
                className={`block w-full px-4 py-2 text-left text-sm text-ink ${
                  i === highlight ? 'bg-pagebg' : ''} ${o.value === value ? 'font-bold' : ''}`}>
                {o.label}
                {o.hint && <span className="block text-xs text-muted">{o.hint}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
