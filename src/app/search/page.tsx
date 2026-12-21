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
  universityCode: string;
  universityName: string;
  priceVnd: number;
  conditionGrade: string;
  type: string;
  originality: string;
  matchReason: string;
  sellerName: string;
  sellerEmailVerified: boolean;
  sellerRatingAverage: number | null;
  sellerRatingCount: number;
  courseTypicalSemester: number | null;
};

const inputClass = 'rounded-xl border border-cardline bg-white px-4 py-3 text-ink outline-none focus:border-petrol';
const originalityLabels: Record<string, string> = { ORIGINAL: 'Bản gốc', PHOTO: 'Bản photo' };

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
  const [catalogError, setCatalogError] = useState(false);
  const [q, setQ] = useState(params.get('q') ?? '');
  const [university, setUniversity] = useState(params.get('university')?.trim().toUpperCase() ?? '');
  const [course, setCourse] = useState(params.get('course') ?? '');
  const [grade, setGrade] = useState('');
  const [sort, setSort] = useState('newest');
  const [items, setItems] = useState<SearchItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => { fetchFaculties().then(setFaculties).catch(() => setCatalogError(true)); }, []);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setLoading(true);
    setError('');
    const query = new URLSearchParams({ q, university, course, grade, sort });
    fetch(`${API_BASE}/search?${query.toString()}`, { signal })
      .then(async (res) => {
        if (!res.ok) throw new Error('Tìm kiếm thất bại');
        const { data } = await res.json();
        if (!signal.aborted) setItems(data);
      })
      .catch(() => { if (!signal.aborted) setError('Không tải được kết quả tìm kiếm'); })
      .finally(() => { if (!signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [q, university, course, grade, sort]);

  const universities = new Map<string, string>();
  const courses = new Map<string, Set<string>>();
  for (const faculty of faculties) {
    const school = faculty.universityCode.toUpperCase();
    universities.set(school, faculty.universityName);
    if (university && school !== university) continue;
    for (const { code, name } of faculty.courses) {
      const names = courses.get(code) ?? new Set<string>();
      names.add(name);
      courses.set(code, names);
    }
  }

  return (
    <section>
      <p className="eyebrow">Tìm sách</p>
      <h1 className="section-title">Sách cũ đang được bán</h1>
      <div className="title-rule" />
      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-[1.3fr_1fr_1fr_auto_auto]">
        <input className={`${inputClass} col-span-2 min-w-0 xl:col-span-1`} aria-label="Tìm theo tên sách, tác giả, môn học (không cần dấu)"
          placeholder="Tìm theo tên sách, tác giả, môn học" value={q} onChange={(e) => setQ(e.target.value)} />
        <select aria-label="Trường" className={`${inputClass} col-span-2 min-w-0 text-ellipsis xl:col-span-1`}
          value={university} onChange={(e) => setUniversity(e.target.value)}>
          <option value="">Tất cả các trường</option>
          {university && !universities.has(university) && <option value={university}>{university}</option>}
          {Array.from(universities, ([code, name]) => <option key={code} value={code}>{code} — {name}</option>)}
        </select>
        <select aria-label="Môn học" className={`${inputClass} col-span-2 min-w-0 text-ellipsis xl:col-span-1`} value={course} onChange={(e) => setCourse(e.target.value)}>
          <option value="">Mọi môn học</option>
          {course && !courses.has(course) && <option value={course}>{course}</option>}
          {Array.from(courses, ([code, names]) => <option key={code} value={code}>{code} — {Array.from(names).join(' / ')}</option>)}
        </select>
        <select aria-label="Tình trạng" className={`${inputClass} min-w-0 max-sm:px-2 max-sm:text-sm`} value={grade} onChange={(e) => setGrade(e.target.value)}>
          <option value="">Mọi tình trạng</option>
          {Object.entries(GRADE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <select aria-label="Sắp xếp" className={`${inputClass} min-w-0 max-sm:px-2 max-sm:text-sm`} value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="newest">Mới nhất</option>
          <option value="price_asc">Giá thấp → cao</option>
          <option value="price_desc">Giá cao → thấp</option>
        </select>
      </div>
      {catalogError && <p role="alert" className="mt-4 text-sm text-red-700">Không tải được danh sách trường và môn học. Vui lòng tải lại trang.</p>}
      {error ? (
        <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>
      ) : loading ? (
        <p className="mt-8 text-muted">Đang tìm…</p>
      ) : items.length === 0 ? (
        <div role="status" className="card mt-8 break-words p-8 text-center">
          <p className="text-balance font-semibold text-ink">
            {university ? `Không có tin phù hợp tại ${universities.get(university) ?? university}` : 'Chưa có sách nào khớp với tìm kiếm'}
          </p>
          <p className="mt-2 text-sm text-muted">Thử bỏ bớt bộ lọc, hoặc đăng tin bán cuốn sách bạn đang có.</p>
          <Link href="/sell" className="mt-4 inline-block rounded-full bg-amber px-5 py-2 font-bold text-petrol-deep">Đăng tin</Link>
        </div>
      ) : (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <article key={item.listingId} className="card flex h-full min-w-0 flex-col break-words p-5">
              <p className="mb-3 flex items-start gap-2 text-sm font-medium text-petrol">
                <span className="chip">{item.universityCode}</span>
                <span className="line-clamp-1 min-w-0">{item.universityName}</span>
              </p>
              <p className="line-clamp-2 text-xs font-bold uppercase tracking-[0.12em] text-muted">
                <Link href={`/${item.universityCode.toLowerCase()}/course/${item.courseCode}`} className="hover:underline">
                  {item.courseCode} · {item.courseName}
                </Link>
                {item.courseTypicalSemester ? ` · thường học ở học kỳ ${item.courseTypicalSemester}` : ''}
              </p>
              <h3 title={item.title} className="mt-2 line-clamp-2 text-[17px] font-semibold leading-snug text-ink">{item.title}</h3>
              <p className="mt-1 line-clamp-1 min-h-5 text-sm text-muted">{item.author ?? ''}{item.editionYear ? ` · ${item.editionYear}` : ''}</p>
              <div className="mt-auto pt-3">
              <p className="text-xl font-extrabold text-petrol">
                {item.type === 'GIFT' ? 'Tặng miễn phí' : item.type === 'EXCHANGE' ? 'Đổi sách' : formatVnd(item.priceVnd)}
              </p>
              <p className="mt-1 line-clamp-2 text-sm text-muted">
                {TYPE_LABELS[item.type] ?? item.type} · {originalityLabels[item.originality] ?? item.originality} · Tình trạng: {GRADE_LABELS[item.conditionGrade] ?? item.conditionGrade} · {item.sellerName}
                {item.sellerEmailVerified ? ' · Email trường đã xác minh' : ''}
              </p>
              <p className="mt-1 text-sm text-muted">
                {item.sellerRatingCount > 0 && item.sellerRatingAverage !== null
                  ? <>Chủ tin: <span className="font-semibold text-amber-deep">★ {item.sellerRatingAverage.toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</span> ({item.sellerRatingCount} đánh giá)</>
                  : 'Chủ tin chưa có đánh giá'}
              </p>
              <p className="mt-1 line-clamp-1 min-h-4 text-xs text-muted">{MATCH_REASON_LABELS[item.matchReason] ?? ''}</p>
              <OrderActions item={item} />
              </div>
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
