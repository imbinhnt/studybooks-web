'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { useEffect } from 'react';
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
  const router = useRouter();
  const { user, accessToken, authenticatedFetch, login, register, logout } = useAuth();
  const [myListings, setMyListings] = useState<Listing[]>([]);
  const [myOrders, setMyOrders] = useState<Order[]>([]);
  const [mySales, setMySales] = useState<Order[]>([]);
  const [msg, setMsg] = useState<Record<number, string>>({});
  const [verificationRequired, setVerificationRequired] = useState(false);

  async function loadOrders() {
    if (!accessToken) return;
    const [o, s] = await Promise.all([
      authenticatedFetch('/api/v1/me/orders').then((r) => r.json()).catch(() => null),
      authenticatedFetch('/api/v1/me/sales').then((r) => r.json()).catch(() => null),
    ]);
    setMyOrders(o?.data ?? []);
    setMySales(s?.data ?? []);
  }

  useEffect(() => { void loadOrders(); }, [accessToken]);
  useEffect(() => { if (accessToken) fetchMyListings(authenticatedFetch).then(setMyListings).catch(() => undefined); }, [accessToken, authenticatedFetch]);

  async function orderAction(id: number, action: string, body?: unknown) {
    const res = await authenticatedFetch('/api/v1/orders/' + id + '/' + action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      setMsg({ ...msg, [id]: data?.error?.message ?? 'Thao tác thất bại' });
      if (data?.error?.code === 'EMAIL_NOT_VERIFIED') setVerificationRequired(true);
    }
    await loadOrders();
  }

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [verifiedNotice, setVerifiedNotice] = useState(false);

  useEffect(() => {
    setVerifiedNotice(new URLSearchParams(window.location.search).get('verified') === '1');
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'login') await login(email, password);
      else {
        await register(email, password, displayName);
        router.push(`/verify-email?email=${encodeURIComponent(email.trim())}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Có lỗi xảy ra');
    } finally {
      setBusy(false);
    }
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
          <button onClick={() => void orderAction(o.id, 'report-paid')} className="rounded-full bg-amber px-4 py-1 text-sm font-bold text-petrol-deep">Tôi đã chuyển khoản</button>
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

  if (user) {
    return (
      <section className="mx-auto max-w-xl">
        <p className="eyebrow">Tài khoản</p>
        <h1 className="section-title">{user.displayName}</h1>
        <div className="title-rule" />
        {verifiedNotice && (
          <p role="status" className="mt-6 rounded-xl bg-mint px-4 py-3 text-sm font-medium text-mint-ink">
            Email trường đã được xác minh thành công. Bạn có thể tiếp tục sử dụng StudyBooks.
          </p>
        )}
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
          {verificationRequired && (
            <Link href="/verify-email" className="mt-3 inline-block text-sm font-semibold text-teal underline">
              Xác minh email trường để tiếp tục
            </Link>
          )}
          <h2 className="mt-8 text-lg font-bold text-petrol">Tin của tôi</h2>
          {myListings.length === 0 ? (
            <p className="mt-2 text-sm text-muted">Bạn chưa có tin nào. <a className="font-semibold text-teal underline" href="/sell">Đăng tin đầu tiên</a></p>
          ) : (
            <ul className="mt-3 space-y-3">
              {myListings.map((l) => (
                <li key={l.id} className="rounded-xl border border-cardline p-4">
                  <p className="font-semibold text-ink">{l.title}</p>
                  <p className="mt-1 text-sm text-muted">
                    {TYPE_LABELS[l.type] ?? l.type}{l.type === 'SELL' ? ` · ${formatVnd(l.priceVnd)}` : ''} · {GRADE_LABELS[l.conditionGrade] ?? l.conditionGrade} · {LISTING_STATUS_LABELS[l.status] ?? l.status}
                  </p>
                </li>
              ))}
            </ul>
          )}
          <h2 className="mt-8 text-lg font-bold text-petrol">Yêu cầu của tôi</h2>
          {myOrders.length === 0 ? <p className="mt-2 text-sm text-muted">Chưa có yêu cầu nào.</p> : (
            <ul className="mt-3 space-y-3">{myOrders.map((o) => (
              <li key={o.id} className="rounded-xl border border-cardline p-4">
                <p className="font-semibold text-ink">{o.bookTitle}</p>
                <p className="mt-1 text-sm text-muted">{orderLine(o)} · người bán: {o.sellerName}</p>
                {buyerActions(o)}
                {msg[o.id] && <p className="mt-2 text-sm font-medium text-red-700">{msg[o.id]}</p>}
              </li>))}</ul>)}
          <h2 className="mt-8 text-lg font-bold text-petrol">Yêu cầu đến tin của tôi</h2>
          {mySales.length === 0 ? <p className="mt-2 text-sm text-muted">Chưa có yêu cầu nào.</p> : (
            <ul className="mt-3 space-y-3">{mySales.map((o) => (
              <li key={o.id} className="rounded-xl border border-cardline p-4">
                <p className="font-semibold text-ink">{o.bookTitle}</p>
                <p className="mt-1 text-sm text-muted">{orderLine(o)} · người yêu cầu: {o.buyerName}</p>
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

  return (
    <section className="mx-auto max-w-xl">
      <p className="eyebrow">Tài khoản</p>
      <h1 className="section-title">{mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'}</h1>
      <div className="title-rule" />
      {verifiedNotice && (
        <p role="status" className="mt-6 rounded-xl bg-mint px-4 py-3 text-sm font-medium text-mint-ink">
          Email trường đã được xác minh thành công. Bạn có thể tiếp tục sử dụng StudyBooks.
        </p>
      )}
      <form onSubmit={onSubmit} className="card mt-6 space-y-4 p-6">
        {mode === 'register' && (
          <input className={inputClass} placeholder="Tên hiển thị" value={displayName} onChange={(e) => setDisplayName(e.target.value)} required minLength={2} />
        )}
        <input
          className={inputClass}
          type="email"
          placeholder="mssv@student.hcmue.edu.vn"
          pattern="^[a-zA-Z0-9._%+-]+@student\.hcmue\.edu\.vn$"
          title="Dùng email sinh viên có đuôi @student.hcmue.edu.vn"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        {mode === 'register' && (
          <p className="text-sm text-muted">Chỉ chấp nhận email sinh viên @student.hcmue.edu.vn.</p>
        )}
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
