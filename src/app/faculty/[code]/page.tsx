'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { fetchFacultyCourses, fetchFacultySummaries, type Course, type FacultySummary } from '@/lib/api';

function normalize(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
}

export default function FacultyPage() {
  const params = useParams<{ code: string }>();
  const code = params.code;
  const [faculty, setFaculty] = useState<FacultySummary | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [q, setQ] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([fetchFacultySummaries(), fetchFacultyCourses(code)])
      .then(([faculties, cs]) => {
        setFaculty(faculties.find((f) => f.code === code) ?? null);
        setCourses(cs);
      })
      .catch(() => setError('Không tải được dữ liệu khoa.'));
  }, [code]);

  const filtered = useMemo(() => {
    const needle = normalize(q.trim());
    if (!needle) return courses;
    return courses.filter((c) => normalize(`${c.code} ${c.name}`).includes(needle));
  }, [courses, q]);

  return (
    <div>
      <p className="eyebrow">{faculty ? faculty.universityName : 'Đang tải…'}</p>
      <h1 className="section-title">{faculty ? faculty.name : 'Đang tải…'}</h1>
      <div className="title-rule" />
      <p className="mt-3 text-sm text-muted">
        {courses.length} học phần trong chương trình đào tạo. Bấm vào môn để xem sách và giáo trình chuẩn của môn, cùng các tin đang trao đổi, mua bán.
      </p>
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Lọc môn theo tên hoặc mã (gõ không dấu cũng được)…"
        className="mt-4 w-full max-w-xl rounded-xl border border-cardline bg-white px-4 py-3 text-[15px] focus:outline-none focus:ring-2 focus:ring-amber"
      />
      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((c) => (
          <Link key={c.code} href={`/${(faculty?.universityCode ?? 'hcmue').toLowerCase()}/course/${c.code}`} className="card group flex h-full flex-col p-5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">{c.code}</p>
            <h3 title={c.name} className="mt-1 line-clamp-2 text-[17px] font-semibold leading-snug text-petrol group-hover:text-teal">{c.name}</h3>
            <p className="mt-auto pt-2 text-sm text-muted">
              {c.typicalSemester ? `Thường học ở học kỳ ${c.typicalSemester} · ` : ''}
              {c.listingCount > 0
                ? `${c.listingCount} tin đang bán`
                : c.bookCount > 0
                  ? `${c.bookCount} sách chuẩn · chưa có tin bán`
                  : 'Chưa có sách — bấm để đăng ký báo khi có'}
            </p>
          </Link>
        ))}
      </div>
      {filtered.length === 0 && !error && (
        <p className="mt-6 text-sm text-muted">Không có môn nào khớp “{q}”.</p>
      )}
    </div>
  );
}
