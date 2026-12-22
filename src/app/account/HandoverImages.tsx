'use client';

import { useEffect, useState } from 'react';
import { API_BASE } from '@/lib/api';

type HandoverImage = { id: number; side: string; uploadedBy: number; createdAt: string };

/** Anh xac nhan ban giao: chi hai phia don xem; file tai qua API co xac thuc. */
export default function HandoverImages({ orderId, token, canUpload }: {
  orderId: number;
  token: string;
  canUpload: boolean;
}) {
  const [images, setImages] = useState<HandoverImage[]>([]);
  const [urls, setUrls] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const created: string[] = [];
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/orders/${orderId}/handover-images`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const body = await res.json().catch(() => null);
        if (!res.ok || cancelled) return;
        const list: HandoverImage[] = body.data ?? [];
        setImages(list);
        const next: Record<number, string> = {};
        for (const image of list) {
          const fileRes = await fetch(
            `${API_BASE}/orders/${orderId}/handover-images/${image.id}/file`,
            { headers: { Authorization: `Bearer ${token}` } });
          if (fileRes.ok) {
            const url = URL.createObjectURL(await fileRes.blob());
            created.push(url);
            next[image.id] = url;
          }
        }
        if (!cancelled) setUrls(next);
      } catch {
        // Anh ban giao la bo sung; loi tai khong chan luong don.
      }
    })();
    return () => {
      cancelled = true;
      created.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [orderId, token, revision]);

  async function add(files: FileList | null) {
    if (!files || files.length === 0) return;
    setBusy(true);
    setError('');
    try {
      const form = new FormData();
      Array.from(files).slice(0, 3).forEach((f) => form.append('files', f));
      const res = await fetch(`${API_BASE}/orders/${orderId}/handover-images`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error?.message ?? 'Tải ảnh bàn giao thất bại');
      setRevision((v) => v + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Tải ảnh bàn giao thất bại');
    } finally {
      setBusy(false);
    }
  }

  if (images.length === 0 && !canUpload) return null;
  return (
    <div className="mt-3">
      <p className="text-sm font-semibold text-ink">Ảnh bàn giao</p>
      {images.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2">
          {images.map((image) => (
            <li key={image.id} className="w-20">
              {urls[image.id] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={urls[image.id]}
                  alt={image.side === 'SELLER' ? 'Ảnh người bán giao sách' : 'Ảnh người mua nhận sách'}
                  className="aspect-[4/3] w-20 rounded-lg object-cover" />
              ) : (
                <div className="flex aspect-[4/3] w-20 items-center justify-center rounded-lg bg-mint-bg text-xs text-muted">Đang tải</div>
              )}
              <p className="mt-1 text-center text-xs text-muted">
                {image.side === 'SELLER' ? 'Người bán' : 'Người mua'}
              </p>
            </li>
          ))}
        </ul>
      )}
      {canUpload && (
        <label className="mt-2 inline-block cursor-pointer rounded-[10px] border border-teal px-4 py-1.5 text-sm font-semibold text-teal">
          {busy ? 'Đang tải…' : 'Đính ảnh bàn giao'}
          <input type="file" accept="image/jpeg,image/png" multiple className="sr-only" disabled={busy}
            onChange={(e) => { void add(e.target.files); e.target.value = ''; }} />
        </label>
      )}
      <p className="mt-1 text-xs text-muted">Tối đa 3 ảnh mỗi phía, chỉ hai bên trong đơn và quản trị xem được.</p>
      {error && <p role="alert" className="mt-1 text-sm font-medium text-red-700">{error}</p>}
    </div>
  );
}
