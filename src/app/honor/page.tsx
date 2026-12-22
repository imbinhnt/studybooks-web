import type { Metadata } from 'next';
import Link from 'next/link';
import { API_BASE } from '@/lib/api';
import TrustedBadge from '@/components/TrustedBadge';

export const metadata: Metadata = {
  title: 'Vinh danh cộng đồng | StudyBooks',
  description: 'Thành viên uy tín và người tặng sách nhiều nhất trên StudyBooks, theo học kỳ và khoa.',
};

interface HonorEntry {
  userId: number; displayName: string; facultyName: string | null;
  cappedCompleted: number; completed: number; ratingAverage: number | null;
  ratingCount: number; completionRate: number | null; cappedGifts: number;
}

interface HonorBoard {
  semester: string; semesterLabel: string;
  criteria: {
    minCappedCompleted: number; partnerCap: number; minRatingAverage: number;
    minRatings: number; minCompletionRate: number; noOpenDispute: boolean;
  };
  faculties: string[];
  trusted: HonorEntry[];
  givers: HonorEntry[];
}

async function fetchBoard(semester?: string, faculty?: string): Promise<HonorBoard | null> {
  const params = new URLSearchParams();
  if (semester) params.set('semester', semester);
  if (faculty) params.set('faculty', faculty);
  try {
    const res = await fetch(`${API_BASE}/honor?${params.toString()}`, { cache: 'no-store' });
    if (!res.ok) return null;
    return (await res.json()).data ?? null;
  } catch {
    return null;
  }
}

function semesterOptions(current: string): { value: string; label: string }[] {
  const [yearText, termText] = current.split('-');
  const year = Number(yearText);
  const term = Number(termText);
  const options: { value: string; label: string }[] = [];
  let y = year;
  let t = term;
  for (let i = 0; i < 6; i++) {
    options.push({ value: `${y}-${t}`, label: `Học kỳ ${t} ${y}-${y + 1}` });
    t -= 1;
    if (t === 0) { t = 3; y -= 1; }
  }
  return options;
}

export default async function HonorPage({
  searchParams,
}: {
  searchParams: Promise<{ semester?: string; faculty?: string }>;
}) {
  const { semester, faculty } = await searchParams;
  const board = await fetchBoard(semester, faculty);
  if (!board) {
    return (
      <section className="card mx-auto max-w-2xl p-8 text-center">
        <h1 className="text-xl font-bold text-petrol">Chưa tải được bảng vinh danh</h1>
        <p className="mt-2 text-sm text-muted">Vui lòng thử lại sau.</p>
      </section>
    );
  }
  const c = board.criteria;
  return (
    <section>
      <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted">Vinh danh cộng đồng</p>
      <h1 className="mt-1 text-2xl font-extrabold text-petrol">{board.semesterLabel}</h1>
      <p className="mt-2 max-w-3xl text-sm text-muted">
        Bảng vinh danh ghi nhận đóng góp thật của sinh viên, không phải cuộc đua bán hàng.
        Huy hiệu uy tín không đổi thứ tự tìm kiếm và không ai mua được vị trí hiển thị.
      </p>

      <form method="get" className="mt-5 flex flex-wrap items-end gap-3">
        <label className="text-sm text-ink">
          Học kỳ
          <select name="semester" defaultValue={board.semester}
            className="mt-1 block rounded-xl border border-cardline bg-white px-3 py-2">
            {semesterOptions(board.semester).map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </label>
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
          Bảng người tặng sách xếp theo số sách tặng đã hoàn tất trong học kỳ, cũng giới hạn
          tối đa {c.partnerCap} lần với cùng một người nhận. Khoa của thành viên suy ra từ
          học phần của các tin họ đăng.
        </p>
        <p className="mt-2 text-muted">
          Tiêu chí xếp hạng: bảng thành viên uy tín chỉ tính giao dịch hoàn tất trong học kỳ
          đang chọn, điều kiện vào bảng áp dụng trên số trong kỳ, xếp theo số giao dịch đã
          giới hạn giảm dần rồi điểm đánh giá; bảng tặng sách xếp theo số sách tặng đã giới
          hạn giảm dần. Chưa đủ điều kiện trong kỳ thì bảng để trống. Chạm vào huy hiệu
          “Uy tín” để xem giải thích.
        </p>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <div>
          <h2 className="text-lg font-semibold text-petrol">Thành viên uy tín</h2>
          {board.trusted.length === 0 ? (
            <p className="mt-3 text-sm text-muted">
              Chưa có thành viên nào đạt đủ điều kiện trong học kỳ và phạm vi đang xem. Điều kiện tính trên giao dịch hoàn tất trong kỳ, không tính trọn đời.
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
                    {e.facultyName ?? 'Chưa rõ khoa'} · {e.cappedCompleted} giao dịch hoàn tất trong học kỳ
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
              Chưa có giao dịch tặng sách hoàn tất đủ điều kiện trong học kỳ và phạm vi đang xem.
            </p>
          ) : (
            <ol className="mt-4 space-y-3">
              {board.givers.map((e, i) => (
                <li key={e.userId} className="card min-w-0 break-words p-4 text-sm text-ink">
                  <p className="font-bold">
                    {i + 1}. <Link href={`/seller/${e.userId}`} className="hover:underline">{e.displayName}</Link>
                  </p>
                  <p className="mt-1 text-muted">
                    {e.facultyName ?? 'Chưa rõ khoa'} · Đã tặng {e.cappedGifts} sách trong học kỳ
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
