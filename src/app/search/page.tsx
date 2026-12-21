'use client';

import Link from 'next/link';
import { Suspense, useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'next/navigation';
import { API_BASE, fetchFaculties, type FacultyView } from '@/lib/api';
import { GRADE_LABELS, MATCH_REASON_LABELS, TYPE_LABELS, fetchMyListings, formatVnd, type Listing } from '@/lib/listings';
import { useAuth } from '@/lib/auth';

type SearchItem = {
  listingId: number;
  title: string;
  author: string | null;
  editionYear: number | null;
  courseCode: string;
  courseName: string;
  priceVnd: number;
  conditionGrade: string;
  type: string;
  originality: string;
  matchReason: string;
  sellerName: string;
  sellerEmailVerified: boolean;
};

const inputClass = 'rounded-xl border border-cardline bg-white px-4 py-3 text-ink outline-none focus:border-petrol';

function OrderActions({ item }: { item: SearchItem }) {
  const { accessToken } = useAuth();
  const [offers, setOffers] = useState<Listing[] | null>(null);
  const [offeredId, setOfferedId] = useState('');
  const [topUp, setTopUp] = useState('0');
  const [method, setMethod] = useState('CASH');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const exchange = item.type === 'EXCHANGE';
  const opening = exchange && offers === null;
  const offered = offers?.find((listing) => listing.id === Number(offeredId));
  const topUpVnd = Number(topUp.replaceAll('.', ''));
  const validAmount = /^(\d+|\d{1,3}(\.\d{3})+)$/.test(topUp) && Number.isSafeInteger(topUpVnd);
  const needsPayment = item.type === 'SELL' || (exchange && validAmount && topUpVnd > 0);
  const disabled = busy || (offers !== null && (!offered || !validAmount));
  const action = item.type === 'GIFT' ? 'Xin nhận tặng' : exchange ? 'Gửi yêu cầu đổi' : 'Gửi yêu cầu mua';

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (disabled || sent) return;
    if (!accessToken) { window.location.href = '/account'; return; }
    setBusy(true);
    setError('');
    try {
      if (opening) {
        const mine = await fetchMyListings(accessToken);
        if (mine.some((listing) => listing.id === item.listingId)) {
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
          'Idempotency-Key': 'web-' + item.listingId + '-' + Date.now(),
        },
        body: JSON.stringify({
          listingId: item.listingId,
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
              aria-invalid={!validAmount} aria-describedby={`top-up-${item.listingId}`} />
          </label>
          <p id={`top-up-${item.listingId}`} role={validAmount ? 'status' : 'alert'}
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

function SearchContent() {
  const params = useSearchParams();
  const [faculties, setFaculties] = useState<FacultyView[]>([]);
  const [q, setQ] = useState(params.get('q') ?? '');
  const [course, setCourse] = useState(params.get('course') ?? '');
  const [grade, setGrade] = useState('');
  const [sort, setSort] = useState('newest');
  const [items, setItems] = useState<SearchItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => { fetchFaculties().then(setFaculties).catch(() => undefined); }, []);

  useEffect(() => {
    setLoading(true);
    const query = new URLSearchParams({ q, course, grade, sort });
    fetch(`${API_BASE}/search?${query.toString()}`)
      .then(async (res) => {
        if (!res.ok) throw new Error('Tìm kiếm thất bại');
        setItems((await res.json()).data);
        setError('');
      })
      .catch(() => setError('Không tải được kết quả tìm kiếm'))
      .finally(() => setLoading(false));
  }, [q, course, grade, sort]);

  const courses = faculties.flatMap((f) => f.courses);

  return (
    <section>
      <p className="eyebrow">Tìm sách</p>
      <h1 className="section-title">Sách cũ đang được bán</h1>
      <div className="title-rule" />
      <div className="mt-6 flex flex-wrap gap-3">
        <input className={`${inputClass} min-w-64 flex-1`} placeholder="Tìm theo tên sách, tác giả, môn học (không cần dấu)…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className={`${inputClass} min-w-0 w-full sm:w-64`} value={course} onChange={(e) => setCourse(e.target.value)}>
          <option value="">Mọi môn học</option>
          {courses.map((c) => <option key={c.code} value={c.code}>{c.code} — {c.name}</option>)}
        </select>
        <select className={`${inputClass} min-w-0 max-sm:flex-1 max-sm:px-2 max-sm:text-sm`} value={grade} onChange={(e) => setGrade(e.target.value)}>
          <option value="">Mọi tình trạng</option>
          {Object.entries(GRADE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <select className={`${inputClass} min-w-0 max-sm:flex-1 max-sm:px-2 max-sm:text-sm`} value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="newest">Mới nhất</option>
          <option value="price_asc">Giá thấp → cao</option>
          <option value="price_desc">Giá cao → thấp</option>
        </select>
      </div>
      {error && <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>}
      {loading ? (
        <p className="mt-8 text-muted">Đang tìm…</p>
      ) : items.length === 0 ? (
        <div className="card mt-8 p-8 text-center">
          <p className="font-semibold text-ink">Chưa có sách nào khớp với tìm kiếm</p>
          <p className="mt-2 text-sm text-muted">Thử bỏ bớt bộ lọc, hoặc đăng tin bán cuốn sách bạn đang có.</p>
          <Link href="/sell" className="mt-4 inline-block rounded-full bg-amber px-5 py-2 font-bold text-petrol-deep">Đăng tin</Link>
        </div>
      ) : (
        <div className="mt-6 grid items-start gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <article key={item.listingId} className="card min-w-0 break-words p-5">
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted">{item.courseCode} · {item.courseName}</p>
              <h3 className="mt-2 text-[17px] font-semibold leading-snug text-ink">{item.title}</h3>
              <p className="mt-1 text-sm text-muted">{item.author ?? ''}{item.editionYear ? ` · ${item.editionYear}` : ''}</p>
              <p className="mt-3 text-xl font-extrabold text-petrol">
                {item.type === 'GIFT' ? 'Tặng miễn phí' : item.type === 'EXCHANGE' ? 'Đổi sách' : formatVnd(item.priceVnd)}
              </p>
              <p className="mt-1 text-sm text-muted">
                {TYPE_LABELS[item.type] ?? item.type} · Bản gốc · Tình trạng: {GRADE_LABELS[item.conditionGrade] ?? item.conditionGrade} · {item.sellerName}
                {item.sellerEmailVerified ? ' · Email trường đã xác minh' : ''}
              </p>
              <p className="mt-1 text-xs text-muted">{MATCH_REASON_LABELS[item.matchReason] ?? ''}</p>
              <OrderActions item={item} />
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<p className="text-muted">Đang tải…</p>}>
      <SearchContent />
    </Suspense>
  );
}
