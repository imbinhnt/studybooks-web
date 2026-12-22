import type { Metadata } from 'next';
import Link from 'next/link';
import { API_BASE } from '@/lib/api';
import TrustedBadge from '@/components/TrustedBadge';

export const metadata: Metadata = {
  title: 'Cộng đồng | StudyBooks',
  description: 'Thành viên uy tín và người tặng sách nhiều nhất trên StudyBooks, theo khoa.',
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

async function fetchDemand(): Promise<DemandEntry[]> {
  try {
    const res = await fetch(`${API_BASE}/demand`, { cache: 'no-store' });
    if (!res.ok) return [];
    return (await res.json()).data ?? [];
  } catch {
    return [];
  }
}

async function fetchBoard(faculty?: string): Promise<HonorBoard | null> {
  const params = new URLSearchParams();
  if (faculty) params.set('faculty', faculty);
  try {
    const res = await fetch(`${API_BASE}/honor?${params.toString()}`, { cache: 'no-store' });
    if (!res.ok) return null;
    return (await res.json()).data ?? null;
  } catch {
    return null;
  }
}

export default async function HonorPage({
  searchParams,
}: {
  searchParams: Promise<{ faculty?: string }>;
}) {
  const { faculty } = await searchParams;
  const [board, demand] = await Promise.all([fetchBoard(faculty), fetchDemand()]);
  if (!board) {
    return (
      <section className="card mx-auto max-w-2xl p-8 text-center">
        <h1 className="text-xl font-bold text-petrol">Chưa tải được trang cộng đồng</h1>
        <p className="mt-2 text-sm text-muted">Vui lòng thử lại sau.</p>
      </section>
    );
  }
  const c = board.criteria;
  return (
    <section>
      <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted">Cộng đồng</p>
      <h1 className="mt-1 text-2xl font-extrabold text-petrol">Thành viên uy tín của cộng đồng</h1>
      <p className="mt-2 max-w-3xl text-sm text-muted">
        Trang này ghi nhận đóng góp thật của sinh viên, không phải cuộc đua bán hàng.
        Huy hiệu uy tín không đổi thứ tự tìm kiếm và không ai mua được vị trí hiển thị.
      </p>

      <form method="get" className="mt-5 flex flex-wrap items-end gap-3">
        <label className="text-sm text-ink">
          Khoa
          <select name="faculty" defaultValue={faculty ?? ''}
            className="mt-1 block max-w-full rounded-xl border border-cardline bg-white px-3 py-2">
            <option value="">Tất cả các khoa</option>
            {board.faculties.map((f) => (
              <option key={f} value={f}>{f}</option>
            ))}
          </select>
        </label>
        <button type="submit"
          className="rounded-full bg-amber px-5 py-2 text-sm font-bold text-petrol-deep">
          Xem bảng
        </button>
      </form>

      <div className="card mt-6 p-5 text-sm text-ink">
        <h2 className="font-bold text-petrol">Điều kiện huy hiệu thành viên uy tín</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
          <li>Tối thiểu {c.minCappedCompleted} giao dịch hoàn tất hai phía, giao dịch lặp lại với cùng một đối tác chỉ tính tối đa {c.partnerCap} lần.</li>
          <li>Điểm đánh giá trung bình từ {c.minRatingAverage.toLocaleString('vi-VN')} sao, với tối thiểu {c.minRatings} đánh giá.</li>
          <li>Tỉ lệ hoàn tất từ {Math.round(c.minCompletionRate * 100)}% số đơn đã được duyệt.</li>
          <li>Không có đơn tranh chấp đang mở.</li>
        </ul>
        <p className="mt-2 text-muted">
          Bảng người tặng sách xếp theo tổng số sách tặng đã hoàn tất, cũng giới hạn
          tối đa {c.partnerCap} lần với cùng một người nhận. Khoa của thành viên suy ra từ
          học phần của các tin họ đăng.
        </p>
        <p className="mt-2 text-muted">
          Tiêu chí xếp hạng: bảng thành viên uy tín xếp theo số giao dịch hoàn tất đã
          giới hạn theo đối tác giảm dần rồi điểm đánh giá; bảng tặng sách xếp theo số
          sách tặng đã giới hạn giảm dần. Chạm vào huy hiệu “Uy tín” để xem giải thích.
        </p>
      </div>

      <div className="card mt-8 p-5 text-sm text-ink">
        <h2 className="font-bold text-petrol">Bảng nhu cầu theo môn</h2>
        <p className="mt-1 text-muted">
          Số sinh viên đang tìm sách theo môn, chỉ hiện môn có từ 3 nhu cầu trở lên
          và không hiện danh tính người tìm. Có sách của môn này, hãy đăng tin để
          người đang cần tìm thấy bạn.
        </p>
        {demand.length === 0 ? (
          <p className="mt-3 text-muted">
            Chưa môn nào đạt ngưỡng 3 nhu cầu đang mở. Đăng tin tìm sách trong trang
            tài khoản để nhu cầu của bạn được tính.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {demand.map((d) => (
              <li key={`${d.universityCode}-${d.courseCode}`}
                className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  <strong>{d.courseCode}</strong> · {d.courseName} ({d.universityCode})
                  {d.topBookTitle && (d.topBookSeekers ?? 0) >= 2 && (
                    <span className="block text-muted">
                      Sách được cần nhiều nhất: {d.topBookTitle} ({d.topBookSeekers} người)
                    </span>
                  )}
                </span>
                <span className="rounded-full bg-mint-bg px-2.5 py-0.5 text-xs font-bold text-petrol">
                  {d.seekers} sinh viên đang cần
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <div>
          <h2 className="text-lg font-semibold text-petrol">Thành viên uy tín</h2>
          {board.trusted.length === 0 ? (
            <p className="mt-3 text-sm text-muted">
              Chưa có thành viên nào đạt đủ điều kiện trong phạm vi đang xem.
            </p>
          ) : (
            <ol className="mt-4 space-y-3">
              {board.trusted.map((e, i) => (
                <li key={e.userId} className="card min-w-0 break-words p-4 text-sm text-ink">
                  <p className="font-bold">
                    {i + 1}. <Link href={`/seller/${e.userId}`} className="hover:underline">{e.displayName}</Link>
                    {' '}<TrustedBadge />
                  </p>
                  <p className="mt-1 text-muted">
                    {e.facultyName ?? 'Chưa rõ khoa'} · {e.cappedCompleted} giao dịch hoàn tất
                    (đã giới hạn theo đối tác)
                  </p>
                  <p className="mt-1 text-muted">
                    {e.ratingAverage != null
                      ? `★ ${e.ratingAverage.toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} (${e.ratingCount} đánh giá)`
                      : 'Chưa có đánh giá'}
                    {e.completionRate != null
                      ? ` · Hoàn tất ${Math.round(e.completionRate * 100)}% đơn đã duyệt`
                      : ''}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </div>
        <div>
          <h2 className="text-lg font-semibold text-petrol">Người tặng sách nhiều nhất</h2>
          {board.givers.length === 0 ? (
            <p className="mt-3 text-sm text-muted">
              Chưa có giao dịch tặng sách hoàn tất đủ điều kiện trong phạm vi đang xem.
            </p>
          ) : (
            <ol className="mt-4 space-y-3">
              {board.givers.map((e, i) => (
                <li key={e.userId} className="card min-w-0 break-words p-4 text-sm text-ink">
                  <p className="font-bold">
                    {i + 1}. <Link href={`/seller/${e.userId}`} className="hover:underline">{e.displayName}</Link>
                  </p>
                  <p className="mt-1 text-muted">
                    {e.facultyName ?? 'Chưa rõ khoa'} · Đã tặng {e.cappedGifts} sách
                    (đã giới hạn theo người nhận)
                  </p>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </section>
  );
}
