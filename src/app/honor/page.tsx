import type { Metadata } from 'next';
import Link from 'next/link';
import { API_BASE } from '@/lib/api';
import TrustedBadge from '@/components/TrustedBadge';
import FacultySelect from './FacultySelect';

export const metadata: Metadata = {
  title: 'Cộng đồng | StudyBooks',
  description: 'Sinh viên thật đang trao đổi sách tử tế trên StudyBooks.',
};

interface HonorEntry {
  userId: number; displayName: string; facultyName: string | null;
  cappedCompleted: number; completed: number; ratingAverage: number | null;
  ratingCount: number; completionRate: number | null; cappedGifts: number;
}

interface HonorBoard {
  criteria: {
    minCappedCompleted: number; partnerCap: number; minRatingAverage: number;
    minRatings: number; minCompletionRate: number; noOpenDispute: boolean;
  };
  faculties: string[];
  trusted: HonorEntry[];
  givers: HonorEntry[];
}

interface DemandEntry {
  universityCode: string; courseCode: string; courseName: string; seekers: number;
  topBookTitle?: string | null; topBookSeekers?: number;
}

interface Stats { availableListings: number; completedTransactions: number; seekers: number }

async function fetchJson<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${API_BASE}${path}`, { cache: 'no-store' });
    if (!res.ok) return null;
    return (await res.json()).data ?? null;
  } catch {
    return null;
  }
}

function initials(name: string) {
  return name.trim().split(/\s+/).slice(-2).map((p) => p.charAt(0).toUpperCase()).join('');
}

function MemberCard({ e, kind }: { e: HonorEntry; kind: 'trusted' | 'giver' }) {
  return (
    <li className="rounded-2xl border border-cardline bg-white p-4">
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-petrol text-sm font-extrabold text-white">
          {initials(e.displayName)}
        </span>
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 font-bold text-ink">
            {e.displayName}
            {kind === 'trusted' && <TrustedBadge />}
          </p>
          {e.facultyName && <p className="text-sm text-muted">{e.facultyName}</p>}
          <p className="mt-1 text-sm text-muted">
            {kind === 'trusted'
              ? `${e.cappedCompleted} giao dịch hoàn tất`
                + (e.ratingAverage != null
                  ? ` · ★${e.ratingAverage.toFixed(1).replace('.', ',')} (${e.ratingCount} đánh giá)` : '')
                + (e.completionRate != null
                  ? ` · Hoàn tất ${Math.round(e.completionRate * 100)}%` : '')
              : `${e.cappedGifts} sách tặng đã hoàn tất`}
          </p>
          <Link href={`/seller/${e.userId}`}
            className="mt-2 inline-block text-sm font-semibold text-teal hover:text-petrol">
            Xem hồ sơ
          </Link>
        </div>
      </div>
    </li>
  );
}

export default async function HonorPage({
  searchParams,
}: {
  searchParams: Promise<{ faculty?: string; block?: string }>;
}) {
  const { faculty, block = 'trusted' } = await searchParams;
  const facultyParam = faculty ? `?faculty=${encodeURIComponent(faculty)}` : '';
  const [board, demand, stats] = await Promise.all([
    fetchJson<HonorBoard>(`/honor${facultyParam}`),
    fetchJson<DemandEntry[]>(`/demand${facultyParam}`),
    fetchJson<Stats>('/community/stats'),
  ]);
  const trusted = board?.trusted ?? [];
  const givers = board?.givers ?? [];
  const demandList = demand ?? [];
  const blocks = [
    { key: 'trusted', label: `Uy tín ${trusted.length}` },
    { key: 'givers', label: `Tặng sách ${givers.length}` },
    { key: 'demand', label: `Đang cần sách ${demandList.length}` },
  ];
  const clearFaculty = '/honor';

  const trustedBlock = (
    <section aria-label="Thành viên uy tín">
      <h2 className="text-lg font-bold text-ink">Thành viên uy tín</h2>
      {trusted.length === 0 ? (
        <div className="mt-3 rounded-2xl border border-cardline bg-white p-4 text-sm text-muted">
          <p>Chưa có thành viên uy tín{faculty ? ' ở khoa này' : ''}. Huy hiệu cần tối thiểu
            {' '}{board?.criteria.minCappedCompleted ?? 5} giao dịch hoàn tất hai phía.</p>
          <p className="mt-3 flex flex-wrap gap-3">
            {faculty && <Link className="font-semibold text-teal" href={clearFaculty}>Bỏ lọc khoa</Link>}
            <Link className="font-semibold text-teal" href="/sell">Đăng tin đầu tiên</Link>
          </p>
        </div>
      ) : (
        <ul className="mt-3 space-y-3">
          {trusted.slice(0, 5).map((e) => <MemberCard key={e.userId} e={e} kind="trusted" />)}
        </ul>
      )}
    </section>
  );

  const giversBlock = (
    <section aria-label="Người tặng sách">
      <h2 className="text-lg font-bold text-ink">Người tặng sách</h2>
      {givers.length === 0 ? (
        <div className="mt-3 rounded-2xl border border-cardline bg-white p-4 text-sm text-muted">
          <p>Chưa có giao dịch tặng sách hoàn tất trong phạm vi đang xem. Sách cũ không dùng
            nữa có thể là cuốn đầu tiên của cộng đồng.</p>
          <p className="mt-3 flex flex-wrap gap-3">
            <Link className="font-semibold text-teal" href="/sell?type=GIFT">Tặng sách</Link>
            {faculty && <Link className="font-semibold text-teal" href={clearFaculty}>Bỏ lọc khoa</Link>}
          </p>
        </div>
      ) : (
        <ul className="mt-3 space-y-3">
          {givers.slice(0, 5).map((e) => <MemberCard key={e.userId} e={e} kind="giver" />)}
        </ul>
      )}
    </section>
  );

  const demandBlock = (
    <section aria-label="Sinh viên đang cần sách">
      <h2 className="text-lg font-bold text-ink">Sinh viên đang cần sách</h2>
      {demandList.length === 0 ? (
        <div className="mt-3 rounded-2xl border border-cardline bg-white p-4 text-sm text-muted">
          <p>Chưa có môn nào đủ số sinh viên đang tìm để hiện ẩn danh.</p>
          <p className="mt-3 flex flex-wrap gap-3">
            <Link className="font-semibold text-teal" href="/sell?type=WANT">Đăng tin Tìm sách</Link>
            <Link className="font-semibold text-teal" href="/search">Xem sách đang có</Link>
          </p>
        </div>
      ) : (
        <ul className="mt-3 space-y-3">
          {demandList.slice(0, 5).map((d) => (
            <li key={d.courseCode} className="rounded-2xl border border-cardline bg-white p-4">
              <p className="font-bold text-ink">{d.courseCode} · {d.courseName} ({d.universityCode})</p>
              <p className="mt-1 text-sm text-muted">
                {d.seekers} sinh viên đang cần
                {d.topBookTitle && (d.topBookSeekers ?? 0) >= 2
                  ? ` · Cần nhiều nhất: ${d.topBookTitle}` : ''}
              </p>
              <p className="mt-2 flex flex-wrap gap-3 text-sm font-semibold">
                <Link className="text-teal hover:text-petrol"
                  href={`/sell?course=${encodeURIComponent(d.courseCode)}`}>
                  Tôi có sách này
                </Link>
                <Link className="text-teal hover:text-petrol"
                  href={`/search?mode=wants&course=${encodeURIComponent(d.courseCode)}`}>
                  Xem nhu cầu
                </Link>
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  return (
    <section>
      <p className="eyebrow">Cộng đồng</p>
      <h1 className="section-title">Sinh viên thật, sách thật, trao đổi tử tế.</h1>
      <p className="mt-2 text-sm text-muted">
        Huy hiệu uy tín không mua được vị trí; thứ tự tìm kiếm không đổi theo huy hiệu.
      </p>

      {stats && (
        <div className="mt-5">
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <Link href="/search"
              className="rounded-2xl border border-cardline bg-white p-3 text-center hover:border-petrol">
              <span className="block text-xl font-extrabold text-petrol">{stats.availableListings}</span>
              <span className="text-xs text-muted sm:text-sm">sách đang có</span>
            </Link>
            <Link href={`/honor?block=trusted${faculty ? `&faculty=${encodeURIComponent(faculty)}` : ''}`}
              className="rounded-2xl border border-cardline bg-white p-3 text-center hover:border-petrol">
              <span className="block text-xl font-extrabold text-petrol">{stats.completedTransactions}</span>
              <span className="text-xs text-muted sm:text-sm">giao dịch hoàn tất</span>
            </Link>
            <Link href="/search?mode=wants"
              className="rounded-2xl border border-cardline bg-white p-3 text-center hover:border-petrol">
              <span className="block text-xl font-extrabold text-petrol">{stats.seekers}</span>
              <span className="text-xs text-muted sm:text-sm">sinh viên đang tìm</span>
            </Link>
          </div>
          <p className="mt-1 text-right text-xs text-muted">Dữ liệu minh họa</p>
        </div>
      )}

      <div className="mt-4 grid grid-cols-2 gap-3">
        <Link href="/sell?type=WANT"
          className="rounded-xl bg-petrol px-4 py-3 text-center font-bold text-white hover:opacity-90">
          Tôi đang cần sách
        </Link>
        <Link href="/sell"
          className="rounded-xl border border-petrol px-4 py-3 text-center font-bold text-petrol hover:bg-pagebg">
          Tôi có sách
        </Link>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <label className="text-sm font-semibold text-ink" htmlFor="faculty">Khoa</label>
        <FacultySelect faculties={board?.faculties ?? []} value={faculty ?? ''} />
      </div>
      <p className="mt-1 text-sm text-muted">
        {faculty
          ? <>Đang lọc: {faculty} · {trusted.length} thành viên uy tín · {givers.length} người
              tặng sách · {demandList.length} môn đang cần ·{' '}
              <Link className="font-semibold text-teal" href={clearFaculty}>Bỏ lọc</Link></>
          : 'Đang xem: tất cả các khoa'}
      </p>

      <nav aria-label="Khối cộng đồng" className="mt-4 flex gap-2 lg:hidden">
        {blocks.map((b) => (
          <Link key={b.key}
            href={`/honor?block=${b.key}${faculty ? `&faculty=${encodeURIComponent(faculty)}` : ''}`}
            aria-current={block === b.key ? 'page' : undefined}
            className={`rounded-full px-3 py-2 text-sm font-semibold ${
              block === b.key ? 'bg-petrol text-white' : 'border border-cardline bg-white text-nav'}`}>
            {b.label}
          </Link>
        ))}
      </nav>

      <div className="mt-4 lg:hidden">
        {block === 'givers' ? giversBlock : block === 'demand' ? demandBlock : trustedBlock}
      </div>
      <div className="mt-6 hidden gap-6 lg:grid lg:grid-cols-3">
        {trustedBlock}
        {giversBlock}
        {demandBlock}
      </div>

      {board && (
        <details className="mt-8 rounded-2xl border border-cardline bg-white p-4">
          <summary className="cursor-pointer font-bold text-ink">
            Điều kiện huy hiệu uy tín
          </summary>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted">
            <li>Tối thiểu {board.criteria.minCappedCompleted} giao dịch hoàn tất, mỗi đối tác
              tính tối đa {board.criteria.partnerCap} giao dịch để tránh cày uy tín qua lại.</li>
            <li>Điểm đánh giá trung bình từ {String(board.criteria.minRatingAverage).replace('.', ',')}
              {' '}với ít nhất {board.criteria.minRatings} đánh giá.</li>
            <li>Tỉ lệ hoàn tất từ {Math.round(board.criteria.minCompletionRate * 100)}%.</li>
            <li>Không có đơn tranh chấp đang mở.</li>
            <li>Huy hiệu không đổi thứ tự tìm kiếm và không mua được vị trí hiển thị.</li>
          </ul>
        </details>
      )}
    </section>
  );
}
