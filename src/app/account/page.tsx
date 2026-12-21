'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useAuth, type User } from '@/lib/auth';
import { MyContact, PartnerContact } from './Contact';
import { OrderRating, type MyRating } from './Rating';
import MyListings from './MyListings';
import OrderTimeline from './OrderTimeline';
import PaymentSimulator from './PaymentSimulator';
import { GRADE_LABELS, LISTING_STATUS_LABELS, ORDER_STATUS_LABELS, TYPE_LABELS, fetchMyListings, formatVnd, type Listing } from '@/lib/listings';

const inputClass = 'w-full rounded-xl border border-cardline bg-white px-4 py-3 text-ink outline-none focus:border-petrol';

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
};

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

  function orderLine(o: Order) {
    const amount = o.listingType === 'GIFT' ? 'Miễn phí'
      : o.listingType === 'EXCHANGE' ? (o.topUpVnd > 0 ? `Đổi sách + bù ${formatVnd(o.topUpVnd)}` : 'Đổi sách')
      : formatVnd(o.priceVnd);
    const method = o.paymentMethod === 'CASH' ? 'tiền mặt' : o.paymentMethod ? 'chuyển khoản/ví' : '';
    return `${amount}${method ? ' · ' + method : ''} · ${ORDER_STATUS_LABELS[o.status] ?? o.status}`;
  }

  function buyerActions(o: Order) {
    return (
      <div className="mt-3 flex flex-wrap gap-2">
        {o.status === 'REQUESTED' && (
          <button onClick={() => void orderAction(o.id, 'withdraw')} className="rounded-full border border-teal px-4 py-1 text-sm font-semibold text-teal">Rút yêu cầu</button>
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
                className="rounded-full bg-amber px-4 py-1 text-sm font-bold text-petrol-deep"
              >
                Tôi đã chuyển khoản
              </button>
              <p className="mt-1 text-xs text-muted">
                Chuyển khoản thật do hai bên tự thực hiện ngoài hệ thống; bấm nút này để báo đã trả, chủ tin xác nhận đã nhận tiền rồi mới bàn giao. Hoặc dùng bộ mô phỏng bên dưới khi trình diễn.
              </p>
            </div>
            <PaymentSimulator orderId={o.id} token={accessToken}
              onChanged={() => setRevision((v) => v + 1)} />
          </>
        )}
        {o.status === 'AWAITING_HANDOVER' && (
          <button onClick={() => void orderAction(o.id, 'confirm-handover')} className="rounded-full bg-amber px-4 py-1 text-sm font-bold text-petrol-deep">Đã nhận sách</button>
        )}
        {['ACCEPTED', 'AWAITING_PAYMENT', 'BUYER_REPORTED_PAID', 'AWAITING_HANDOVER'].includes(o.status) && (
          <>
            <button onClick={() => void orderAction(o.id, 'cancel', { reason: 'Người mua hủy' })} className="rounded-full border border-teal px-4 py-1 text-sm font-semibold text-teal">Hủy đơn</button>
            <button onClick={() => void orderAction(o.id, 'report-problem', { reason: 'Người mua báo vấn đề' })} className="rounded-full border border-red-300 px-4 py-1 text-sm font-semibold text-red-700">Báo vấn đề</button>
          </>
        )}
      </div>
    );
  }

  function sellerActions(o: Order) {
    return (
      <div className="mt-3 flex flex-wrap gap-2">
        {o.status === 'REQUESTED' && (
          <>
            <button onClick={() => void orderAction(o.id, 'accept', {})} className="rounded-full bg-amber px-4 py-1 text-sm font-bold text-petrol-deep">Chấp nhận</button>
            <button onClick={() => void orderAction(o.id, 'reject')} className="rounded-full border border-teal px-4 py-1 text-sm font-semibold text-teal">Từ chối</button>
          </>
        )}
        {o.status === 'BUYER_REPORTED_PAID' && (
          <button onClick={() => void orderAction(o.id, 'confirm-received')} className="rounded-full bg-amber px-4 py-1 text-sm font-bold text-petrol-deep">Xác nhận đã nhận tiền</button>
        )}
        {o.status === 'AWAITING_HANDOVER' && (
          <button onClick={() => void orderAction(o.id, 'confirm-handover')} className="rounded-full bg-amber px-4 py-1 text-sm font-bold text-petrol-deep">{o.paymentMethod === 'CASH' ? 'Đã giao sách và nhận tiền' : 'Đã giao sách'}</button>
        )}
        {['ACCEPTED', 'AWAITING_PAYMENT', 'BUYER_REPORTED_PAID', 'AWAITING_HANDOVER'].includes(o.status) && (
          <>
            <button onClick={() => void orderAction(o.id, 'cancel', { reason: 'Người bán hủy' })} className="rounded-full border border-teal px-4 py-1 text-sm font-semibold text-teal">Hủy đơn</button>
            <button onClick={() => void orderAction(o.id, 'report-problem', { reason: 'Người bán báo vấn đề' })} className="rounded-full border border-red-300 px-4 py-1 text-sm font-semibold text-red-700">Báo vấn đề</button>
          </>
        )}
      </div>
    );
  }

  return (
    <section className="mx-auto max-w-xl [overflow-wrap:anywhere]">
      <p className="eyebrow">Tài khoản</p>
      <h1 className="section-title">{user.displayName}</h1>
      <div className="title-rule" />
      <div className="card mt-6 p-6">
        <p className="text-muted">{user.email}</p>
        {user.emailVerified ? (
          <p className="mt-3 inline-flex rounded-full bg-mint px-3 py-1 text-sm font-semibold text-mint-ink">
            Email trường đã xác minh{user.universityCode ? ` · ${user.universityCode}` : ''}
          </p>
        ) : (
          <p className="mt-3 text-sm text-muted">
            Email trường{user.universityCode ? ` ${user.universityCode}` : ''} — chờ xác minh hộp thư để nhận huy hiệu xác minh.
          </p>
        )}
        <ProfileNameForm />
        <MyContact token={accessToken} />
        <h2 className="mt-8 text-lg font-bold text-petrol">Tin của tôi</h2>
        <MyListings token={accessToken} listings={myListings}
          onChanged={() => fetchMyListings(accessToken).then(setMyListings).catch(() => undefined)} />
        {ordersError && (
          <p role="alert" className="mt-6 text-sm text-red-700">
            Không tải được đơn và liên hệ. <button onClick={() => setRevision((v) => v + 1)} className="underline">Thử lại</button>
          </p>
        )}
        <h2 className="mt-8 text-lg font-bold text-petrol">Yêu cầu của tôi</h2>
        {myOrders.length === 0 ? <p className="mt-2 text-sm text-muted">Chưa có yêu cầu nào.</p> : (
          <ul className="mt-3 space-y-3">{myOrders.map((o) => (
            <li key={o.id} className="rounded-xl border border-cardline p-4">
              <p className="font-semibold text-ink">{o.bookTitle}</p>
              <p className="mt-1 text-sm text-muted">{orderLine(o)} · người bán: {o.sellerName}</p>
              <PartnerContact order={o} token={accessToken} />
              <OrderTimeline orderId={o.id} token={accessToken} />
              {o.status === 'COMPLETED' && (
                <OrderRating orderId={o.id} partnerName={o.sellerName} token={accessToken}
                  existing={myRatings.find((r) => r.orderId === o.id)}
                  onRated={(rating) => setMyRatings((prev) => [...prev, rating])} />
              )}
              {buyerActions(o)}
              {msg[o.id] && <p className="mt-2 text-sm font-medium text-red-700">{msg[o.id]}</p>}
            </li>))}</ul>)}
        <h2 className="mt-8 text-lg font-bold text-petrol">Yêu cầu đến tin của tôi</h2>
        {mySales.length === 0 ? <p className="mt-2 text-sm text-muted">Chưa có yêu cầu nào.</p> : (
          <ul className="mt-3 space-y-3">{mySales.map((o) => (
            <li key={o.id} className="rounded-xl border border-cardline p-4">
              <p className="font-semibold text-ink">{o.bookTitle}</p>
              <p className="mt-1 text-sm text-muted">{orderLine(o)} · người yêu cầu: {o.buyerName}</p>
              <PartnerContact order={o} token={accessToken} />
              <OrderTimeline orderId={o.id} token={accessToken} />
              {o.status === 'COMPLETED' && (
                <OrderRating orderId={o.id} partnerName={o.buyerName} token={accessToken}
                  existing={myRatings.find((r) => r.orderId === o.id)}
                  onRated={(rating) => setMyRatings((prev) => [...prev, rating])} />
              )}
              {sellerActions(o)}
              {msg[o.id] && <p className="mt-2 text-sm font-medium text-red-700">{msg[o.id]}</p>}
            </li>))}</ul>)}
        <button onClick={() => void logout()} className="mt-6 rounded-full border border-teal px-5 py-2 font-semibold text-teal hover:bg-teal hover:text-white">
          Đăng xuất
        </button>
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
    <div className="mt-6">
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
      {saved && <p className="mt-2 text-sm font-medium text-mint-ink">Đã lưu tên hiển thị mới.</p>}
      {error && <p role="alert" className="mt-2 text-sm font-medium text-red-700">{error}</p>}
    </div>
  );
}
