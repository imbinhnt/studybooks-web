'use client';

import { useState } from 'react';
import { API_BASE } from '@/lib/api';
import type { ListingImage } from '@/lib/listings';

/** Quan ly anh cua tin minh: them (toi da 5), xoa, doi thu tu, anh dau lam bia. */
export default function ListingImageEditor({ token, listingId, images, onChanged }: {
  token: string;
  listingId: number;
  images: ListingImage[];
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function call(path: string, init: RequestInit) {
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}${path}`, {
        ...init,
        headers: { Authorization: `Bearer ${token}`, ...(init.headers ?? {}) },
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error?.message ?? 'Thao tác ảnh thất bại');
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Thao tác ảnh thất bại');
    } finally {
      setBusy(false);
    }
  }

  async function add(files: FileList | null) {
    if (!files || files.length === 0) return;
    const form = new FormData();
    Array.from(files).slice(0, 5).forEach((f) => form.append('files', f));
    await call(`/me/listings/${listingId}/images`, { method: 'POST', body: form });
  }

  async function move(index: number, delta: number) {
    const ids = images.map((i) => i.id);
    const target = index + delta;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    await call(`/me/listings/${listingId}/images/order`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageIds: ids }),
    });
  }

  return (
    <div className="mt-3">
      <p className="text-sm font-semibold text-ink">Ảnh sách ({images.length}/5)</p>
      {images.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2">
          {images.map((image, index) => (
            <li key={image.id} className="relative w-20">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image.url} alt={index === 0 ? 'Ảnh bìa' : `Ảnh sách ${index + 1}`}
                className="aspect-[4/3] w-20 rounded-lg object-cover" />
              {index === 0 && (
                <span className="absolute left-1 top-1 rounded-full bg-petrol-deep/85 px-2 py-0.5 text-[10px] font-semibold text-white">Bìa</span>
              )}
              {image.illustration && (
                <span className="absolute bottom-6 left-1 rounded-full bg-petrol-deep/85 px-2 py-0.5 text-[10px] font-semibold text-white">Minh họa</span>
              )}
              <span className="mt-1 flex justify-between text-xs">
                <button type="button" disabled={busy || index === 0} aria-label="Đưa ảnh lên trước"
                  onClick={() => void move(index, -1)} className="font-semibold text-teal disabled:opacity-40">←</button>
                <button type="button" disabled={busy} aria-label="Xóa ảnh"
                  onClick={() => void call(`/me/listings/${listingId}/images/${image.id}`, { method: 'DELETE' })}
                  className="font-semibold text-red-700 disabled:opacity-40">Xóa</button>
                <button type="button" disabled={busy || index === images.length - 1} aria-label="Đưa ảnh xuống sau"
                  onClick={() => void move(index, 1)} className="font-semibold text-teal disabled:opacity-40">→</button>
              </span>
            </li>
          ))}
        </ul>
      )}
      {images.length < 5 && (
        <label className="mt-2 inline-block cursor-pointer rounded-[10px] border border-teal px-4 py-1.5 text-sm font-semibold text-teal">
          {busy ? 'Đang tải…' : 'Thêm ảnh'}
          <input type="file" accept="image/jpeg,image/png" multiple className="sr-only" disabled={busy}
            onChange={(e) => { void add(e.target.files); e.target.value = ''; }} />
        </label>
      )}
      <p className="mt-1 text-xs text-muted">JPEG hoặc PNG, mỗi ảnh tối đa 5 MB. Ảnh đầu tiên là ảnh bìa.</p>
      {error && <p role="alert" className="mt-1 text-sm font-medium text-red-700">{error}</p>}
    </div>
  );
}
