'use client';

import { useState } from 'react';

export type MyRating = {
  id: number;
  orderId: number;
  stars: number;
  comment: string | null;
  createdAt: string;
};

function starsText(stars: number): string {
  return '★'.repeat(stars) + '☆'.repeat(5 - stars);
}

export function OrderRating({ orderId, partnerName, token, existing, onRated }: {
  orderId: number;
  partnerName: string;
  token: string;
  existing: MyRating | undefined;
  onRated: (rating: MyRating) => void;
}) {
  const [stars, setStars] = useState(5);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [imageFiles, setImageFiles] = useState<File[]>([]);

  if (existing) {
    return (
      <p className="mt-3 rounded-xl bg-mint-bg px-4 py-3 text-sm text-ink">
        Bạn đã đánh giá {partnerName}:{' '}
        <span className="font-bold text-amber-deep" aria-label={`${existing.stars} trên 5 sao`}>
          {starsText(existing.stars)} {existing.stars}/5
        </span>
        {existing.comment && <span className="mt-1 block">“{existing.comment}”</span>}
      </p>
    );
  }

  async function submit() {
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/v1/orders/${orderId}/rating`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ stars, comment: comment.trim() || null }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error?.message ?? 'Gửi đánh giá thất bại');
      if (imageFiles.length > 0) {
        const form = new FormData();
        imageFiles.slice(0, 3).forEach((f) => form.append('files', f));
        const imgRes = await fetch(`/api/v1/orders/${orderId}/rating/images`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: form,
        });
        if (!imgRes.ok) {
          const imgBody = await imgRes.json().catch(() => null);
          throw new Error(imgBody?.error?.message ?? 'Đánh giá đã gửi nhưng ảnh chưa tải được');
        }
      }
      onRated(body.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gửi đánh giá thất bại');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 rounded-xl border border-cardline p-4">
      <p className="text-sm font-semibold text-ink">Đánh giá {partnerName}</p>
      <div className="mt-2 flex gap-1" role="radiogroup" aria-label={`Số sao đánh giá ${partnerName}`}>
        {[1, 2, 3, 4, 5].map((value) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={stars === value}
            aria-label={`${value} sao`}
            disabled={busy}
            onClick={() => setStars(value)}
            className={`px-1 text-2xl leading-none disabled:opacity-60 ${
              value <= stars ? 'text-amber-deep' : 'text-cardline'
            }`}
          >
            ★
          </button>
        ))}
        <span className="ml-2 self-center text-sm font-semibold text-ink">{stars}/5</span>
      </div>
      <input
        aria-label="Nhận xét đánh giá"
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        maxLength={500}
        placeholder="Nhận xét ngắn (không bắt buộc)"
        className="mt-3 w-full min-w-0 rounded-xl border border-cardline bg-white px-4 py-2 text-ink outline-none focus:border-petrol"
      />
      <label className="mt-3 block text-sm text-ink">
        <span className="font-semibold">Ảnh đánh giá (tối đa 3, không bắt buộc)</span>
        <input type="file" accept="image/jpeg,image/png" multiple
          aria-label="Ảnh đánh giá"
          onChange={(e) => setImageFiles(Array.from(e.target.files ?? []).slice(0, 3))}
          className="mt-1 block w-full text-sm" />
      </label>
      {imageFiles.length > 0 && (
        <p className="mt-1 text-xs text-muted">Đã chọn {imageFiles.length} ảnh.</p>
      )}
      {error && <p role="alert" className="mt-2 text-sm font-medium text-red-700">{error}</p>}
      <button
        type="button"
        disabled={busy}
        onClick={() => void submit()}
        className="mt-3 rounded-full bg-amber px-4 py-2 text-sm font-bold text-petrol-deep disabled:cursor-not-allowed disabled:opacity-60"
      >
        {busy ? 'Đang gửi…' : 'Gửi đánh giá'}
      </button>
    </div>
  );
}
