'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { API_BASE } from '@/lib/api';
import { fetchMyListings, formatVnd, type Listing } from '@/lib/listings';
import { useAuth } from '@/lib/auth';

const inputClass = 'rounded-xl border border-cardline bg-white px-4 py-3 text-ink outline-none focus:border-petrol';

export default function OrderActions({ listingId, type }: { listingId: number; type: string }) {
  const { accessToken } = useAuth();
  const [offers, setOffers] = useState<Listing[] | null>(null);
  const [offeredId, setOfferedId] = useState('');
  const [topUp, setTopUp] = useState('0');
  const [method, setMethod] = useState('CASH');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const exchange = type === 'EXCHANGE';
  const opening = exchange && offers === null;
  const offered = offers?.find((listing) => listing.id === Number(offeredId));
  const topUpVnd = Number(topUp.replaceAll('.', ''));
  const validAmount = /^(\d+|\d{1,3}(\.\d{3})+)$/.test(topUp) && Number.isSafeInteger(topUpVnd);
  const needsPayment = type === 'SELL' || (exchange && validAmount && topUpVnd > 0);
  const disabled = busy || (offers !== null && (!offered || !validAmount));
  const action = type === 'GIFT' ? 'Xin nhận tặng' : exchange ? 'Gửi yêu cầu đổi' : 'Gửi yêu cầu mua';

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (disabled || sent) return;
    if (!accessToken) { window.location.href = '/account'; return; }
    setBusy(true);
    setError('');
    try {
      if (opening) {
        const mine = await fetchMyListings(accessToken);
        if (mine.some((listing) => listing.id === listingId)) {
          setError('Bạn không thể gửi yêu cầu cho tin của chính mình.');
          return;
        }
        setOffers(mine.filter((listing) => listing.status === 'AVAILABLE' && listing.type !== 'GIFT'));
        return;
      }
      const res = await fetch(`${API_BASE}/orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + accessToken,
          'Idempotency-Key': 'web-' + listingId + '-' + Date.now(),
        },
        body: JSON.stringify({
          listingId: listingId,
          paymentMethod: needsPayment ? method : null,
          ...(exchange && { offeredListingId: offered?.id, topUpVnd }),
        }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.data?.id) {
        setError(body?.error?.message ?? 'Gửi yêu cầu thất bại. Vui lòng thử lại.');
        return;
      }
      setSent(true);
    } catch {
      setError(opening ? 'Không tải được tin của bạn. Vui lòng thử lại.' : 'Không gửi được yêu cầu. Vui lòng kiểm tra kết nối và thử lại.');
    } finally {
      setBusy(false);
    }
  }

  if (sent) return (
    <p role="status" className="mt-4 rounded-xl bg-mint-bg p-3 text-sm font-medium text-petrol">
      Đã gửi yêu cầu. Theo dõi trong <Link className="font-semibold underline" href="/account">Tài khoản</Link>.
    </p>
  );

  if (offers?.length === 0) return (
    <p role="status" className="mt-4 rounded-xl bg-amber-soft p-3 text-sm text-ink">
      Bạn chưa có tin bán hoặc đổi nào đang trống. <Link className="font-semibold text-teal underline" href="/sell">Đăng tin để đổi sách</Link>
    </p>
  );

  return (
    <form className="mt-4 space-y-3" onSubmit={onSubmit} onChange={() => setError('')}>
      {offers && (
        <div className="space-y-3 border-t border-cardline pt-4">
          <label className="block">
            <span className="mb-1 block text-sm font-semibold text-ink">Sách bạn đem đổi</span>
            <select className={`${inputClass} w-full`} required disabled={busy} value={offeredId}
              onChange={(e) => setOfferedId(e.target.value)}>
              <option value="">Chọn một tin của bạn</option>
              {offers.map((listing) => (
                <option key={listing.id} value={listing.id}>#{listing.id} · {listing.title}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold text-ink">Khoản bù (đồng)</span>
            <input className={`${inputClass} w-full`} inputMode="numeric" required disabled={busy}
              value={topUp} onChange={(e) => setTopUp(e.target.value)} onFocus={(e) => e.target.select()}
              aria-invalid={!validAmount} aria-describedby={`top-up-${listingId}`} />
          </label>
          <p id={`top-up-${listingId}`} role={validAmount ? 'status' : 'alert'}
            className={`text-sm font-medium ${validAmount ? 'text-petrol' : 'text-red-700'}`}>
            {!validAmount ? 'Khoản bù phải là số nguyên từ 0 đồng trở lên.'
              : topUpVnd === 0 ? 'Đổi ngang, không bù tiền' : `Bạn bù ${formatVnd(topUpVnd)}`}
          </p>
        </div>
      )}
      {needsPayment && (
        <select className={`${inputClass} w-full`} aria-label="Phương thức thanh toán" disabled={busy}
          value={method} onChange={(e) => setMethod(e.target.value)}>
          <option value="CASH">Trả tiền mặt khi gặp</option>
          <option value="BANK_TRANSFER">Chuyển khoản ngân hàng</option>
          <option value="EWALLET">Ví điện tử</option>
        </select>
      )}
      {error && <p role="alert" className="text-sm font-medium text-red-700">{error}</p>}
      <div className="flex items-center gap-3">
        {offers && (
          <button type="button" disabled={busy} className="px-2 py-2 font-semibold text-teal" onClick={() => {
            setOffers(null);
            setOfferedId('');
            setTopUp('0');
            setMethod('CASH');
            setError('');
          }}>Hủy</button>
        )}
        <button type="submit" disabled={disabled} className="flex-1 rounded-full bg-amber px-4 py-2 font-bold text-petrol-deep disabled:cursor-not-allowed disabled:opacity-60">
          {busy ? (opening ? 'Đang tải tin…' : 'Đang gửi…') : action}
        </button>
      </div>
    </form>
  );
}

