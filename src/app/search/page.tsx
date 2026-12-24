'use client';

import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { fetchFaculties, type FacultyView } from '@/lib/api';
import { API_BASE } from '@/lib/api';
import { GRADE_LABELS, MATCH_REASON_LABELS, TYPE_LABELS, formatVnd } from '@/lib/listings';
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
  const [requested, setRequested] = useState<Record<number, string>>({});
  const [verificationRequired, setVerificationRequired] = useState<Record<number, boolean>>({});
  const [payMethod, setPayMethod] = useState<Record<number, string>>({});
  const { accessToken, authenticatedFetch } = useAuth();
  async function sendRequest(item: SearchItem) {
    if (!accessToken) { window.location.href = '/account'; return; }
    const method = item.type === 'GIFT' ? null : (payMethod[item.listingId] ?? 'CASH');
    const res = await authenticatedFetch('/api/v1/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': 'web-' + item.listingId + '-' + Date.now() },
      body: JSON.stringify({ listingId: item.listingId, paymentMethod: method }),
    });
    const body = await res.json().catch(() => null);
    setRequested({ ...requested, [item.listingId]: res.ok ? 'Đã gửi yêu cầu — chờ người bán chấp nhận trong Tài khoản' : (body?.error?.message ?? 'Gửi yêu cầu thất bại') });
    setVerificationRequired({ ...verificationRequired, [item.listingId]: body?.error?.code === 'EMAIL_NOT_VERIFIED' });
  }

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
        <select className={inputClass} value={course} onChange={(e) => setCourse(e.target.value)}>
          <option value="">Mọi môn học</option>
          {courses.map((c) => <option key={c.code} value={c.code}>{c.code} — {c.name}</option>)}
        </select>
        <select className={inputClass} value={grade} onChange={(e) => setGrade(e.target.value)}>
          <option value="">Mọi tình trạng</option>
          {Object.entries(GRADE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <select className={inputClass} value={sort} onChange={(e) => setSort(e.target.value)}>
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
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <article key={item.listingId} className="card p-5">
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
              {item.type === 'SELL' && (
                <select className={`${inputClass} mt-3 w-full`} value={payMethod[item.listingId] ?? 'CASH'}
                  onChange={(e) => setPayMethod({ ...payMethod, [item.listingId]: e.target.value })}>
                  <option value="CASH">Trả tiền mặt khi gặp</option>
                  <option value="BANK_TRANSFER">Chuyển khoản ngân hàng</option>
                  <option value="EWALLET">Ví điện tử</option>
                </select>
              )}
              <button onClick={() => void sendRequest(item)} className="mt-4 w-full rounded-full bg-amber px-4 py-2 font-bold text-petrol-deep">
                {item.type === 'GIFT' ? 'Xin nhận tặng' : item.type === 'EXCHANGE' ? 'Gửi yêu cầu đổi' : 'Gửi yêu cầu mua'}
              </button>
              {requested[item.listingId] && <p className="mt-2 text-sm font-medium text-petrol">{requested[item.listingId]}</p>}
              {verificationRequired[item.listingId] && (
                <Link href="/verify-email" className="mt-2 block text-sm font-semibold text-teal underline">
                  Xác minh email trường để tiếp tục
                </Link>
              )}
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
