'use client';

import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { API_BASE, fetchFaculties, type FacultyView } from '@/lib/api';
import { GRADE_LABELS, MATCH_REASON_LABELS, TYPE_LABELS, formatVnd } from '@/lib/listings';
import OrderActions from '@/components/OrderActions';
import ListingCover from '@/components/ListingCover';
import TrustedBadge from '@/components/TrustedBadge';
import SearchableSelect from '@/components/SearchableSelect';
import WantsMode from './WantsMode';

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
  sellerId: number;
  sellerName: string;
  sellerEmailVerified: boolean;
  sellerRatingAverage: number | null;
  sellerRatingCount: number;
  courseTypicalSemester: number | null;
  coverImageUrl: string | null;
  coverIsIllustration: boolean;
  sellerTrusted?: boolean;
};

const inputClass = 'h-11 rounded-[10px] border border-cardline bg-white px-3 text-[15px] text-ink outline-none focus:border-petrol';
const originalityLabels: Record<string, string> = { ORIGINAL: 'Bản gốc', PHOTO: 'Bản photo' };

function SearchContent() {
  const params = useSearchParams();
  const [faculties, setFaculties] = useState<FacultyView[]>([]);
  const [catalogError, setCatalogError] = useState(false);
  const [q, setQ] = useState(params.get('q') ?? '');
  const [university, setUniversity] = useState(params.get('university')?.trim().toUpperCase() ?? '');
  const [course, setCourse] = useState(params.get('course') ?? '');
  const [grade, setGrade] = useState(params.get('grade') ?? '');
  const [type, setType] = useState(params.get('type') ?? '');
  const [sort, setSort] = useState(params.get('sort') ?? 'newest');
  const mode = params.get('mode') === 'wants' ? 'wants' : 'listings';
  const [seekers, setSeekers] = useState<number | null>(null);
  const [available, setAvailable] = useState<number | null>(null);
  useEffect(() => {
    fetch(`${API_BASE}/community/stats`).then(async (res) => {
      if (res.ok) {
        const data = (await res.json()).data;
        setSeekers(data?.seekers ?? null);
        setAvailable(data?.availableListings ?? null);
      }
    }).catch(() => undefined);
  }, []);
  const [items, setItems] = useState<SearchItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { fetchFaculties().then(setFaculties).catch(() => setCatalogError(true)); }, []);

  const PAGE_SIZE = 20;

  function searchQuery(nextPage: number) {
    return new URLSearchParams({
      q, university, course, grade, type, sort,
      page: String(nextPage), size: String(PAGE_SIZE),
    });
  }

  // Đổi bộ lọc thì quay về trang đầu; "Xem thêm" nối trang kế tiếp vào danh sách hiện tại.
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setLoading(true);
    setError('');
    const query = new URLSearchParams({ q, university, course, grade, type, sort });
    if (mode === 'wants') query.set('mode', 'wants');
    window.history.replaceState(null, '', `/search?${query.toString()}`);
    fetch(`${API_BASE}/search?${searchQuery(0).toString()}`, { signal })
      .then(async (res) => {
        if (!res.ok) throw new Error('Tìm kiếm thất bại');
        const { data, meta } = await res.json();
        if (!signal.aborted) {
          setItems(data);
          setTotal(meta?.total ?? data.length);
          setPage(0);
        }
      })
      .catch(() => { if (!signal.aborted) setError('Không tải được kết quả tìm kiếm'); })
      .finally(() => { if (!signal.aborted) setLoading(false); });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, university, course, grade, type, sort]);

  async function loadMore() {
    setLoadingMore(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/search?${searchQuery(page + 1).toString()}`);
      if (!res.ok) throw new Error('Tìm kiếm thất bại');
      const { data, meta } = await res.json();
      setItems((current) => {
        const seen = new Set(current.map((item) => item.listingId));
        return [...current, ...data.filter((item: SearchItem) => !seen.has(item.listingId))];
      });
      setTotal(meta?.total ?? total);
      setPage(page + 1);
    } catch {
      setError('Không tải thêm được kết quả, hãy thử lại');
    } finally {
      setLoadingMore(false);
    }
  }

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
      <h1 className="text-2xl font-extrabold text-ink sm:text-[28px]">Tìm sách</h1>
      <div className="mt-4 grid h-10 max-w-[520px] grid-cols-2 overflow-hidden rounded-[10px] border border-cardline bg-white" role="tablist" aria-label="Chế độ tìm sách">
        <Link role="tab" aria-selected={mode === 'listings'}
          href={`/search${course ? `?course=${encodeURIComponent(course)}` : ''}`}
          className={`flex items-center justify-center px-3 text-[15px] font-bold ${
            mode === 'listings' ? 'bg-petrol text-white' : 'text-nav'}`}>
          Sách đang có ({mode === 'listings' ? total : available ?? total})
        </Link>
        <Link role="tab" aria-selected={mode === 'wants'}
          href={`/search?mode=wants${course ? `&course=${encodeURIComponent(course)}` : ''}`}
          className={`flex items-center justify-center px-3 text-[15px] font-bold ${
            mode === 'wants' ? 'bg-petrol text-white' : 'text-nav'}`}>
          Sinh viên đang tìm{seekers != null ? ` (${seekers})` : ''}
        </Link>
      </div>
      {mode === 'wants' ? (
        <WantsMode course={course} q={q} />
      ) : (
      <>
      <div className="mt-6 flex items-stretch gap-2 overflow-x-auto pb-1 md:grid md:grid-cols-4 md:gap-3 md:overflow-visible xl:grid-cols-[1.3fr_1fr_1fr_auto_auto_auto]">
        <input className={`${inputClass} min-w-[180px] shrink-0 md:col-span-2 md:min-w-0 xl:col-span-1`} aria-label="Tìm theo tên sách, tác giả, môn học (không cần dấu)"
          placeholder="Tìm sách, tác giả, mã môn" value={q} onChange={(e) => setQ(e.target.value)} />
        <select aria-label="Trường" className={`${inputClass} min-w-[130px] shrink-0 text-ellipsis md:col-span-2 md:min-w-0 xl:col-span-1`}
          value={university} onChange={(e) => setUniversity(e.target.value)}>
          <option value="">Tất cả các trường</option>
          {university && !universities.has(university) && <option value={university}>{university}</option>}
          {Array.from(universities, ([code, name]) => <option key={code} value={code}>{code} — {name}</option>)}
        </select>
        <div className="min-w-[170px] shrink-0 [&>div]:h-full [&_label]:h-full [&_span]:h-full md:col-span-2 md:min-w-0 xl:col-span-1">
          <SearchableSelect label="Môn học" hideLabel placeholder="Môn học: gõ mã/tên"
            value={course} onChange={setCourse}
            options={Array.from(courses, ([code, names]) => ({
              value: code, label: `${code} — ${Array.from(names).join(' / ')}`,
            }))} />
        </div>
        <select aria-label="Tình trạng" className={`${inputClass} min-w-[120px] shrink-0 md:min-w-0`} value={grade} onChange={(e) => setGrade(e.target.value)}>
          <option value="">Mọi tình trạng</option>
          {Object.entries(GRADE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <select aria-label="Loại tin" className={`${inputClass} min-w-[120px] shrink-0 md:min-w-0`} value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">Bán, đổi và tặng</option>
          <option value="SELL">Chỉ tin bán</option>
          <option value="EXCHANGE">Chỉ tin đổi</option>
          <option value="GIFT">Chỉ tin tặng</option>
        </select>
        <select aria-label="Sắp xếp" className={`${inputClass} min-w-[120px] shrink-0 md:min-w-0`} value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="newest">Mới nhất</option>
          <option value="price_asc">Giá thấp → cao</option>
          <option value="price_desc">Giá cao → thấp</option>
        </select>
      </div>
      {catalogError && <p role="alert" className="mt-4 text-sm text-red-700">Không tải được danh sách trường và môn học. Vui lòng tải lại trang.</p>}
      {error && items.length === 0 ? (
        <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>
      ) : loading ? (
        <p className="mt-8 text-muted">Đang tìm…</p>
      ) : items.length === 0 ? (
        <div role="status" className="card mt-8 break-words p-8 text-center">
          <p className="text-balance font-semibold text-ink">
            {university ? `Không có tin phù hợp tại ${universities.get(university) ?? university}` : 'Chưa có sách nào khớp với tìm kiếm'}
          </p>
          <p className="mt-2 text-sm text-muted">Thử bỏ bớt bộ lọc, đăng tin tìm sách để nhận thông báo khi có sách khớp, hoặc đăng tin bán cuốn sách bạn đang có.</p>
          <span className="mt-4 flex flex-wrap justify-center gap-2">
            <Link href="/account" className="inline-block rounded-full bg-amber px-5 py-2 font-bold text-petrol-deep">Đăng tin tìm sách</Link>
            <Link href="/sell" className="inline-block rounded-full border border-teal px-5 py-2 font-bold text-teal">Đăng tin bán</Link>
          </span>
        </div>
      ) : (
        <>
        <p className="mt-6 text-sm text-muted" role="status">
          Đang hiện {items.length} / {total} tin
        </p>
        <div className="mt-3 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <article key={item.listingId} className="card flex h-full min-w-0 flex-col break-words p-5">
              <ListingCover url={item.coverImageUrl} illustration={item.coverIsIllustration} title={item.title} />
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
              <h3 title={item.title} className="mt-2 line-clamp-2 text-[17px] font-semibold leading-snug text-ink"><Link href={`/listing/${item.listingId}`} className="hover:underline">{item.title}</Link></h3>
              <p className="mt-1 line-clamp-1 min-h-5 text-sm text-muted">{item.author ?? ''}{item.editionYear ? ` · ${item.editionYear}` : ''}</p>
              <div className="mt-auto pt-3">
              <p className="text-xl font-extrabold text-petrol">
                {item.type === 'GIFT' ? 'Tặng miễn phí' : item.type === 'EXCHANGE' ? 'Đổi sách' : formatVnd(item.priceVnd)}
              </p>
              <p className="mt-1 line-clamp-2 text-sm text-muted">
                {TYPE_LABELS[item.type] ?? item.type} · {originalityLabels[item.originality] ?? item.originality} · Tình trạng: {GRADE_LABELS[item.conditionGrade] ?? item.conditionGrade} · <Link href={`/seller/${item.sellerId}`} className="font-medium text-teal hover:underline">{item.sellerName}</Link>{item.sellerTrusted && <> <TrustedBadge /></>}
                {item.sellerEmailVerified ? ' · Email trường đã xác minh' : ''}
              </p>
              <p className="mt-1 text-sm text-muted">
                {item.sellerRatingCount > 0 && item.sellerRatingAverage !== null
                  ? <>Chủ tin: <span className="font-semibold text-amber-deep">★ {item.sellerRatingAverage.toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</span> ({item.sellerRatingCount} đánh giá)</>
                  : 'Chủ tin chưa có đánh giá'}
              </p>
              <p className="mt-1 line-clamp-1 min-h-4 text-xs text-muted">{MATCH_REASON_LABELS[item.matchReason] ?? ''}</p>
              <OrderActions listingId={item.listingId} type={item.type} />
              </div>
            </article>
          ))}
        </div>
        {error && <p role="alert" className="mt-4 text-center text-sm font-medium text-red-700">{error}</p>}
        {items.length < total && (
          <div className="mt-8 text-center">
            <button onClick={() => void loadMore()} disabled={loadingMore}
              className="rounded-full border border-teal px-6 py-2 font-semibold text-teal disabled:opacity-50">
              {loadingMore ? 'Đang tải…' : `Xem thêm (${total - items.length} tin nữa)`}
            </button>
          </div>
        )}
        </>
      )}
      </>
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
