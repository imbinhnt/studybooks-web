'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '@/lib/auth';
import { fetchFaculties, type FacultyView as Faculty } from '@/lib/api';
import { CHECKLIST, GRADE_LABELS, TYPE_LABELS, createListing, fetchCourseBooks, type Book, type Listing } from '@/lib/listings';

const inputClass = 'w-full rounded-xl border border-cardline bg-white px-4 py-3 text-ink outline-none focus:border-petrol';

export default function SellPage() {
  const { user, accessToken, authenticatedFetch } = useAuth();
  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [courseCode, setCourseCode] = useState('');
  const [books, setBooks] = useState<Book[]>([]);
  const [bookId, setBookId] = useState<number | ''>('');
  const [freeTitle, setFreeTitle] = useState(false);
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [type, setType] = useState('SELL');
  const [price, setPrice] = useState('');
  const [grade, setGrade] = useState('GOOD');
  const [originality, setOriginality] = useState('ORIGINAL');
  const [acceptCash, setAcceptCash] = useState(true);
  const [acceptTransfer, setAcceptTransfer] = useState(false);
  const [campusArea, setCampusArea] = useState('');
  const [note, setNote] = useState('');
  const [items, setItems] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [verificationRequired, setVerificationRequired] = useState(false);
  const [created, setCreated] = useState<Listing | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { fetchFaculties().then(setFaculties).catch(() => setError('Không tải được danh mục môn')); }, []);
  useEffect(() => {
    if (!courseCode) { setBooks([]); setBookId(''); return; }
    fetchCourseBooks(courseCode).then(setBooks).catch(() => setError('Không tải được sách của môn'));
  }, [courseCode]);

  if (!user) {
    return (
      <section className="mx-auto max-w-xl text-center">
        <p className="eyebrow">Đăng tin</p>
        <h1 className="section-title">Bạn cần đăng nhập trước</h1>
        <div className="title-rule mx-auto" />
        <p className="mt-4 text-muted">Đăng nhập bằng email trường để đăng tin cho sinh viên cùng trường.</p>
        <Link href="/account" className="mt-6 inline-block rounded-full bg-amber px-6 py-3 font-bold text-petrol-deep">Đến trang Tài khoản</Link>
      </section>
    );
  }

  if (created) {
    return (
      <section className="mx-auto max-w-xl text-center">
        <p className="eyebrow">Đăng tin</p>
        <h1 className="section-title">Tin đã được đăng</h1>
        <div className="title-rule mx-auto" />
        <p className="mt-4 text-muted">{created.title} · {TYPE_LABELS[created.type] ?? created.type}{created.type === 'SELL' ? ` · ${created.priceVnd.toLocaleString('vi-VN')}đ` : ''}</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/account" className="rounded-full bg-amber px-6 py-3 font-bold text-petrol-deep">Xem tin của tôi</Link>
          <button onClick={() => setCreated(null)} className="rounded-full border border-teal px-6 py-3 font-semibold text-teal">Đăng tin khác</button>
        </div>
      </section>
    );
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!accessToken || !courseCode) return;
    if (!freeTitle && bookId === '') { setError('Hãy chọn sách chuẩn hoặc nhập tên sách tự do'); return; }
    if (freeTitle && !title.trim()) { setError('Hãy nhập tên sách'); return; }
    if (type === 'SELL' && !acceptCash && !acceptTransfer) { setError('Hãy chọn ít nhất một phương thức thanh toán chấp nhận'); return; }
    setError(''); setVerificationRequired(false); setBusy(true);
    try {
      const listing = await createListing(authenticatedFetch, {
        bookId: freeTitle ? null : bookId,
        type,
        title: freeTitle ? title.trim() : null,
        author: freeTitle ? author.trim() || null : null,
        courseCodes: [courseCode],
        priceVnd: type === 'SELL' ? Number(price) : 0,
        conditionGrade: grade,
        originality,
        acceptCash,
        acceptTransfer,
        campusArea: campusArea.trim() || null,
        note,
        conditionItems: CHECKLIST.map((c) => ({ itemCode: c.itemCode, valueCode: items[c.itemCode] ?? c.options[0].value })),
      });
      setCreated(listing);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đăng tin thất bại');
      setVerificationRequired(err instanceof Error && 'code' in err && err.code === 'EMAIL_NOT_VERIFIED');
    } finally { setBusy(false); }
  }

  const courses = faculties.flatMap((f) => f.courses);

  return (
    <section className="mx-auto max-w-2xl">
      <p className="eyebrow">Đăng tin</p>
      <h1 className="section-title">Đăng sách của bạn</h1>
      <div className="title-rule" />
      <form onSubmit={onSubmit} className="card mt-6 space-y-4 p-6">
        <div className="flex gap-2" role="radiogroup" aria-label="Loại tin">
          {Object.entries(TYPE_LABELS).map(([v, l]) => (
            <button key={v} type="button" onClick={() => setType(v)}
              className={`rounded-full px-4 py-2 text-sm font-semibold ${type === v ? 'bg-amber text-petrol-deep' : 'border border-teal text-teal'}`}>
              {l}
            </button>
          ))}
        </div>
        <select className={inputClass} value={courseCode} onChange={(e) => setCourseCode(e.target.value)} required>
          <option value="">Chọn môn học…</option>
          {courses.map((c) => <option key={c.code} value={c.code}>{c.code} — {c.name}</option>)}
        </select>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={freeTitle} onChange={(e) => setFreeTitle(e.target.checked)} />
          Sách không có trong danh mục sách chuẩn của môn
        </label>
        {freeTitle ? (
          <>
            <input className={inputClass} placeholder="Tên sách (nhập đúng bìa sách)" value={title} onChange={(e) => setTitle(e.target.value)} required />
            <input className={inputClass} placeholder="Tác giả (nếu có)" value={author} onChange={(e) => setAuthor(e.target.value)} />
          </>
        ) : (
          <select className={inputClass} value={bookId} onChange={(e) => setBookId(Number(e.target.value))} required disabled={!courseCode}>
            <option value="">{courseCode ? 'Chọn sách chuẩn của môn…' : 'Chọn môn trước'}</option>
            {books.map((b) => <option key={b.id} value={b.id}>{b.title}{b.editionYear ? ` (${b.editionYear})` : ''}</option>)}
          </select>
        )}
        {type === 'SELL' && (
          <>
            <input className={inputClass} type="number" min={1000} step={1000} placeholder="Giá bán (đ) — là toàn bộ số tiền người mua trả" value={price} onChange={(e) => setPrice(e.target.value)} required />
            <div className="flex flex-wrap gap-4 text-sm text-ink">
              <span className="font-semibold">Thanh toán chấp nhận:</span>
              <label className="flex items-center gap-2"><input type="checkbox" checked={acceptCash} onChange={(e) => setAcceptCash(e.target.checked)} /> Tiền mặt khi gặp</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={acceptTransfer} onChange={(e) => setAcceptTransfer(e.target.checked)} /> Chuyển khoản / ví điện tử</label>
            </div>
          </>
        )}
        <select className={inputClass} value={grade} onChange={(e) => setGrade(e.target.value)}>
          {Object.entries(GRADE_LABELS).map(([v, l]) => <option key={v} value={v}>Tình trạng tổng thể: {l}</option>)}
        </select>
        <div className="grid gap-3 sm:grid-cols-2">
          {CHECKLIST.map((c) => (
            <label key={c.itemCode} className="block">
              <span className="mb-1 block text-sm font-semibold text-ink">{c.label}</span>
              <select className={inputClass} value={items[c.itemCode] ?? c.options[0].value} onChange={(e) => setItems({ ...items, [c.itemCode]: e.target.value })}>
                {c.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </label>
          ))}
        </div>
        <div className="space-y-2">
          <span className="block text-sm font-semibold text-ink">Khai báo bản sách (hiển thị công khai)</span>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input type="radio" name="originality" checked={originality === 'ORIGINAL'} onChange={() => setOriginality('ORIGINAL')} /> Bản gốc
          </label>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input type="radio" name="originality" checked={originality === 'PHOTO'} onChange={() => setOriginality('PHOTO')} /> Bản photo/sao chép
          </label>
          {originality === 'PHOTO' && (
            <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">Chính sách hiện tại chỉ nhận sách bản gốc, tin khai báo bản photo sẽ bị từ chối khi đăng.</p>
          )}
        </div>
        <input className={inputClass} placeholder="Khu vực giao nhận dự kiến (cơ sở, ký túc xá…)" value={campusArea} onChange={(e) => setCampusArea(e.target.value)} />
        <textarea className={inputClass} placeholder="Ghi chú thêm (bản in, phụ kiện kèm theo…)" value={note} onChange={(e) => setNote(e.target.value)} rows={3} />
        {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>}
        {verificationRequired && (
          <Link href="/verify-email" className="block text-center text-sm font-semibold text-teal underline">
            Xác minh email trường để tiếp tục
          </Link>
        )}
        <button disabled={busy} className="w-full rounded-full bg-amber px-5 py-3 font-bold text-petrol-deep disabled:opacity-60">
          {busy ? 'Đang đăng…' : 'Đăng tin'}
        </button>
      </form>
    </section>
  );
}
