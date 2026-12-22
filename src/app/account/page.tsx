'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { useAuth, type User } from '@/lib/auth';
import { MyContact, PartnerContact } from './Contact';
import { OrderRating, type MyRating } from './Rating';
import MyListings from './MyListings';
import MyWants from './MyWants';
import OrderTimeline from './OrderTimeline';
import HandoverImages from './HandoverImages';
import PaymentSimulator from './PaymentSimulator';
import { ORDER_STATUS_LABELS, fetchMyListings, formatVnd, type Listing } from '@/lib/listings';

const inputClass = 'w-full rounded-xl border border-cardline bg-white px-4 py-3 text-ink outline-none focus:border-petrol';
const primaryBtn = 'rounded-[10px] bg-petrol px-4 py-2 text-sm font-bold text-white hover:bg-petrol-bright';
const secondaryBtn = 'rounded-[10px] border border-teal px-4 py-2 text-sm font-semibold text-teal hover:bg-teal hover:text-white';
const dangerBtn = 'rounded-[10px] border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50';
const ghostBtn = 'rounded-full px-3 py-2 text-sm font-semibold text-muted hover:bg-pagebg hover:text-ink';
const ghostDangerBtn = 'rounded-full px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50';

type Order = {
  id: number;
  bookTitle: string;
  listingType: string;
  priceVnd: number;
  topUpVnd: number;
  paymentMethod: string | null;
  status: string;
  buyerName: string;
  sellerName: string;
  buyerId: number | null;
  sellerId: number | null;
  expiresAt: string;
  buyerHandoverConfirmed?: boolean;
  proposal?: boolean;
  sellerHandoverConfirmed?: boolean;
};

type Notification = {
  id: number;
  type: string;
  listingId: number;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
};

const NOTIFICATION_LABELS: Record<string, string> = {
  ORDER_REQUESTED: 'Yêu cầu mới',
  ORDER_ACCEPTED: 'Yêu cầu được duyệt',
  ORDER_REJECTED: 'Yêu cầu bị từ chối',
  ORDER_COMPLETED: 'Giao dịch hoàn tất',
  WANT_MATCH: 'Có sách khớp nhu cầu',
  WANT_DEMAND: 'Có người tìm sách môn này',
  WANT_PROPOSAL: 'Đề xuất sách cho nhu cầu của bạn',
};

const OPEN_STATUSES = [
  'REQUESTED', 'SUSPENDED', 'ACCEPTED', 'AWAITING_PAYMENT',
  'BUYER_REPORTED_PAID', 'SELLER_CONFIRMED_RECEIVED', 'AWAITING_HANDOVER',
];

// Màu trạng thái nhất quán theo ngữ nghĩa: chờ xử lý hổ phách, đang chạy xanh
// petrol, hoàn tất xanh lá, đóng/hủy xám, tranh chấp đỏ.
const ORDER_BADGE_CLASSES: Record<string, string> = {
  REQUESTED: 'bg-petrol-soft text-amber-deep',
  SUSPENDED: 'bg-slate-100 text-slate-600',
  ACCEPTED: 'bg-sky-100 text-sky-800',
  AWAITING_PAYMENT: 'bg-petrol-soft text-amber-deep',
  BUYER_REPORTED_PAID: 'bg-sky-100 text-sky-800',
  SELLER_CONFIRMED_RECEIVED: 'bg-sky-100 text-sky-800',
  AWAITING_HANDOVER: 'bg-sky-100 text-sky-800',
  COMPLETED: 'bg-mint-bg text-mint-text',
  REJECTED: 'bg-slate-100 text-slate-600',
  CANCELLED: 'bg-slate-100 text-slate-600',
  EXPIRED: 'bg-slate-100 text-slate-600',
  DISPUTED: 'bg-red-100 text-red-700',
};

function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold ${ORDER_BADGE_CLASSES[status] ?? 'bg-slate-100 text-slate-600'}`}>
      {ORDER_STATUS_LABELS[status] ?? status}
    </span>
  );
}

function SectionCard({ id, title, count, description, children }: {
  id: string; title: string; count?: number; description?: string; children: ReactNode;
}) {
  return (
    <section id={id} className="card scroll-mt-24 p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="text-lg font-extrabold text-petrol">{title}</h2>
        {count !== undefined && (
          <span className="rounded-full bg-pagebg px-2.5 py-0.5 text-xs font-bold text-petrol">{count}</span>
        )}
      </div>
      {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function EmptyState({ text, actionHref, actionLabel, onClearFilter }: {
  text: string; actionHref: string; actionLabel: string;
  onClearFilter?: () => void;
}) {
  return (
    <div className="rounded-xl border border-dashed border-cardline px-5 py-8 text-center">
      <p className="text-sm text-muted">{text}</p>
      {onClearFilter ? (
        <button type="button" onClick={onClearFilter}
          className={`mt-4 inline-block ${primaryBtn}`}>Bỏ lọc</button>
      ) : (
        <Link href={actionHref} className={`mt-4 inline-block ${primaryBtn}`}>{actionLabel}</Link>
      )}
    </div>
  );
}

const PAGE_SIZE = 5;

function Pager({ page, total, onPage }: { page: number; total: number; onPage: (p: number) => void }) {
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (total <= PAGE_SIZE) {
    return total > 0
      ? <p className="mt-3 text-xs text-muted">Đang hiện {total}/{total}</p>
      : null;
  }
  const from = page * PAGE_SIZE + 1;
  const to = Math.min(total, (page + 1) * PAGE_SIZE);
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
      <button type="button" disabled={page === 0} onClick={() => onPage(page - 1)}
        className="rounded-[10px] border border-teal px-3 py-1.5 font-semibold text-teal disabled:opacity-40">
        Trước
      </button>
      <span className="text-muted">
        Trang {page + 1}/{totalPages} · Đang hiện {from}–{to}/{total}
      </span>
      <button type="button" disabled={page + 1 >= totalPages} onClick={() => onPage(page + 1)}
        className="rounded-[10px] border border-teal px-3 py-1.5 font-semibold text-teal disabled:opacity-40">
        Sau
      </button>
    </div>
  );
}

function StatusFilter({ label, value, options, onChange, total }: {
  label: string; value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
  total?: number;
}) {
  const active = options.find((o) => o.value === value);
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2 text-sm text-ink">
      <label className="flex min-w-0 flex-1 items-center gap-2">
        {label}
        <select value={value} onChange={(e) => onChange(e.target.value)}
          className="min-w-0 flex-1 rounded-xl border border-cardline bg-white px-3 py-1.5">
          {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </label>
      {value && (
        <>
          <span className="rounded-full bg-mint-bg px-2.5 py-1 text-xs font-bold text-petrol">
            Đang lọc: {active?.label}{total !== undefined ? ` · ${total} kết quả` : ''}
          </span>
          <button type="button" onClick={() => onChange('')}
            className="text-xs font-semibold text-teal hover:underline">
            Bỏ lọc
          </button>
        </>
      )}
    </div>
  );
}

const ORDER_FILTER_OPTIONS = [
  { value: '', label: 'Tất cả trạng thái' },
  { value: 'OPEN', label: 'Đang xử lý' },
  ...Object.entries(ORDER_STATUS_LABELS).map(([value, label]) => ({ value, label })),
];

export default function AccountPage() {
  const { user, accessToken } = useAuth();
  return user && accessToken
    ? <SignedInAccount key={user.id} user={user} accessToken={accessToken} />
    : <LoginForm />;
}

function SignedInAccount({ user, accessToken }: { user: User; accessToken: string }) {
  const { logout } = useAuth();
  const [myListings, setMyListings] = useState<Listing[]>([]);
  const [myOrders, setMyOrders] = useState<Order[]>([]);
  const [mySales, setMySales] = useState<Order[]>([]);
  const [msg, setMsg] = useState<Record<number, string>>({});
  const [myRatings, setMyRatings] = useState<MyRating[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unread, setUnread] = useState(0);
  const [ordersPage, setOrdersPage] = useState(0);
  const [salesPage, setSalesPage] = useState(0);
  const [listingsPage, setListingsPage] = useState(0);
  const [notificationsPage, setNotificationsPage] = useState(0);
  const [ordersFilter, setOrdersFilter] = useState('');
  const [salesFilter, setSalesFilter] = useState('');
  const [listingsFilter, setListingsFilter] = useState('');
  const [notificationsFilter, setNotificationsFilter] = useState('');
  const [ordersTotal, setOrdersTotal] = useState(0);
  const [salesTotal, setSalesTotal] = useState(0);
  const [listingsTotal, setListingsTotal] = useState(0);
  const [notificationsTotal, setNotificationsTotal] = useState(0);
  const [summary, setSummary] = useState({
    availableListings: 0, allListings: 0, openOrders: 0,
    completedOrders: 0, waitingSales: 0, awaitingHandover: 0, disputed: 0,
    openIncoming: 0, openOutgoing: 0,
  });
  const [tab, setTab] = useState<'overview' | 'orders' | 'listings' | 'notifications'>('overview');
  const [orderSide, setOrderSide] = useState<'incoming' | 'outgoing'>('incoming');
  const [listingSide, setListingSide] = useState<'sell' | 'want'>('sell');
  const [wantsTotal, setWantsTotal] = useState<number | null>(null);
  useEffect(() => {
    if (!accessToken) return;
    fetch(`${API_BASE}/me/wants`, { headers: { Authorization: `Bearer ${accessToken}` } })
      .then(async (res) => {
        if (res.ok) setWantsTotal(((await res.json()).data ?? []).length);
      }).catch(() => undefined);
  }, [accessToken, revision]);

  const [revision, setRevision] = useState(0);
  const [ordersError, setOrdersError] = useState(false);

  useEffect(() => {
    const headers = { Authorization: 'Bearer ' + accessToken };
    let cancelled = false;
    async function readPage(path: string): Promise<{ data: Order[]; total: number }> {
      const res = await fetch(path, { headers, cache: 'no-store' });
      if (!res.ok) throw new Error('Không tải được đơn');
      const body = await res.json();
      return { data: body.data, total: body.meta?.total ?? body.data.length };
    }
    async function totalOf(path: string): Promise<number> {
      const res = await fetch(path, { headers, cache: 'no-store' });
      if (!res.ok) return 0;
      const body = await res.json();
      return body.meta?.total ?? body.data.length;
    }
    async function refresh() {
      try {
        const [orders, sales] = await Promise.all([
          readPage(`/api/v1/me/orders?page=${ordersPage}&size=${PAGE_SIZE}`
            + (ordersFilter ? `&status=${ordersFilter}` : '')),
          readPage(`/api/v1/me/sales?page=${salesPage}&size=${PAGE_SIZE}`
            + (salesFilter ? `&status=${salesFilter}` : '')),
        ]);
        if (cancelled) return;
        setMyOrders(orders.data);
        setOrdersTotal(orders.total);
        setMySales(sales.data);
        setSalesTotal(sales.total);
        setOrdersError(false);
        const [summaryRes, available, allListings] = await Promise.all([
          fetch('/api/v1/me/summary', { headers, cache: 'no-store' })
            .then(async (res) => (res.ok ? (await res.json()).data : null))
            .catch(() => null),
          totalOf('/api/v1/me/listings?size=1&status=AVAILABLE'),
          totalOf('/api/v1/me/listings?size=1'),
        ]);
        if (cancelled) return;
        setSummary({
          availableListings: available,
          allListings,
          openOrders: summaryRes?.openOrders ?? 0,
          completedOrders: summaryRes?.completedOrders ?? 0,
          waitingSales: summaryRes?.waitingSales ?? 0,
          awaitingHandover: summaryRes?.awaitingHandover ?? 0,
          disputed: summaryRes?.disputed ?? 0,
          openIncoming: summaryRes?.openIncoming ?? 0,
          openOutgoing: summaryRes?.openOutgoing ?? 0,
        });
      } catch {
        if (!cancelled) setOrdersError(true);
      }
    }
    void refresh();
    const timer = window.setInterval(refresh, 15000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [accessToken, revision, ordersPage, salesPage, ordersFilter, salesFilter]);

  useEffect(() => {
    fetch(`/api/v1/me/listings?page=${listingsPage}&size=${PAGE_SIZE}`
      + (listingsFilter ? `&status=${listingsFilter}` : ''), {
      headers: { Authorization: 'Bearer ' + accessToken }, cache: 'no-store',
    }).then(async (res) => {
      if (!res.ok) return;
      const body = await res.json();
      setMyListings(body.data);
      setListingsTotal(body.meta?.total ?? body.data.length);
    }).catch(() => undefined);
  }, [accessToken, listingsPage, listingsFilter, revision]);

  useEffect(() => {
    fetch('/api/v1/me/ratings', { headers: { Authorization: 'Bearer ' + accessToken }, cache: 'no-store' })
      .then(async (res) => { if (res.ok) setMyRatings((await res.json()).data); })
      .catch(() => undefined);
  }, [accessToken]);

  useEffect(() => {
    fetch(`/api/v1/me/notifications?page=${notificationsPage}&size=${PAGE_SIZE}`
      + (notificationsFilter ? `&status=${notificationsFilter}` : ''), {
      headers: { Authorization: 'Bearer ' + accessToken }, cache: 'no-store',
    })
      .then(async (res) => {
        if (!res.ok) return;
        const body = await res.json();
        setNotifications(body.data);
        setNotificationsTotal(body.meta?.total ?? body.data.length);
        setUnread(body.meta.unreadCount);
      })
      .catch(() => undefined);
  }, [accessToken, revision, notificationsPage, notificationsFilter]);

  async function markNotificationRead(item: Notification) {
    if ((item.type === 'WANT_MATCH' || item.type === 'WANT_DEMAND') && item.listingId > 0) {
      if (!item.read) {
        await fetch(`/api/v1/me/notifications/${item.id}/read`, {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + accessToken },
        }).catch(() => undefined);
      }
      window.location.href = `/listing/${item.listingId}`;
      return;
    }
    if (item.read) return;
    const res = await fetch(`/api/v1/me/notifications/${item.id}/read`, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + accessToken },
    });
    if (res.ok) {
      const body = await res.json();
      setUnread(body.meta.unreadCount);
      if (notificationsFilter === 'UNREAD') {
        setNotificationsTotal((t) => Math.max(0, t - 1));
        setNotifications((prev) => prev.filter((n) => n.id !== item.id));
      } else {
        setNotifications((prev) => prev.map((n) => (n.id === item.id ? { ...n, read: true } : n)));
      }
    }
  }

  async function readAllNotifications() {
    const res = await fetch('/api/v1/me/notifications/read-all', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + accessToken },
    });
    if (res.ok) {
      setUnread(0);
      if (notificationsFilter === 'UNREAD') {
        setNotificationsTotal(0);
        setNotifications([]);
      } else {
        setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      }
    }
  }

  async function orderAction(id: number, action: string, body?: unknown) {
    const res = await fetch('/api/v1/orders/' + id + '/' + action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + accessToken },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) setMsg({ ...msg, [id]: data?.error?.message ?? 'Thao tác thất bại' });
    setRevision((v) => v + 1);
  }

  function orderAmount(o: Order) {
    return o.listingType === 'GIFT' ? 'Miễn phí'
      : o.listingType === 'EXCHANGE' ? (o.topUpVnd > 0 ? `Đổi sách + bù ${formatVnd(o.topUpVnd)}` : 'Đổi sách')
      : formatVnd(o.priceVnd);
  }

  function buyerActions(o: Order) {
    return (
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-cardline pt-4">
        {o.status === 'REQUESTED' && (o.proposal ? (
          <>
            <span className="w-full text-sm text-muted">
              Chủ tin đề xuất sách này cho nhu cầu tìm sách của bạn. Duyệt để giữ sách và mở liên hệ.
            </span>
            <button onClick={() => void orderAction(o.id, 'accept', {})} className={primaryBtn}>Duyệt đề xuất</button>
            <button onClick={() => void orderAction(o.id, 'reject')} className={dangerBtn}>Từ chối</button>
          </>
        ) : (
          <button onClick={() => void orderAction(o.id, 'withdraw')} className={secondaryBtn}>Rút yêu cầu</button>
        ))}
        {o.status === 'AWAITING_PAYMENT' && (
          <>
            <div className="w-full">
              <button
                onClick={() => {
                  const amount = formatVnd(o.listingType === 'EXCHANGE' ? o.topUpVnd : o.priceVnd);
                  if (window.confirm(`Xác nhận bạn đã chuyển khoản ${amount} ngoài hệ thống? Chủ tin vẫn phải xác nhận đã nhận tiền trước khi bàn giao.`)) {
                    void orderAction(o.id, 'report-paid');
                  }
                }}
                className={primaryBtn}
              >
                Tôi đã chuyển khoản
              </button>
              <p className="mt-2 text-xs text-muted">
                Chuyển khoản thật do hai bên tự thực hiện ngoài hệ thống; bấm nút này để báo đã trả, chủ tin xác nhận đã nhận tiền rồi mới bàn giao. Hoặc dùng bộ mô phỏng bên dưới khi trình diễn.
              </p>
            </div>
            <PaymentSimulator orderId={o.id} token={accessToken}
              onChanged={() => setRevision((v) => v + 1)} />
          </>
        )}
        {o.status === 'AWAITING_HANDOVER' && (o.buyerHandoverConfirmed ? (
          <p className="text-sm font-medium text-mint-text">
            Bạn đã xác nhận nhận sách. Đang chờ người bán xác nhận giao.
          </p>
        ) : (
          <button onClick={() => void orderAction(o.id, 'confirm-handover')} className={primaryBtn}>Đã nhận sách</button>
        ))}
        {['ACCEPTED', 'AWAITING_PAYMENT', 'BUYER_REPORTED_PAID', 'AWAITING_HANDOVER'].includes(o.status) && (
          <>
            {(o.buyerHandoverConfirmed || o.sellerHandoverConfirmed) ? (
              <span className="text-xs text-muted">Đã có xác nhận bàn giao nên không thể hủy đơn; hãy chờ phía còn lại xác nhận hoặc báo vấn đề.</span>
            ) : (
              <button onClick={() => void orderAction(o.id, 'cancel', { reason: 'Người mua hủy' })} className={ghostBtn}>Hủy đơn</button>
            )}
            <button onClick={() => void orderAction(o.id, 'report-problem', { reason: 'Người mua báo vấn đề' })} className={ghostDangerBtn}>Báo vấn đề</button>
          </>
        )}
      </div>
    );
  }

  function sellerActions(o: Order) {
    return (
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-cardline pt-4">
        {o.status === 'REQUESTED' && (o.proposal ? (
          <>
            <span className="w-full text-sm text-muted">
              Bạn đã đề xuất sách cho nhu cầu tìm sách. Đang chờ người tìm sách duyệt; sách chưa bị giữ.
            </span>
            <button onClick={() => void orderAction(o.id, 'withdraw')} className={secondaryBtn}>Rút đề xuất</button>
          </>
        ) : (
          <>
            <button onClick={() => void orderAction(o.id, 'accept', {})} className={primaryBtn}>Chấp nhận</button>
            <button onClick={() => void orderAction(o.id, 'reject')} className={dangerBtn}>Từ chối</button>
          </>
        ))}
        {o.status === 'BUYER_REPORTED_PAID' && (
          <button onClick={() => void orderAction(o.id, 'confirm-received')} className={primaryBtn}>Xác nhận đã nhận tiền</button>
        )}
        {o.status === 'AWAITING_HANDOVER' && (o.sellerHandoverConfirmed ? (
          <p className="text-sm font-medium text-mint-text">
            Bạn đã xác nhận giao sách. Đang chờ người mua xác nhận nhận.
          </p>
        ) : (
          <button onClick={() => void orderAction(o.id, 'confirm-handover')} className={primaryBtn}>{o.paymentMethod === 'CASH' ? 'Đã giao sách và nhận tiền' : 'Đã giao sách'}</button>
        ))}
        {['ACCEPTED', 'AWAITING_PAYMENT', 'BUYER_REPORTED_PAID', 'AWAITING_HANDOVER'].includes(o.status) && (
          <>
            {(o.buyerHandoverConfirmed || o.sellerHandoverConfirmed) ? (
              <span className="text-xs text-muted">Đã có xác nhận bàn giao nên không thể hủy đơn; hãy chờ phía còn lại xác nhận hoặc báo vấn đề.</span>
            ) : (
              <button onClick={() => void orderAction(o.id, 'cancel', { reason: 'Người bán hủy' })} className={ghostBtn}>Hủy đơn</button>
            )}
            <button onClick={() => void orderAction(o.id, 'report-problem', { reason: 'Người bán báo vấn đề' })} className={ghostDangerBtn}>Báo vấn đề</button>
          </>
        )}
      </div>
    );
  }

  function orderCard(o: Order, side: 'buyer' | 'seller') {
    const partnerName = side === 'buyer' ? o.sellerName : o.buyerName;
    const partnerId = side === 'buyer' ? o.sellerId : o.buyerId;
    const method = o.paymentMethod === 'CASH' ? 'Tiền mặt khi gặp'
      : o.paymentMethod ? 'Chuyển khoản/ví' : null;
    return (
      <li key={o.id} className="rounded-2xl border border-cardline bg-white p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <p className="min-w-0 font-semibold leading-snug text-ink">{o.bookTitle}</p>
          <StatusBadge status={o.status} />
        </div>
        <p className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm text-muted">
          <span className="text-base font-extrabold text-petrol">{orderAmount(o)}</span>
          {method && <span>· {method}</span>}
          <span>· {side === 'buyer' ? 'Người bán' : 'Người yêu cầu'}:{' '}
            {partnerId ? (
              <Link href={`/seller/${partnerId}`}
                aria-label={`Xem hồ sơ của ${partnerName}`}
                className="inline-flex min-h-[44px] items-center gap-1.5 font-semibold text-teal hover:text-petrol hover:underline focus:underline">
                <span aria-hidden className="grid h-6 w-6 place-items-center rounded-full bg-petrol text-[10px] font-extrabold text-white">
                  {partnerName.trim().split(/\s+/).slice(-2).map((x) => x.charAt(0).toUpperCase()).join('')}
                </span>
                {partnerName}
              </Link>
            ) : (
              <span className="font-semibold text-ink">{partnerName}</span>
            )}
          </span>
          <span>· Đơn #{o.id}</span>
          {OPEN_STATUSES.includes(o.status) && o.expiresAt && (
            <span>· Hạn xử lý {new Date(o.expiresAt).toLocaleDateString('vi-VN')}</span>
          )}
        </p>
        {o.status === 'AWAITING_HANDOVER' && (
          <div className="mt-3 rounded-xl bg-pagebg p-3 text-sm">
            <p className="font-semibold text-petrol">Xác nhận bàn giao hai phía</p>
            <ul className="mt-2 space-y-1">
              <li className="flex items-center gap-2">
                <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${o.sellerHandoverConfirmed ? 'bg-mint-text' : 'bg-petrol'}`} />
                <span>Người bán: {o.sellerHandoverConfirmed ? 'đã xác nhận giao sách' : 'đang chờ xác nhận giao'}</span>
              </li>
              <li className="flex items-center gap-2">
                <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${o.buyerHandoverConfirmed ? 'bg-mint-text' : 'bg-petrol'}`} />
                <span>Người mua: {o.buyerHandoverConfirmed ? 'đã xác nhận nhận sách' : 'đang chờ xác nhận nhận'}</span>
              </li>
            </ul>
            <p className="mt-2 text-xs text-muted">Đơn chỉ hoàn tất khi đủ xác nhận của cả hai phía.</p>
          </div>
        )}
        <PartnerContact order={o} token={accessToken} />
        <OrderTimeline orderId={o.id} token={accessToken} />
        {(o.status === 'AWAITING_HANDOVER' || o.status === 'COMPLETED' || o.status === 'DISPUTED') && (
          <HandoverImages orderId={o.id} token={accessToken}
            canUpload={o.status === 'AWAITING_HANDOVER'} />
        )}
        {o.status === 'COMPLETED' && (
          <OrderRating orderId={o.id} partnerName={partnerName} token={accessToken}
            existing={myRatings.find((r) => r.orderId === o.id)}
            onRated={(rating) => setMyRatings((prev) => [...prev, rating])} />
        )}
        {side === 'buyer' ? buyerActions(o) : sellerActions(o)}
        {msg[o.id] && <p role="alert" className="mt-3 text-sm font-medium text-red-700">{msg[o.id]}</p>}
      </li>
    );
  }

  const { availableListings, openOrders, completedOrders, waitingSales } = summary;
  const initials = user.displayName.trim().split(/\s+/).slice(-2)
    .map((part) => part.charAt(0).toUpperCase()).join('');

  const stats = [
    { label: 'Tin đang trống', value: availableListings, sub: `trong ${summary.allListings} tin của tôi`, tab: 'listings' as const, preset: 'available' },
    { label: 'Đơn đang xử lý', value: openOrders, sub: waitingSales > 0 ? `${waitingSales} yêu cầu chờ bạn duyệt` : 'không có yêu cầu chờ duyệt', tab: 'orders' as const, preset: 'open' },
    { label: 'Giao dịch hoàn tất', value: completedOrders, sub: 'cả mua, đổi và tặng', tab: 'orders' as const, completed: true },
    { label: 'Thông báo chưa đọc', value: unread, sub: unread > 0 ? 'bấm để xem ngay' : 'đã đọc hết', tab: 'notifications' as const, preset: 'unread' },
  ];

  return (
    <section className="mx-auto max-w-6xl [overflow-wrap:anywhere]">
      <p className="eyebrow">Tài khoản</p>
      <div className="card mt-3 flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <span aria-hidden className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-petrol text-lg font-extrabold text-white">
            {initials}
          </span>
          <div className="min-w-0">
          <h1 className="truncate text-2xl font-extrabold text-petrol">{user.displayName}</h1>
          <p className="mt-0.5 truncate text-sm text-muted">{user.email}</p>
          {user.emailVerified ? (
            <p className="mt-2 inline-flex rounded-full bg-mint-bg px-3 py-1 text-xs font-semibold text-mint-text">
              Email trường đã xác minh{user.universityCode ? ` · ${user.universityCode}` : ''}
            </p>
          ) : (
            <p className="mt-2 inline-flex rounded-[10px] bg-petrol-soft px-3 py-1 text-xs font-semibold text-amber-deep">
              Email trường{user.universityCode ? ` ${user.universityCode}` : ''} · chưa xác minh hộp thư
            </p>
          )}
          </div>
        </div>
        <button onClick={() => void logout()} className={`${secondaryBtn} self-start sm:self-center`}>
          Đăng xuất
        </button>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((stat) => (
          <button type="button" key={stat.label}
            onClick={() => {
              setTab(stat.tab);
              if ('preset' in stat && stat.preset === 'available') {
                setListingsFilter('AVAILABLE'); setListingsPage(0);
              }
              if ('preset' in stat && stat.preset === 'open') {
                setSalesFilter('OPEN'); setSalesPage(0);
                setOrdersFilter('OPEN'); setOrdersPage(0);
                setOrderSide(summary.openIncoming > 0 ? 'incoming' : 'outgoing');
              }
              if ('preset' in stat && stat.preset === 'unread') {
                setNotificationsFilter('UNREAD'); setNotificationsPage(0);
              }
              if ('completed' in stat && stat.completed) {
                setSalesFilter('COMPLETED'); setSalesPage(0);
                setOrdersFilter('COMPLETED'); setOrdersPage(0);
              }
            }}
            className="card p-4 text-left transition hover:border-teal sm:p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">{stat.label}</p>
            <p className="mt-1 text-3xl font-extrabold tabular-nums text-petrol">{stat.value}</p>
            <p className="mt-1 text-xs text-muted">{stat.sub}</p>
          </button>
        ))}
      </div>

      {ordersError && (
        <p role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          Không tải được đơn và liên hệ.{' '}
          <button onClick={() => setRevision((v) => v + 1)} className="font-semibold underline">Thử lại</button>
        </p>
      )}

      <nav aria-label="Mục tài khoản"
        className="mt-6 flex gap-2 overflow-x-auto pb-1 [-webkit-overflow-scrolling:touch]">
        {([
          { key: 'overview', label: 'Tổng quan' },
          { key: 'orders', label: 'Đơn của tôi' },
          { key: 'listings', label: 'Tin của tôi' },
          { key: 'notifications', label: unread > 0 ? `Thông báo (${unread})` : 'Thông báo' },
        ] as const).map((item) => (
          <button type="button" key={item.key} onClick={() => setTab(item.key)}
            aria-current={tab === item.key ? 'page' : undefined}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold ${
              tab === item.key
                ? 'bg-petrol text-white'
                : 'border border-cardline bg-white text-nav hover:border-teal'}`}>
            {item.label}
          </button>
        ))}
      </nav>

      {tab === 'overview' && (
        <div className="mt-6 space-y-6">
          <SectionCard id="viec-can-lam" title="Việc cần làm ngay"
            description="Bấm vào từng việc để đi thẳng tới mục xử lý.">
            <ul className="space-y-2 text-sm">
              <li>
                <button type="button" className="font-semibold text-teal hover:underline"
                  onClick={() => { setTab('orders'); setOrderSide('incoming');
                    setSalesFilter('REQUESTED'); setSalesPage(0); }}>
                  {summary.waitingSales} yêu cầu đang chờ bạn duyệt
                </button>
              </li>
              <li>
                <button type="button" className="font-semibold text-teal hover:underline"
                  onClick={() => { setTab('orders');
                    setSalesFilter('AWAITING_HANDOVER'); setSalesPage(0);
                    setOrdersFilter('AWAITING_HANDOVER'); setOrdersPage(0); }}>
                  {summary.awaitingHandover} đơn đang chờ xác nhận bàn giao
                </button>
              </li>
              <li>
                <button type="button" className="font-semibold text-teal hover:underline"
                  onClick={() => { setTab('orders');
                    setSalesFilter('DISPUTED'); setSalesPage(0);
                    setOrdersFilter('DISPUTED'); setOrdersPage(0); }}>
                  {summary.disputed} đơn đang tranh chấp
                </button>
              </li>
              <li>
                <button type="button" className="font-semibold text-teal hover:underline"
                  onClick={() => { setTab('notifications');
                    setNotificationsFilter('UNREAD'); setNotificationsPage(0); }}>
                  {unread} thông báo chưa đọc
                </button>
              </li>
            </ul>
          </SectionCard>
          <SectionCard id="ho-so" title="Hồ sơ" description="Tên hiển thị và kênh liên hệ chỉ mở cho đối tác trong đơn đã duyệt.">
            <ProfileNameForm />
            <MyContact token={accessToken} />
          </SectionCard>

        </div>
      )}

      {tab === 'orders' && (
        <div className="mt-6 space-y-4">
          <div className="flex gap-2" role="tablist" aria-label="Chiều đơn">
            <button type="button" onClick={() => setOrderSide('incoming')}
              className={`rounded-full px-4 py-2 text-sm font-bold ${
                orderSide === 'incoming' ? 'bg-petrol text-white'
                  : 'border border-cardline bg-white text-nav'}`}>
              Đơn đến ({salesTotal})
            </button>
            <button type="button" onClick={() => setOrderSide('outgoing')}
              className={`rounded-full px-4 py-2 text-sm font-bold ${
                orderSide === 'outgoing' ? 'bg-petrol text-white'
                  : 'border border-cardline bg-white text-nav'}`}>
              Đơn đi ({ordersTotal})
            </button>
          </div>
          {orderSide === 'incoming' ? (
          <SectionCard id="yeu-cau-den" title="Yêu cầu đến tin của tôi" count={salesTotal}
            description="Đơn người khác gửi tới tin của bạn. Duyệt, xác nhận thu tiền và bàn giao tại đây.">
            <StatusFilter label="Lọc trạng thái" value={salesFilter} options={ORDER_FILTER_OPTIONS}
              onChange={(v) => { setSalesFilter(v); setSalesPage(0); }} total={salesTotal} />
            {mySales.length === 0 ? (
              <EmptyState
                text={salesFilter
                  ? `Không có đơn đến nào ở trạng thái “${ORDER_STATUS_LABELS[salesFilter] ?? salesFilter}”.`
                  : 'Chưa có yêu cầu nào đến tin của bạn.'}
                actionHref="/sell" actionLabel="Đăng tin bán sách"
                onClearFilter={salesFilter
                  ? () => { setSalesFilter(''); setSalesPage(0); } : undefined} />
            ) : (
              <>
                <ul className="space-y-3">{mySales.map((o) => orderCard(o, 'seller'))}</ul>
                <Pager page={salesPage} total={salesTotal} onPage={setSalesPage} />
              </>
            )}
          </SectionCard>

          ) : (
          <SectionCard id="yeu-cau-cua-toi" title="Yêu cầu của tôi" count={ordersTotal}
            description="Đơn bạn gửi đi khi mua, đổi hoặc xin tặng sách, kèm thanh toán và đánh giá sau giao dịch.">
            <StatusFilter label="Lọc trạng thái" value={ordersFilter} options={ORDER_FILTER_OPTIONS}
              onChange={(v) => { setOrdersFilter(v); setOrdersPage(0); }} total={ordersTotal} />
            {myOrders.length === 0 ? (
              <EmptyState
                text={ordersFilter
                  ? `Không có đơn đi nào ở trạng thái “${ORDER_STATUS_LABELS[ordersFilter] ?? ordersFilter}”.`
                  : 'Bạn chưa gửi yêu cầu nào.'}
                actionHref="/search" actionLabel="Tìm sách"
                onClearFilter={ordersFilter
                  ? () => { setOrdersFilter(''); setOrdersPage(0); } : undefined} />
            ) : (
              <>
                <ul className="space-y-3">{myOrders.map((o) => orderCard(o, 'buyer'))}</ul>
                <Pager page={ordersPage} total={ordersTotal} onPage={setOrdersPage} />
              </>
            )}
          </SectionCard>
          )}
        </div>
      )}

      {tab === 'listings' && (
        <div className="mt-6">
          <div className="mb-4 grid h-10 max-w-[520px] grid-cols-2 overflow-hidden rounded-[10px] border border-cardline bg-white"
            role="tablist" aria-label="Loại tin của tôi">
            <button type="button" role="tab" aria-selected={listingSide === 'sell'}
              onClick={() => setListingSide('sell')}
              className={`flex items-center justify-center px-3 text-[15px] font-bold ${
                listingSide === 'sell' ? 'bg-petrol text-white' : 'text-nav'}`}>
              Tin bán của tôi ({listingsTotal})
            </button>
            <button type="button" role="tab" aria-selected={listingSide === 'want'}
              onClick={() => setListingSide('want')}
              className={`flex items-center justify-center px-3 text-[15px] font-bold ${
                listingSide === 'want' ? 'bg-petrol text-white' : 'text-nav'}`}>
              Tin tìm của tôi{wantsTotal != null ? ` (${wantsTotal})` : ''}
            </button>
          </div>
          {listingSide === 'want' ? (
            <SectionCard id="tin-tim-cua-toi" title="Tin tìm của tôi"
              description="Nhu cầu tìm sách của bạn, ẩn danh trên bảng nhu cầu.">
              <MyWants token={accessToken} />
            </SectionCard>
          ) : (
          <SectionCard id="tin-cua-toi" title="Tin bán của tôi" count={listingsTotal}
            description="Bán, đổi, tặng. Sửa, gia hạn hoặc rút tin đang đăng. Tin hết hạn sẽ tạm ẩn khỏi tìm kiếm.">
            <StatusFilter label="Lọc trạng thái" value={listingsFilter}
              options={[
                { value: '', label: 'Tất cả trạng thái' },
                { value: 'AVAILABLE', label: 'Đang trống' },
                { value: 'IN_TRANSACTION', label: 'Đang giao dịch' },
                { value: 'COMPLETED', label: 'Đã xong' },
                { value: 'EXPIRED', label: 'Hết hạn' },
                { value: 'WITHDRAWN', label: 'Đã rút' },
                { value: 'HIDDEN_PENDING_REVIEW', label: 'Đang ẩn chờ xem xét' },
              ]}
              onChange={(v) => { setListingsFilter(v); setListingsPage(0); }} total={listingsTotal} />
            {myListings.length === 0 && listingsFilter ? (
              <EmptyState
                text={`Không có tin nào ở trạng thái đang lọc.`}
                actionHref="/sell" actionLabel="Đăng tin bán sách"
                onClearFilter={() => { setListingsFilter(''); setListingsPage(0); }} />
            ) : (
              <MyListings token={accessToken} listings={myListings}
                onChanged={() => setRevision((v) => v + 1)} />
            )}
            <Pager page={listingsPage} total={listingsTotal} onPage={setListingsPage} />
          </SectionCard>
          )}

        </div>
      )}

      {tab === 'notifications' && (
        <div className="mt-6">
          <SectionCard id="thong-bao" title="Thông báo" count={unread > 0 ? unread : undefined}
            description="Cập nhật mới nhất về các đơn của bạn.">
            <StatusFilter label="Lọc" value={notificationsFilter}
              options={[
                { value: '', label: 'Tất cả' },
                { value: 'UNREAD', label: 'Chưa đọc' },
                { value: 'READ', label: 'Đã đọc' },
              ]}
              onChange={(v) => { setNotificationsFilter(v); setNotificationsPage(0); }} total={notificationsTotal} />
            {notifications.length === 0 ? (
              <div className="rounded-xl border border-dashed border-cardline px-4 py-6 text-center">
                <p className="text-sm text-muted">
                  {notificationsFilter === 'UNREAD'
                    ? 'Không còn thông báo chưa đọc nào.'
                    : notificationsFilter === 'READ'
                      ? 'Chưa có thông báo nào đã đọc.'
                      : 'Chưa có thông báo nào. Khi có yêu cầu mới hoặc đơn được duyệt, thông báo sẽ hiện tại đây.'}
                </p>
                {notificationsFilter && (
                  <button type="button"
                    onClick={() => { setNotificationsFilter(''); setNotificationsPage(0); }}
                    className={`mt-4 inline-block ${primaryBtn}`}>Bỏ lọc</button>
                )}
              </div>
            ) : (
              <>
                {unread > 0 && (
                  <div className="mb-3 text-right">
                    <button type="button" onClick={() => void readAllNotifications()}
                      className="text-sm font-semibold text-teal hover:text-petrol">
                      Đọc tất cả
                    </button>
                  </div>
                )}
                <ul className="space-y-2">
                  {notifications.map((item) => (
                    <li key={item.id}>
                      <button type="button" onClick={() => void markNotificationRead(item)}
                        className={`w-full rounded-xl border px-4 py-3 text-left ${item.read ? 'border-cardline bg-white' : 'border-amber bg-petrol-soft/50'}`}>
                        <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-petrol">
                          {!item.read && <span aria-hidden className="h-2 w-2 shrink-0 rounded-[10px] bg-petrol" />}
                          {NOTIFICATION_LABELS[item.type] ?? item.title}
                          {item.title ? ` · ${item.title}` : ''}
                        </span>
                        <span className="mt-1 block text-sm text-ink">{item.message}</span>
                        <span className="mt-1 block text-xs text-muted">
                          {new Date(item.createdAt).toLocaleString('vi-VN')}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
                <Pager page={notificationsPage} total={notificationsTotal}
                  onPage={setNotificationsPage} />
              </>
            )}
          </SectionCard>
        </div>
      )}
    </section>
  );
}

function LoginForm() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'login') await login(email, password);
      else await register(email, password, displayName);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Có lỗi xảy ra');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mx-auto max-w-xl">
      <p className="eyebrow">Tài khoản</p>
      <h1 className="section-title">{mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'}</h1>
      <div className="title-rule" />
      <form onSubmit={onSubmit} className="card mt-6 space-y-4 p-6">
        {mode === 'register' && (
          <input className={inputClass} placeholder="Tên hiển thị" value={displayName} onChange={(e) => setDisplayName(e.target.value)} required minLength={2} />
        )}
        <input className={inputClass} type="email" placeholder="Email trường (bắt buộc khi đăng ký)" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input className={inputClass} type="password" placeholder="Mật khẩu (tối thiểu 8 ký tự)" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
        {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>}
        <button disabled={busy} className="w-full rounded-[10px] bg-petrol px-5 py-3 font-bold text-white disabled:opacity-60">
          {busy ? 'Đang xử lý…' : mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'}
        </button>
        <p className="text-center text-sm text-muted">
          {mode === 'login' ? 'Chưa có tài khoản?' : 'Đã có tài khoản?'}{' '}
          <button type="button" className="font-semibold text-teal underline" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}>
            {mode === 'login' ? 'Đăng ký' : 'Đăng nhập'}
          </button>
        </p>
      </form>
    </section>
  );
}

function ProfileNameForm() {
  const { user, updateDisplayName } = useAuth();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => { if (user) setName(user.displayName); }, [user]);

  async function save() {
    setBusy(true); setError(''); setSaved(false);
    try {
      await updateDisplayName(name.trim());
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Lưu tên hiển thị thất bại');
    } finally { setBusy(false); }
  }

  return (
    <div>
      <label htmlFor="display-name" className="text-sm font-semibold text-ink">Tên hiển thị</label>
      <div className="mt-2 flex flex-wrap gap-2">
        <input
          id="display-name"
          value={name}
          onChange={(e) => { setName(e.target.value); setSaved(false); }}
          maxLength={120}
          className="min-w-0 flex-1 rounded-xl border border-cardline bg-white px-4 py-2 text-ink outline-none focus:border-petrol"
        />
        <button
          type="button"
          disabled={busy || !name.trim()}
          onClick={() => void save()}
          className="rounded-[10px] bg-petrol px-4 py-2 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy ? 'Đang lưu…' : 'Lưu tên'}
        </button>
      </div>
      {saved && <p className="mt-2 text-sm font-medium text-mint-text">Đã lưu tên hiển thị mới.</p>}
      {error && <p role="alert" className="mt-2 text-sm font-medium text-red-700">{error}</p>}
    </div>
  );
}
