import type { Metadata } from 'next';
import Link from 'next/link';
import { API_BASE } from '@/lib/api';

interface CourseDetail {
  code: string; name: string; credits: number; typicalSemester: number | null;
  courseType: string | null; facultyCode: string; facultyName: string;
  universityCode: string; universityName: string;
  bookCount: number; listingCount: number;
}

interface CourseListing {
  id: number; title: string; type: string; priceVnd: number;
  conditionGrade: string; sellerName: string;
}

interface Book {
  id: number; title: string; author: string; publisher: string;
  editionYear: number | null; isbn: string; verificationStatus: string;
}

const VERIFY_LABELS: Record<string, string> = {
  giao_trinh_khoa_bien_soan: 'Giáo trình khoa biên soạn',
  de_cuong_xac_nhan: 'Đề cương xác nhận',
  thu_vien_xac_nhan: 'Thư viện xác nhận',
  da_kiem_chung_theo_de_cuong: 'Đã kiểm chứng theo đề cương',
  de_xuat_can_kiem_chung: 'Cần kiểm chứng thêm',
  de_xuat_can_admin_kiem_chung: 'Cần kiểm chứng thêm',
  da_xac_nhan_tu_tai_lieu_cua_nhom: 'Đã xác nhận từ tài liệu của nhóm',
};

async function fetchCourse(university: string, code: string): Promise<CourseDetail | null> {
  try {
    const res = await fetch(`${API_BASE}/universities/${university}/courses/${code}`, { cache: 'no-store' });
    if (!res.ok) return null;
    const json = await res.json();
    return json.data ?? null;
  } catch {
    return null;
  }
}

async function fetchBooks(university: string, code: string): Promise<Book[]> {
  try {
    const res = await fetch(`${API_BASE}/universities/${university}/courses/${code}/books`, { cache: 'no-store' });
    if (!res.ok) return [];
    const json = await res.json();
    return json.data ?? [];
  } catch {
    return [];
  }
}

// FR-SEO-01/04: the meta dung phia may chu, tieu de chua cum tu khoa giao dich cua mon.
export async function generateMetadata({ params }: { params: Promise<{ university: string; code: string }> }): Promise<Metadata> {
  const { university, code } = await params;
  const course = await fetchCourse(university, code);
  if (!course) {
    return { title: `Học phần ${code} tại ${university.toUpperCase()} | StudyBooks` };
  }
  const title = `${course.code} ${course.name} — ${course.universityName} | StudyBooks`;
  const description = `Tìm giáo trình, sách cũ môn ${course.name} (${course.code}) tại ${course.universityName}: ${course.listingCount} tin đang bán, tình trạng sách minh bạch, giao nhận trực tiếp trong trường.`;
  return {
    title,
    description,
    openGraph: { title, description, type: 'website' },
  };
}

async function fetchListings(university: string, code: string): Promise<CourseListing[]> {
  try {
    const res = await fetch(`${API_BASE}/universities/${university}/courses/${code}/listings`, { cache: 'no-store' });
    if (!res.ok) return [];
    const json = await res.json();
    return json.data ?? [];
  } catch {
    return [];
  }
}

export default async function CoursePage({ params }: { params: Promise<{ university: string; code: string }> }) {
  const { university, code } = await params;
  const [course, books, listings] = await Promise.all([
    fetchCourse(university, code), fetchBooks(university, code), fetchListings(university, code),
  ]);

  if (!course) {
    return (
      <div className="card mx-auto max-w-xl p-6 text-center">
        <h1 className="section-title">Không tìm thấy học phần</h1>
        <p className="mt-3 text-sm text-muted">
          Không có học phần {code} tại trường {university.toUpperCase()}. Mã môn có thể trùng giữa
          các trường, hãy kiểm tra lại mã trường trong đường dẫn.
        </p>
        <Link href="/search" className="mt-5 inline-block rounded-full bg-amber px-6 py-3 font-bold text-petrol-deep">
          Tìm sách theo môn
        </Link>
      </div>
    );
  }

  return (
    <div>
      <p className="eyebrow">
        {course.universityName} ·{' '}
        <Link href={`/faculty/${course.facultyCode}`} className="hover:underline">{course.facultyName}</Link>
        {' · '}{course.code}
      </p>
      <h1 className="section-title">{course.name}</h1>
      <div className="title-rule" />
      <p className="mt-3 text-sm text-muted">
        {course.credits > 0 ? `${course.credits} tín chỉ` : 'Chưa rõ tín chỉ'}
        {course.typicalSemester ? ` · thường học ở học kỳ ${course.typicalSemester}` : ''}
        {course.courseType ? ` · ${course.courseType === 'bat_buoc' ? 'Bắt buộc' : course.courseType === 'tu_chon' ? 'Tự chọn' : course.courseType}` : ''}
        {' · '}{course.bookCount} sách chuẩn · {course.listingCount} tin đang bán
      </p>

      <h2 className="mt-8 text-lg font-semibold text-petrol">Sách và giáo trình của môn</h2>
      {books.length === 0 ? (
        <div className="card mt-4 p-5">
          <p className="text-sm text-muted">
            Môn này chưa có sách chuẩn trong danh mục. Bạn có sách của môn này? Đăng tin để sinh viên
            khác tìm thấy, hoặc đăng ký báo khi có sách.
          </p>
          <div className="mt-3 flex gap-2">
            <Link href="/sell" className="rounded-xl bg-amber px-4 py-2 text-sm font-semibold text-petrol-deep">Đăng tin bán sách</Link>
            <Link href={`/search?course=${course.code}`} className="rounded-xl border border-teal px-4 py-2 text-sm font-semibold text-teal">Báo khi có sách</Link>
          </div>
        </div>
      ) : (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {books.map((b) => (
            <article key={b.id} className="card flex h-full min-w-0 flex-col break-words p-5">
              <h3 title={b.title} className="line-clamp-2 text-[16px] font-semibold leading-snug text-petrol">{b.title}</h3>
              {b.author && <p className="mt-1 line-clamp-1 text-sm text-ink">{b.author}</p>}
              <p className="mt-1 text-sm text-muted">
                {[b.publisher, b.editionYear].filter(Boolean).join(' · ')}
                {b.isbn ? ` · ISBN ${b.isbn}` : ''}
              </p>
              <div className="mt-auto flex flex-wrap items-center gap-2 pt-3">
                <span className="chip">{VERIFY_LABELS[b.verificationStatus] ?? b.verificationStatus}</span>
                <Link href={`/search?course=${course.code}`} className="text-sm font-semibold text-teal hover:underline">
                  Xem tin bán cuốn này
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}

      <h2 className="mt-8 text-lg font-semibold text-petrol">Tin đang trao đổi, mua bán tại {course.universityCode}</h2>
      {listings.length === 0 ? (
        <p className="mt-3 text-sm text-muted">Chưa có tin nào của học phần này tại {course.universityName}.</p>
      ) : (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {listings.map((l) => (
            <article key={l.id} className="card flex h-full min-w-0 flex-col break-words p-5">
              <h3 title={l.title} className="line-clamp-2 text-[16px] font-semibold leading-snug text-petrol"><Link href={`/listing/${l.id}`} className="hover:underline">{l.title}</Link></h3>
              <p className="mt-auto pt-1 text-sm text-muted">
                {l.type === 'GIFT' ? 'Tặng miễn phí' : l.type === 'EXCHANGE' ? 'Đổi sách' : `${l.priceVnd.toLocaleString('vi-VN')}đ`}
                {' · '}{l.sellerName}
                {course.typicalSemester ? ` · thường học ở học kỳ ${course.typicalSemester}` : ''}
              </p>
            </article>
          ))}
        </div>
      )}

      <div className="card mt-8 p-5">
        <p className="text-sm text-ink">
          Bạn đang giữ sách của môn này và muốn trao đổi hoặc bán lại cho khóa sau?
        </p>
        <Link href="/sell" className="mt-3 inline-block rounded-xl bg-amber px-4 py-2 text-sm font-semibold text-petrol-deep">
          Đăng tin trao đổi / bán sách
        </Link>
      </div>
    </div>
  );
}
