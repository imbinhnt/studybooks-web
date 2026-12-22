'use client';

import { useState } from 'react';
import { TYPE_LABELS } from '@/lib/listings';

export interface SellerReview {
  id: number; stars: number; comment: string | null; raterName: string;
  createdAt: string; imageUrls: string[];
  bookTitle: string | null; listingType: string | null; role: string | null;
}

export default function SellerReviews({ sellerId, initial, total }: {
  sellerId: number; initial: SellerReview[]; total: number;
}) {
  const [reviews, setReviews] = useState(initial);
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function loadMore() {
    setBusy(true);
    setError('');
    try {
      const next = page + 1;
      const res = await fetch(`/api/v1/users/${sellerId}/reviews?page=${next}&size=10`, { cache: 'no-store' });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error?.message ?? 'Không tải thêm được đánh giá');
      setReviews((prev) => [...prev, ...body.data]);
      setPage(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không tải thêm được đánh giá');
    } finally {
      setBusy(false);
    }
  }

  if (total === 0) {
    return <p className="mt-3 text-sm text-muted">Chưa có đánh giá nào.</p>;
  }
  return (
    <>
      <ul className="mt-4 space-y-3">
        {reviews.map((review) => (
          <li key={review.id} className="card min-w-0 break-words p-4 text-sm text-ink">
            <span className="font-bold text-amber-deep">{'★'.repeat(review.stars)}{'☆'.repeat(5 - review.stars)}</span>
            {' '}{review.raterName}
            <span className="text-muted"> · {new Date(review.createdAt).toLocaleDateString('vi-VN')}</span>
            {(review.bookTitle || review.listingType) && (
              <p className="mt-1 text-xs text-muted">
                {review.role === 'BUYER' ? 'Đánh giá khi là người yêu cầu' : 'Đánh giá khi là chủ tin'}
                {review.listingType ? ` · ${TYPE_LABELS[review.listingType] ?? review.listingType}` : ''}
                {review.bookTitle ? ` · ${review.bookTitle}` : ''}
              </p>
            )}
            {review.comment && <p className="mt-1">“{review.comment}”</p>}
            {review.imageUrls.length > 0 && (
              <span className="mt-2 flex flex-wrap gap-2">
                {review.imageUrls.map((url) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={url} src={url} alt="Ảnh đánh giá" loading="lazy"
                    className="aspect-[4/3] w-24 rounded-lg object-cover" />
                ))}
              </span>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-muted">Đang hiện {reviews.length}/{total} đánh giá</p>
      {error && <p role="alert" className="mt-2 text-sm font-medium text-red-700">{error}</p>}
      {reviews.length < total && (
        <button type="button" disabled={busy} onClick={() => void loadMore()}
          className="mt-2 rounded-full border border-teal px-5 py-2 text-sm font-semibold text-teal disabled:opacity-60">
          {busy ? 'Đang tải…' : 'Xem thêm đánh giá'}
        </button>
      )}
    </>
  );
}
