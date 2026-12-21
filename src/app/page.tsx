import Link from 'next/link';
import HomeSearch from '@/components/HomeSearch';
import { fetchFacultySummaries, fetchStats } from '@/lib/api';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [faculties, stats] = await Promise.all([fetchFacultySummaries(), fetchStats()]);
  const sorted = [...faculties].sort((a, b) => b.listingCount - a.listingCount || a.name.localeCompare(b.name, 'vi'));
  return (
    <div>
      <section className="rounded-3xl bg-navy px-6 py-10 text-white sm:px-10">
        <p className="eyebrow">Trao đổi và mua bán giáo trình cũ theo môn học</p>
        <h1 className="mt-2 text-3xl font-bold leading-tight sm:text-4xl">
          Đúng giáo trình, đúng môn, <span className="text-amber">đúng ấn bản</span>
        </h1>
        <p className="mt-3 max-w-2xl text-[15px] text-[#D6E6EE]">
          Sinh viên HCMUE trao đổi và mua bán sách cũ theo chương trình đào tạo thật của trường.
          Gửi yêu cầu, chốt đơn, gặp nhau trao sách và trả tiền trực tiếp — nền tảng không giữ tiền,
          phí nền tảng 0đ.
        </p>
        <HomeSearch />
        <div className="mt-7 flex flex-wrap gap-3">
          {[
            [`${stats.courses}`, 'môn trong danh mục'],
            [`${stats.books}`, 'ấn bản sách chuẩn'],
            [`${stats.faculties}`, 'khoa của HCMUE'],
          ].map(([n, label]) => (
            <div key={label} className="rounded-2xl bg-white/10 px-5 py-3 text-center">
              <p className="text-2xl font-bold text-amber">{n}</p>
              <p className="text-xs text-[#D6E6EE]">{label}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-10">
        <p className="eyebrow">Trường Đại học Sư phạm TP.HCM</p>
        <h2 className="section-title">Chọn khoa của bạn</h2>
        <div className="title-rule" />
        <p className="mt-3 text-sm text-muted">
          Danh mục môn học lấy từ chương trình đào tạo chính thức của từng khoa. Chọn khoa để xem
          môn học và sách đang được trao đổi, mua bán.
        </p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {sorted.map((f) => (
            <Link key={f.code} href={`/faculty/${f.code}`} className="card group flex h-full flex-col p-5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">{f.code}</p>
              <h3 title={f.name} className="mt-1 line-clamp-2 text-[17px] font-semibold text-petrol group-hover:text-teal">{f.name}</h3>
              <p className="mt-auto pt-2 text-sm text-muted">
                {f.courseCount} môn học
                {f.listingCount > 0 ? ` · ${f.listingCount} tin đang bán` : ' · chưa có tin bán'}
              </p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
