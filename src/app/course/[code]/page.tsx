import Link from 'next/link';

export default async function LegacyCoursePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return (
    <div className="card mx-auto max-w-xl p-6 text-center">
      <h1 className="section-title">Đường dẫn học phần đã đổi</h1>
      <p className="mt-3 text-sm text-muted">
        Mã môn {code} có thể trùng giữa các trường nên trang học phần nay kèm mã trường,
        ví dụ /hcmue/course/{code}. Hãy mở đúng trang của trường bạn.
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-3">
        <Link href={`/hcmue/course/${code}`} className="rounded-full bg-amber px-6 py-3 font-bold text-petrol-deep">
          Mở {code} tại HCMUE
        </Link>
        <Link href={`/search?course=${code}`} className="rounded-full border border-teal px-6 py-3 font-semibold text-teal">
          Tìm sách theo mã môn
        </Link>
      </div>
    </div>
  );
}
