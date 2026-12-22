'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { useAuth, type User } from '@/lib/auth';
import { MyContact, PartnerContact } from './Contact';
import { OrderRating, type MyRating } from './Rating';
import MyListings from './MyListings';
import OrderTimeline from './OrderTimeline';
import HandoverImages from './HandoverImages';
import PaymentSimulator from './PaymentSimulator';
import { ORDER_STATUS_LABELS, fetchMyListings, formatVnd, type Listing } from '@/lib/listings';

const inputClass = 'w-full rounded-xl border border-cardline bg-white px-4 py-3 text-ink outline-none focus:border-petrol';
const primaryBtn = 'rounded-full bg-amber px-4 py-2 text-sm font-bold text-petrol-deep hover:bg-amber-bright';
const secondaryBtn = 'rounded-full border border-teal px-4 py-2 text-sm font-semibold text-teal hover:bg-teal hover:text-white';
const dangerBtn = 'rounded-full border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50';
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
  expiresAt: string;
  buyerHandoverConfirmed?: boolean;
  sellerHandoverConfirmed?: boolean;
};

type Notification = {
  id: number;
  type: string;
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
};

const OPEN_STATUSES = [
  'REQUESTED', 'SUSPENDED', 'ACCEPTED', 'AWAITING_PAYMENT',
  'BUYER_REPORTED_PAID', 'SELLER_CONFIRMED_RECEIVED', 'AWAITING_HANDOVER',
];

// Màu trạng thái nhất quán theo ngữ nghĩa: chờ xử lý hổ phách, đang chạy xanh
// petrol, hoàn tất xanh lá, đóng/hủy xám, tranh chấp đỏ.
const ORDER_BADGE_CLASSES: Record<string, string> = {
  REQUESTED: 'bg-amber-soft text-amber-deep',
  SUSPENDED: 'bg-slate-100 text-slate-600',
  ACCEPTED: 'bg-sky-100 text-sky-800',
  AWAITING_PAYMENT: 'bg-amber-soft text-amber-deep',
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

function EmptyState({ text, actionHref, actionLabel }: {
  text: string; actionHref: string; actionLabel: string;
}) {
  return (
    <div className="rounded-xl border border-dashed border-cardline px-5 py-8 text-center">
      <p className="text-sm text-muted">{text}</p>
      <Link href={actionHref} className={`mt-4 inline-block ${primaryBtn}`}>{actionLabel}</Link>
    </div>
  );
}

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

  const [revision, setRevision] = useState(0);
  const [ordersError, setOrdersError] = useState(false);

  useEffect(() => {
    const headers = { Authorization: 'Bearer ' + accessToken };
    let controller: AbortController | undefined;
    let timer: number | undefined;

    async function readOrders(path: string, signal: AbortSignal): Promise<Order[]> {
      const res = await fetch(path, { headers, signal, cache: 'no-store' });
      if (!res.ok) throw new Error('Không tải được đơn');
      return (await res.json()).data;
    }

    async function refresh() {
      controller?.abort();
      window.clearTimeout(timer);
      if (document.hidden) {
        setMyOrders([]);
        setMySales([]);
        return;
      }
      controller = new AbortController();
      const { signal } = controller;
      try {
        const [orders, sales] = await Promise.all([
          readOrders('/api/v1/me/orders', signal),
          readOrders('/api/v1/me/sales', signal),
        ]);
        if (signal.aborted) return;
        setMyOrders(orders);
        setMySales(sales);
        setOrdersError(false);
        // Đồng bộ khi phía bên kia duyệt, đóng đơn hoặc báo tranh chấp.
        const closed = ['REJECTED', 'COMPLETED', 'CANCELLED', 'EXPIRED', 'DISPUTED'];
        if ([...orders, ...sales].some((o) => !closed.includes(o.status))) {
          timer = window.setTimeout(refresh, 10000);
        }
      } catch {
        if (signal.aborted) return;
        setMyOrders([]);
        setMySales([]);
        setOrdersError(true);
      }
    }

    void refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => {
      controller?.abort();
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [accessToken, revision]);

  useEffect(() => { fetchMyListings(accessToken).then(setMyListings).catch(() => undefined); }, [accessToken]);

  useEffect(() => {
    fetch('/api/v1/me/ratings', { headers: { Authorization: 'Bearer ' + accessToken }, cache: 'no-store' })
      .then(async (res) => { if (res.ok) setMyRatings((await res.json()).data); })
      .catch(() => undefined);
  }, [accessToken]);

  useEffect(() => {
    fetch('/api/v1/me/notifications', { headers: { Authorization: 'Bearer ' + accessToken }, cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) return;
        const body = await res.json();
        setNotifications(body.data);
        setUnread(body.meta.unreadCount);
      })
      .catch(() => undefined);
  }, [accessToken, revision]);

  async function markNotificationRead(item: Notification) {
    if (item.read) return;
    const res = await fetch(`/api/v1/me/notifications/${item.id}/read`, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + accessToken },
    });
    if (res.ok) {
      const body = await res.json();
      setUnread(body.meta.unreadCount);
      setNotifications((prev) => prev.map((n) => (n.id === item.id ? { ...n, read: true } : n)));
    }
  }

  async function readAllNotifications() {
    const res = await fetch('/api/v1/me/notifications/read-all', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + accessToken },
    });
    if (res.ok) {
      setUnread(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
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
        {o.status === 'REQUESTED' && (
          <button onClick={() => void orderAction(o.id, 'withdraw')} className={secondaryBtn}>Rút yêu cầu</button>
        )}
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
        {o.status === 'REQUESTED' && (
          <>
            <button onClick={() => void orderAction(o.id, 'accept', {})} className={primaryBtn}>Chấp nhận</button>
            <button onClick={() => void orderAction(o.id, 'reject')} className={dangerBtn}>Từ chối</button>
          </>
        )}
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
          <span>· {side === 'buyer' ? 'Người bán' : 'Người yêu cầu'}: <span className="font-semibold text-ink">{partnerName}</span></span>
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
                <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${o.sellerHandoverConfirmed ? 'bg-mint-text' : 'bg-amber'}`} />
                <span>Người bán: {o.sellerHandoverConfirmed ? 'đã xác nhận giao sách' : 'đang chờ xác nhận giao'}</span>
              </li>
              <li className="flex items-center gap-2">
                <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${o.buyerHandoverConfirmed ? 'bg-mint-text' : 'bg-amber'}`} />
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

  const availableListings = myListings.filter((l) => l.status === 'AVAILABLE').length;
  const openOrders = [...myOrders, ...mySales].filter((o) => OPEN_STATUSES.includes(o.status)).length;
  const completedOrders = [...myOrders, ...mySales].filter((o) => o.status === 'COMPLETED').length;
  const waitingSales = mySales.filter((o) => o.status === 'REQUESTED').length;
  const initials = user.displayName.trim().split(/\s+/).slice(-2)
    .map((part) => part.charAt(0).toUpperCase()).join('');

  const stats = [
    { label: 'Tin đang trống', value: availableListings, sub: `trong ${myListings.length} tin của tôi`, href: '#tin-cua-toi' },
    { label: 'Đơn đang xử lý', value: openOrders, sub: waitingSales > 0 ? `${waitingSales} yêu cầu chờ bạn duyệt` : 'không có yêu cầu chờ duyệt', href: '#yeu-cau-den' },
    { label: 'Giao dịch hoàn tất', value: completedOrders, sub: 'cả mua, đổi và tặng', href: '#yeu-cau-cua-toi' },
    { label: 'Thông báo chưa đọc', value: unread, sub: unread > 0 ? 'bấm để xem ngay' : 'đã đọc hết', href: '#thong-bao' },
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
            <p className="mt-2 inline-flex rounded-full bg-amber-soft px-3 py-1 text-xs font-semibold text-amber-deep">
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
          <a key={stat.label} href={stat.href}
            className="card p-4 transition hover:border-teal sm:p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">{stat.label}</p>
            <p className="mt-1 text-3xl font-extrabold tabular-nums text-petrol">{stat.value}</p>
            <p className="mt-1 text-xs text-muted">{stat.sub}</p>
          </a>
        ))}
      </div>

      {ordersError && (
        <p role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          Không tải được đơn và liên hệ.{' '}
          <button onClick={() => setRevision((v) => v + 1)} className="font-semibold underline">Thử lại</button>
        </p>
      )}

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
        <main className="order-1 min-w-0 space-y-6 lg:order-2">
          <SectionCard id="yeu-cau-den" title="Yêu cầu đến tin của tôi" count={mySales.length}
            description="Đơn người khác gửi tới tin của bạn. Duyệt, xác nhận thu tiền và bàn giao tại đây.">
            {mySales.length === 0 ? (
              <EmptyState text="Chưa có yêu cầu nào đến tin của bạn. Đăng thêm tin để sinh viên khác tìm thấy sách của bạn."
                actionHref="/sell" actionLabel="Đăng tin bán sách" />
            ) : (
              <ul className="space-y-3">{mySales.map((o) => orderCard(o, 'seller'))}</ul>
            )}
          </SectionCard>

          <SectionCard id="tin-cua-toi" title="Tin của tôi" count={myListings.length}
            description="Sửa, gia hạn hoặc rút tin đang đăng. Tin hết hạn sẽ tạm ẩn khỏi tìm kiếm.">
            <MyListings token={accessToken} listings={myListings}
              onChanged={() => fetchMyListings(accessToken).then(setMyListings).catch(() => undefined)} />
          </SectionCard>

          <SectionCard id="yeu-cau-cua-toi" title="Yêu cầu của tôi" count={myOrders.length}
            description="Đơn bạn gửi đi khi mua, đổi hoặc xin tặng sách, kèm thanh toán và đánh giá sau giao dịch.">
            {myOrders.length === 0 ? (
              <EmptyState text="Bạn chưa gửi yêu cầu nào. Tìm sách theo môn học để bắt đầu giao dịch đầu tiên."
                actionHref="/search" actionLabel="Tìm sách" />
            ) : (
              <ul className="space-y-3">{myOrders.map((o) => orderCard(o, 'buyer'))}</ul>
            )}
          </SectionCard>
        </main>

        <aside className="order-2 min-w-0 space-y-6 lg:order-1">
          <SectionCard id="ho-so" title="Hồ sơ" description="Tên hiển thị và kênh liên hệ chỉ mở cho đối tác trong đơn đã duyệt.">
            <ProfileNameForm />
            <MyContact token={accessToken} />
          </SectionCard>

          <SectionCard id="thong-bao" title="Thông báo" count={unread > 0 ? unread : undefined}
            description="Cập nhật mới nhất về các đơn của bạn.">
            {notifications.length === 0 ? (
              <p className="rounded-xl border border-dashed border-cardline px-4 py-6 text-center text-sm text-muted">
                Chưa có thông báo nào. Khi có yêu cầu mới hoặc đơn được duyệt, thông báo sẽ hiện tại đây.
              </p>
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
                  {notifications.slice(0, 6).map((item) => (
                    <li key={item.id}>
                      <button type="button" onClick={() => void markNotificationRead(item)}
                        className={`w-full rounded-xl border px-4 py-3 text-left ${item.read ? 'border-cardline bg-white' : 'border-amber bg-amber-soft/50'}`}>
                        <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-petrol">
                          {!item.read && <span aria-hidden className="h-2 w-2 shrink-0 rounded-full bg-amber" />}
                          {NOTIFICATION_LABELS[item.type] ?? item.title}
                        </span>
                        <span className="mt-1 block text-sm text-ink">{item.message}</span>
                        <span className="mt-1 block text-xs text-muted">
                          {new Date(item.createdAt).toLocaleString('vi-VN')}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </SectionCard>
        </aside>
      </div>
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
        <button disabled={busy} className="w-full rounded-full bg-amber px-5 py-3 font-bold text-petrol-deep disabled:opacity-60">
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
          className="rounded-full bg-amber px-4 py-2 text-sm font-bold text-petrol-deep disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy ? 'Đang lưu…' : 'Lưu tên'}
        </button>
      </div>
      {saved && <p className="mt-2 text-sm font-medium text-mint-text">Đã lưu tên hiển thị mới.</p>}
      {error && <p role="alert" className="mt-2 text-sm font-medium text-red-700">{error}</p>}
    </div>
  );
}
