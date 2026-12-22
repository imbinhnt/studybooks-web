'use client';

import { useCallback, useEffect, useState } from 'react';
import { TYPE_LABELS, formatVnd } from '@/lib/listings';

type Dispute = {
  id: number; listingId: number; title: string; type: string;
  offeredListingId: number | null; offeredTitle: string | null;
  priceVnd: number; topUpVnd: number; paymentMethod: string | null;
  paymentStatus: string | null; paymentAmountVnd: number | null;
  buyerId: number; buyerName: string; sellerId: number; sellerName: string;
  status: string; createdAt: string; disputedAt: string | null;
  disputeReason: string | null;
  buyerHandoverConfirmed: boolean; sellerHandoverConfirmed: boolean;
};

type Detail = {
  dispute: Dispute;
  timeline: { status: string; label: string; at: string; reason: string | null }[];
  listingImageUrls: string[];
  handoverImageIds: number[];
};

const TIMELINE_LABELS: Record<string, string> = {
  REQUESTED: 'Đã gửi yêu cầu', SUSPENDED: 'Yêu cầu tạm treo', ACCEPTED: 'Chủ tin đã duyệt',
  AWAITING_PAYMENT: 'Chờ thanh toán', BUYER_REPORTED_PAID: 'Người mua báo đã trả',
  SELLER_CONFIRMED_RECEIVED: 'Chủ tin xác nhận đã thu tiền', AWAITING_HANDOVER: 'Chờ bàn giao',
  COMPLETED: 'Hoàn tất giao dịch', REJECTED: 'Yêu cầu bị từ chối', CANCELLED: 'Đã hủy',
  EXPIRED: 'Đã hết hạn chờ', DISPUTED: 'Đang tranh chấp, chờ xử lý',
};

const PAYMENT_LABELS: Record<string, string> = {
  RECORDED: 'Đã ghi nhận', BUYER_REPORTED_PAID: 'Người mua báo đã trả',
  CONFIRMED_BY_SELLER: 'Chủ tin đã xác nhận thu tiền',
};

export default function AdminDisputes({ token }: { token: string }) {
  const [disputes, setDisputes] = useState<Dispute[]>([]);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [handoverUrls, setHandoverUrls] = useState<Record<number, string>>({});
  const [reasons, setReasons] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/v1/admin/disputes', {
        headers: { Authorization: `Bearer ${token}` }, cache: 'no-store',
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error?.message ?? 'Không tải được danh sách tranh chấp');
      setDisputes(body.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không tải được danh sách tranh chấp');
    }
  }, [token]);

  useEffect(() => { void load(); }, [load]);

  async function openDetail(dispute: Dispute) {
    setError('');
    try {
      const res = await fetch(`/api/v1/admin/disputes/${dispute.id}`, {
        headers: { Authorization: `Bearer ${token}` }, cache: 'no-store',
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error?.message ?? 'Không tải được chi tiết tranh chấp');
      const next: Detail = body.data;
      setDetail(next);
      const urls: Record<number, string> = {};
      for (const imageId of next.handoverImageIds) {
        const fileRes = await fetch(`/api/v1/orders/${dispute.id}/handover-images/${imageId}/file`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (fileRes.ok) urls[imageId] = URL.createObjectURL(await fileRes.blob());
      }
      setHandoverUrls(urls);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không tải được chi tiết tranh chấp');
    }
  }

  async function resolve(dispute: Dispute, outcome: 'COMPLETED' | 'CANCELLED') {
    const reason = (reasons[dispute.id] ?? '').trim();
    if (!reason) {
      setError(`Vui lòng nhập lý do kết luận cho đơn #${dispute.id}`);
      return;
    }
    const label = outcome === 'COMPLETED' ? 'hoàn tất' : 'hủy';
    if (!window.confirm(`Kết luận đơn #${dispute.id} là ${label} với lý do: ${reason}?`)) return;
    setBusyId(dispute.id);
    setError('');
    try {
      const res = await fetch(`/api/v1/admin/disputes/${dispute.id}/resolve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ outcome, reason }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error?.message ?? 'Kết luận tranh chấp thất bại');
      setNotice(`Đã kết luận đơn #${dispute.id}: ${label}. Hai bên đã nhận thông báo.`);
      setDetail(null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Kết luận tranh chấp thất bại');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section aria-label="Đơn tranh chấp">
      <h2 className="mt-8 text-xl font-bold text-petrol">Đơn tranh chấp ({disputes.length})</h2>
      <p className="mt-1 text-sm text-muted">
        Xem ảnh bàn giao và dòng thời gian rồi kết luận hoàn tất hoặc hủy kèm lý do.
        Nền tảng không giữ tiền: nếu đã thu tiền mà kết luận hủy, hoàn tiền diễn ra
        giữa hai sinh viên, hệ thống chỉ ghi nhận kết luận.
      </p>
      {error && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>}
      {notice && <p role="status" className="mt-3 rounded-xl bg-mint-bg px-4 py-3 text-sm font-medium text-petrol">{notice}</p>}
      {disputes.length === 0 ? (
        <p className="mt-3 text-sm text-muted">Không có đơn nào đang tranh chấp.</p>
      ) : (
        <ul className="mt-3 grid gap-3 lg:grid-cols-2">
          {disputes.map((d) => (
            <li key={d.id} className="min-w-0 rounded-xl border border-red-200 bg-white p-4">
              <p className="font-bold text-ink">Đơn #{d.id} · {d.title} (tin #{d.listingId})</p>
              <p className="mt-1 text-sm text-muted">
                {TYPE_LABELS[d.type] ?? d.type}
                {d.offeredTitle && <> · Sách đem đổi: {d.offeredTitle}</>}
                {' · '}{d.type === 'EXCHANGE' ? `Bù ${formatVnd(d.topUpVnd)}` : formatVnd(d.priceVnd)}
              </p>
              <p className="mt-1 text-sm text-muted">
                Người yêu cầu: {d.buyerName} · Chủ tin: {d.sellerName}
              </p>
              <p className="mt-1 text-sm text-muted">
                Thanh toán đã ghi nhận: {d.paymentStatus
                  ? `${PAYMENT_LABELS[d.paymentStatus] ?? d.paymentStatus}${d.paymentAmountVnd ? ` · ${formatVnd(d.paymentAmountVnd)}` : ''}`
                  : 'Chưa ghi nhận thu tiền'}
              </p>
              <p className="mt-1 text-sm text-muted">
                Vào tranh chấp {d.disputedAt ? new Date(d.disputedAt).toLocaleString('vi-VN') : ''}
                {d.disputeReason ? ` · Lý do: ${d.disputeReason}` : ''}
              </p>
              <p className="mt-1 text-sm text-muted">
                Xác nhận bàn giao: người bán {d.sellerHandoverConfirmed ? 'đã xác nhận' : 'chưa'},
                người mua {d.buyerHandoverConfirmed ? 'đã xác nhận' : 'chưa'}.
              </p>
              <button type="button" onClick={() => void openDetail(d)}
                className="mt-3 rounded-full border border-teal px-4 py-2 text-sm font-semibold text-teal">
                Xem bằng chứng
              </button>
              {detail?.dispute.id === d.id && (
                <div className="mt-3 rounded-xl bg-mint-bg p-4">
                  {detail.listingImageUrls.length > 0 && (
                    <>
                      <p className="text-sm font-semibold text-ink">Ảnh đăng tin</p>
                      <span className="mt-2 flex flex-wrap gap-2">
                        {detail.listingImageUrls.map((url) => (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img key={url} src={url} alt="Ảnh đăng tin" loading="lazy"
                            className="aspect-[4/3] w-24 rounded-lg object-cover" />
                        ))}
                      </span>
                    </>
                  )}
                  <p className="mt-3 text-sm font-semibold text-ink">Ảnh bàn giao</p>
                  {detail.handoverImageIds.length === 0 ? (
                    <p className="mt-1 text-sm text-muted">Chưa có ảnh bàn giao.</p>
                  ) : (
                    <span className="mt-2 flex flex-wrap gap-2">
                      {detail.handoverImageIds.map((imageId) => handoverUrls[imageId] && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img key={imageId} src={handoverUrls[imageId]} alt="Ảnh bàn giao"
                          className="aspect-[4/3] w-24 rounded-lg object-cover" />
                      ))}
                    </span>
                  )}
                  <p className="mt-3 text-sm font-semibold text-ink">Dòng thời gian</p>
                  <ol className="mt-1 space-y-1 text-sm text-ink">
                    {detail.timeline.map((entry, i) => (
                      <li key={`${entry.status}-${entry.at}-${i}`}>
                        {TIMELINE_LABELS[entry.status] ?? entry.label}
                        <span className="text-muted"> · {new Date(entry.at).toLocaleString('vi-VN')}</span>
                        {entry.reason && <span className="block text-muted">Lý do: {entry.reason}</span>}
                      </li>
                    ))}
                  </ol>
                </div>
              )}
              <div className="mt-3 flex flex-col gap-2">
                <input
                  aria-label={`Lý do kết luận đơn ${d.id}`}
                  value={reasons[d.id] ?? ''}
                  onChange={(e) => setReasons((prev) => ({ ...prev, [d.id]: e.target.value }))}
                  maxLength={500}
                  placeholder="Lý do kết luận (bắt buộc, hai bên sẽ thấy)"
                  className="min-w-0 rounded-xl border border-cardline bg-white px-4 py-2 text-ink outline-none focus:border-petrol"
                />
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={busyId === d.id}
                    onClick={() => void resolve(d, 'COMPLETED')}
                    className="rounded-full bg-amber px-4 py-2 text-sm font-bold text-petrol-deep disabled:opacity-60">
                    Kết luận hoàn tất
                  </button>
                  <button type="button" disabled={busyId === d.id}
                    onClick={() => void resolve(d, 'CANCELLED')}
                    className="rounded-full border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 disabled:opacity-60">
                    Kết luận hủy
                  </button>
                </div>
                {d.paymentStatus === 'CONFIRMED_BY_SELLER' && (
                  <p className="text-xs text-muted">
                    Đã ghi nhận thu tiền: nếu kết luận hủy, hoàn tiền diễn ra ngoài hệ thống
                    giữa hai sinh viên.
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
