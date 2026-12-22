'use client';

import { useState } from 'react';
import { API_BASE } from '@/lib/api';

type Entry = { status: string; label: string; at: string; reason?: string | null };

export default function OrderTimeline({ orderId, token }: { orderId: number; token: string }) {
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [error, setError] = useState('');

  async function toggle() {
    if (open) { setOpen(false); return; }
    setOpen(true);
    if (entries) return;
    try {
      const res = await fetch(`${API_BASE}/orders/${orderId}/timeline`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error?.message ?? 'Không tải được dòng thời gian');
      setEntries(data.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không tải được dòng thời gian');
    }
  }

  return (
    <div className="mt-2">
      <button type="button" onClick={toggle} aria-expanded={open}
        className="text-sm font-semibold text-teal underline">
        {open ? 'Ẩn dòng thời gian' : 'Xem dòng thời gian'}
      </button>
      {open && error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      {open && !entries && !error && <p className="mt-2 text-sm text-muted">Đang tải…</p>}
      {open && entries && (
        <ol className="mt-3 space-y-0 border-l-2 border-cardline pl-4">
          {entries.map((entry, i) => {
            const current = i === entries.length - 1;
            return (
              <li key={`${entry.status}-${entry.at}-${i}`} className="relative pb-3 last:pb-0">
                <span aria-hidden className={`absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full ${current ? 'bg-petrol' : 'bg-teal'}`} />
                <p className={`text-sm ${current ? 'font-bold text-ink' : 'text-ink'}`}>{entry.label}</p>
                <p className="text-xs text-muted">
                  {new Date(entry.at).toLocaleString('vi-VN')}
                </p>
                {entry.reason && <p className="text-xs text-muted">Lý do: {entry.reason}</p>}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
