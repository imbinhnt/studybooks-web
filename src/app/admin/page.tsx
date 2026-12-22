'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth';
import { LISTING_STATUS_LABELS, ORDER_STATUS_LABELS, TYPE_LABELS, formatVnd } from '@/lib/listings';
import AdminDisputes from './AdminDisputes';

type AdminListing = {
  id: number;
  title: string;
  type: string;
  priceVnd: number;
  originality: string;
  sellerId: number;
  sellerName: string;
  universityCodes: string | null;
  status: string;
  createdAt: string;
};

type AdminOrder = {
  id: number;
  listingId: number;
  title: string;
  type: string;
  offeredListingId: number | null;
  offeredTitle: string | null;
  priceVnd: number;
  topUpVnd: number;
  buyerId: number;
  buyerName: string;
  sellerId: number;
  sellerName: string;
  status: string;
  createdAt: string;
};

const ORIGINALITY_LABELS: Record<string, string> = { ORIGINAL: 'Bản gốc', PHOTO: 'Bản photo' };

function formatDate(value: string): string {
  return new Date(value).toLocaleString('vi-VN');
}

async function readError(res: Response): Promise<string> {
  const body = await res.json().catch(() => null);
  return body?.error?.message ?? 'Có lỗi xảy ra, vui lòng thử lại';
}

export default function AdminPage() {
  const { user, accessToken } = useAuth();
  const [settled, setSettled] = useState(false);
  const [listings, setListings] = useState<AdminListing[]>([]);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [reasons, setReasons] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);

  // Chờ phiên đăng nhập khôi phục xong mới kết luận có quyền hay không.
  useEffect(() => {
    if (user) {
      setSettled(true);
      return;
    }
    const check = () => {
      if (!localStorage.getItem('sb_refresh_token')) setSettled(true);
    };
    check();
    const timer = window.setInterval(check, 300);
    return () => window.clearInterval(timer);
  }, [user]);

  const isAdmin = user?.role === 'ADMIN' && !!accessToken;

  const load = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError('');
    try {
      const headers = { Authorization: `Bearer ${accessToken}` };
      const [listingsRes, ordersRes] = await Promise.all([
        fetch('/api/v1/admin/listings', { headers, cache: 'no-store' }),
        fetch('/api/v1/admin/orders', { headers, cache: 'no-store' }),
      ]);
      if (!listingsRes.ok) throw new Error(await readError(listingsRes));
      if (!ordersRes.ok) throw new Error(await readError(ordersRes));
      setListings((await listingsRes.json()).data);
      setOrders((await ordersRes.json()).data);
    } catch (e) {
      setListings([]);
      setOrders([]);
      setError(e instanceof Error ? e.message : 'Không tải được dữ liệu quản trị');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    if (isAdmin) void load();
  }, [isAdmin, load]);

  async function changeVisibility(listing: AdminListing, hide: boolean) {
    const reason = (reasons[listing.id] ?? '').trim();
    if (!reason) {
      setError(`Vui lòng nhập lý do ${hide ? 'ẩn' : 'gỡ ẩn'} tin “${listing.title}”`);
      return;
    }
    if (!window.confirm(`${hide ? 'Ẩn' : 'Gỡ ẩn'} tin “${listing.title}” với lý do: ${reason}?`)) return;
    setBusyId(listing.id);
    setError('');
    try {
      const res = await fetch(`/api/v1/admin/listings/${listing.id}/${hide ? 'hide' : 'unhide'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ reason }),
      });
      if (!res.ok) throw new Error(await readError(res));
      setReasons((prev) => ({ ...prev, [listing.id]: '' }));
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thực hiện được thao tác quản trị');
    } finally {
      setBusyId(null);
    }
  }

  if (!settled) {
    return <p className="text-sm text-muted">Đang kiểm tra quyền truy cập…</p>;
  }

  if (!isAdmin) {
    return (
      <section className="mx-auto max-w-xl rounded-xl border border-cardline bg-white p-6">
        <h1 className="text-2xl font-extrabold text-petrol">Quản trị</h1>
        <p role="alert" className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          Bạn không có quyền truy cập trang quản trị.
        </p>
      </section>
    );
  }

  return (
    <section className="min-w-0 [overflow-wrap:anywhere]">
      <h1 className="text-2xl font-extrabold text-petrol">Quản trị StudyBooks</h1>
      <p className="mt-1 text-sm text-muted">Ẩn tin vi phạm kèm lý do; mọi thao tác đều được ghi nhật ký kiểm toán.</p>

      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>
      )}
      {loading && <p className="mt-4 text-sm text-muted">Đang tải dữ liệu quản trị…</p>}

      {accessToken && <AdminDisputes token={accessToken} />}

      <h2 className="mt-8 text-xl font-bold text-petrol">Tin đăng ({listings.length})</h2>
      <ul className="mt-3 grid gap-3 lg:grid-cols-2">
        {listings.map((listing) => {
          const hide = listing.status === 'AVAILABLE';
          const canChange = hide || listing.status === 'HIDDEN_PENDING_REVIEW';
          return (
            <li key={listing.id} className="min-w-0 rounded-xl border border-cardline bg-white p-4">
              <p className="font-bold text-ink">
                #{listing.id} · {listing.title}
              </p>
              <p className="mt-1 text-sm text-muted">
                {TYPE_LABELS[listing.type] ?? listing.type} · {ORIGINALITY_LABELS[listing.originality] ?? listing.originality}
                {' · '}{formatVnd(listing.priceVnd)}
              </p>
              <p className="mt-1 text-sm text-muted">
                Chủ tin: {listing.sellerName} (#{listing.sellerId}) · Trường: {listing.universityCodes ?? '—'}
              </p>
              <p className="mt-1 text-sm text-muted">
                Trạng thái: {LISTING_STATUS_LABELS[listing.status] ?? listing.status} · Tạo lúc {formatDate(listing.createdAt)}
              </p>
              {canChange && (
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <input
                    aria-label={`Lý do ${hide ? 'ẩn' : 'gỡ ẩn'} tin ${listing.title}`}
                    value={reasons[listing.id] ?? ''}
                    onChange={(e) => setReasons((prev) => ({ ...prev, [listing.id]: e.target.value }))}
                    maxLength={500}
                    placeholder={hide ? 'Lý do ẩn tin (bắt buộc)' : 'Lý do gỡ ẩn (bắt buộc)'}
                    className="min-w-0 flex-1 rounded-xl border border-cardline bg-white px-4 py-2 text-ink outline-none focus:border-petrol"
                  />
                  <button
                    type="button"
                    disabled={busyId === listing.id}
                    onClick={() => void changeVisibility(listing, hide)}
                    className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-60 ${
                      hide
                        ? 'border border-red-300 font-semibold text-red-700'
                        : 'bg-amber text-petrol-deep'
                    }`}
                  >
                    {busyId === listing.id ? 'Đang gửi…' : hide ? 'Ẩn tin' : 'Gỡ ẩn'}
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {!loading && listings.length === 0 && <p className="mt-3 text-sm text-muted">Chưa có tin đăng nào.</p>}

      <h2 className="mt-8 text-xl font-bold text-petrol">Đơn giao dịch ({orders.length})</h2>
      <ul className="mt-3 grid gap-3 lg:grid-cols-2">
        {orders.map((order) => (
          <li key={order.id} className="min-w-0 rounded-xl border border-cardline bg-white p-4">
            <p className="font-bold text-ink">
              Đơn #{order.id} · {order.title} (tin #{order.listingId})
            </p>
            <p className="mt-1 text-sm text-muted">
              {TYPE_LABELS[order.type] ?? order.type}
              {order.offeredTitle && <> · Sách đem đổi: {order.offeredTitle} (tin #{order.offeredListingId})</>}
              {order.type === 'EXCHANGE'
                ? <> · Bù {formatVnd(order.topUpVnd)}</>
                : <> · {formatVnd(order.priceVnd)}</>}
            </p>
            <p className="mt-1 text-sm text-muted">
              Người yêu cầu: {order.buyerName} (#{order.buyerId}) · Chủ tin: {order.sellerName} (#{order.sellerId})
            </p>
            <p className="mt-1 text-sm text-muted">
              Trạng thái: {ORDER_STATUS_LABELS[order.status] ?? order.status} · Tạo lúc {formatDate(order.createdAt)}
            </p>
          </li>
        ))}
      </ul>
      {!loading && orders.length === 0 && <p className="mt-3 text-sm text-muted">Chưa có đơn giao dịch nào.</p>}
    </section>
  );
}
