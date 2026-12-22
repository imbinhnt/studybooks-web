'use client';

import Link from 'next/link';
import { Suspense, useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { API_BASE, fetchFaculties, type FacultyView as Faculty } from '@/lib/api';
import { CHECKLIST, GRADE_LABELS, TYPE_LABELS, createListing, fetchCourseBooks, type Book, type Listing } from '@/lib/listings';
import SearchableSelect from '@/components/SearchableSelect';

const inputClass = 'w-full rounded-xl border border-cardline bg-white px-4 py-3 text-ink outline-none focus:border-petrol';

export default function SellPage() {
  return (
    <Suspense>
      <SellForm />
    </Suspense>
  );
}

function SellForm() {
  const params = useSearchParams();
  const { user, accessToken } = useAuth();
  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [courseCode, setCourseCode] = useState(params.get('course') ?? '');
  const [books, setBooks] = useState<Book[]>([]);
  const [bookId, setBookId] = useState<number | ''>('');
  const [freeTitle, setFreeTitle] = useState(false);
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [type, setType] = useState(
    ['SELL', 'EXCHANGE', 'GIFT', 'WANT'].includes(params.get('type') ?? '')
      ? (params.get('type') as string) : 'SELL');
  const [price, setPrice] = useState('');
  const [grade, setGrade] = useState('GOOD');
  const [originality, setOriginality] = useState('ORIGINAL');
  const [acceptCash, setAcceptCash] = useState(true);
  const [acceptTransfer, setAcceptTransfer] = useState(false);
  const [campusArea, setCampusArea] = useState('');
  const [note, setNote] = useState('');
  const [items, setItems] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [created, setCreated] = useState<Listing | null>(null);
  const [busy, setBusy] = useState(false);
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [wantedType, setWantedType] = useState('ANY');
  const [maxPrice, setMaxPrice] = useState('');
  const [minCondition, setMinCondition] = useState('');
  const [wantNote, setWantNote] = useState('');
  const [wantBook, setWantBook] = useState('ANY'); // ANY | FREE | book id
  const [wantBookTitle, setWantBookTitle] = useState('');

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
    if (type === 'WANT') {
      setError(''); setBusy(true);
      try {
        const res = await fetch(`${API_BASE}/me/wants`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json',
                     Authorization: `Bearer ${accessToken}` },
          body: JSON.stringify({
            universityCode: 'HCMUE', courseCode, wantedType,
            maxPriceVnd: maxPrice ? Number(maxPrice) : null,
            minCondition: minCondition || null, note: wantNote,
            bookId: wantBook !== 'ANY' && wantBook !== 'FREE' ? Number(wantBook) : null,
            bookTitle: wantBook === 'FREE' ? wantBookTitle.trim() : null,
          }),
        });
        const body = await res.json().catch(() => null);
        if (!res.ok) throw new Error(body?.error?.message ?? 'Đăng tin tìm sách thất bại');
        window.location.href = '/account';
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Đăng tin tìm sách thất bại');
      } finally { setBusy(false); }
      return;
    }
    if (!freeTitle && bookId === '') { setError('Hãy chọn sách chuẩn hoặc nhập tên sách tự do'); return; }
    if (freeTitle && !title.trim()) { setError('Hãy nhập tên sách'); return; }
    if (type === 'SELL' && !acceptCash && !acceptTransfer) { setError('Hãy chọn ít nhất một phương thức thanh toán chấp nhận'); return; }
    setError(''); setBusy(true);
    try {
      const listing = await createListing(accessToken, {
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
      if (imageFiles.length > 0) {
        const form = new FormData();
        imageFiles.slice(0, 5).forEach((f) => form.append('files', f));
        const imgRes = await fetch(`${API_BASE}/me/listings/${listing.id}/images`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${accessToken}` },
          body: form,
        });
        if (!imgRes.ok) {
          const imgBody = await imgRes.json().catch(() => null);
          throw new Error(imgBody?.error?.message ?? 'Tin đã đăng nhưng ảnh chưa tải được, hãy thêm ảnh ở Tin của tôi');
        }
      }
      setCreated(listing);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đăng tin thất bại');
    } finally { setBusy(false); }
  }

  const courses = faculties.flatMap((f) => f.courses);

  return (
    <section className="mx-auto max-w-2xl">
      <p className="eyebrow">Đăng tin</p>
      <h1 className="section-title">{type === 'WANT' ? 'Đăng tin tìm sách' : 'Đăng sách của bạn'}</h1>
      <div className="title-rule" />
      <form onSubmit={onSubmit} className="card mt-6 space-y-4 p-6">
        <div className="flex gap-2" role="radiogroup" aria-label="Loại tin">
          {Object.entries(TYPE_LABELS).map(([v, l]) => (
            <button key={v} type="button" onClick={() => setType(v)}
              className={`rounded-full px-4 py-2 text-sm font-semibold ${type === v ? 'bg-amber text-petrol-deep' : 'border border-teal text-teal'}`}>
              {l}
            </button>
          ))}
          <button type="button" onClick={() => setType('WANT')}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${type === 'WANT' ? 'bg-amber text-petrol-deep' : 'border border-teal text-teal'}`}>
            Tìm
          </button>
        </div>
        <SearchableSelect label="Môn học" placeholder="Gõ mã hoặc tên môn, không cần dấu…"
          required value={courseCode} onChange={setCourseCode}
          options={courses.map((c) => ({ value: c.code, label: `${c.code} — ${c.name}` }))} />
        {type === 'WANT' && (
          <>
            <p className="text-sm text-muted">
              Đăng nhu cầu theo môn học, hạn 30 ngày. Khi có sách khớp bạn nhận thông báo;
              danh tính không hiện trên bảng nhu cầu công khai. Quản lý nhu cầu ở trang tài khoản.
            </p>
            <SearchableSelect label="Sách mong muốn"
              placeholder={courseCode ? 'Gõ tên sách hoặc tác giả, không cần dấu…' : 'Chọn môn trước để chọn sách'}
              disabled={!courseCode} value={wantBook} onChange={setWantBook}
              options={[
                { value: 'ANY', label: 'Bất kỳ sách của môn này' },
                ...books.map((b) => ({
                  value: String(b.id),
                  label: `Sách chuẩn: ${b.title}${b.editionYear ? ` (${b.editionYear})` : ''}`,
                  hint: b.author || undefined,
                })),
                { value: 'FREE', label: 'Sách ngoài danh mục (ghi tên sách)' },
              ]} />
            {wantBook === 'FREE' && (
              <input className={inputClass} maxLength={400}
                placeholder="Tên sách mong muốn (nhập đúng bìa sách)"
                value={wantBookTitle} onChange={(e) => setWantBookTitle(e.target.value)} required />
            )}
            <select className={inputClass} value={wantedType}
              onChange={(e) => setWantedType(e.target.value)} aria-label="Loại giao dịch mong muốn">
              <option value="ANY">Loại giao dịch mong muốn: Bất kỳ</option>
              <option value="SELL">Loại giao dịch mong muốn: Mua</option>
              <option value="EXCHANGE">Loại giao dịch mong muốn: Đổi</option>
              <option value="GIFT">Loại giao dịch mong muốn: Xin tặng</option>
            </select>
            <input className={inputClass} type="number" min={1000} step={1000}
              placeholder="Giá tối đa sẵn sàng trả (đ, không bắt buộc)"
              value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} />
            <select className={inputClass} value={minCondition}
              onChange={(e) => setMinCondition(e.target.value)} aria-label="Tình trạng sách tối thiểu">
              <option value="">Tình trạng sách tối thiểu: Không yêu cầu</option>
              <option value="FAIR">Tình trạng sách tối thiểu: Cũ nhưng dùng tốt</option>
              <option value="GOOD">Tình trạng sách tối thiểu: Tốt</option>
              <option value="LIKE_NEW">Tình trạng sách tối thiểu: Như mới</option>
            </select>
            <div>
              <textarea aria-label="Ghi chú nhu cầu" className={inputClass} maxLength={500}
                placeholder="Ghi chú ngắn (bản in mong muốn, thời gian cần sách…, tối đa 500 ký tự)"
                value={wantNote} onChange={(e) => setWantNote(e.target.value)} rows={3} />
              <p className="mt-1 text-sm text-muted">Không ghi số điện thoại, email hay liên kết mạng xã hội. Liên hệ chỉ mở khi giao dịch được duyệt.</p>
            </div>
          </>
        )}
        {type !== 'WANT' && (
        <>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={freeTitle} onChange={(e) => setFreeTitle(e.target.checked)} />
          Sách không có trong danh mục sách chuẩn của môn
        </label>
        {freeTitle ? (
          <>
            <input className={inputClass} maxLength={200} placeholder="Tên sách (nhập đúng bìa sách, tối đa 200 ký tự)" value={title} onChange={(e) => setTitle(e.target.value)} required />
            <input className={inputClass} placeholder="Tác giả (nếu có)" value={author} onChange={(e) => setAuthor(e.target.value)} />
          </>
        ) : (
          <SearchableSelect label="Sách chuẩn của môn"
            placeholder={courseCode ? 'Gõ tên sách hoặc tác giả, không cần dấu…' : 'Chọn môn trước'}
            required disabled={!courseCode}
            value={bookId === '' ? '' : String(bookId)}
            onChange={(v) => setBookId(v === '' ? '' : Number(v))}
            options={books.map((b) => ({
              value: String(b.id),
              label: `${b.title}${b.editionYear ? ` (${b.editionYear})` : ''}`,
              hint: b.author || undefined,
            }))} />
        )}
        {type === 'SELL' && (
          <>
            <input className={inputClass} type="number" min={1000} max={5000000} step={1000} placeholder="Giá bán (đ, tối đa 5.000.000) — là toàn bộ số tiền người mua trả" value={price} onChange={(e) => setPrice(e.target.value)} required />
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
        <div>
          <span className="block text-sm font-semibold text-ink">Ảnh sách (tối đa 5, ảnh đầu làm bìa)</span>
          <input type="file" accept="image/jpeg,image/png" multiple aria-label="Ảnh sách"
            onChange={(e) => setImageFiles(Array.from(e.target.files ?? []).slice(0, 5))}
            className="mt-1 block w-full text-sm" />
          <p className="mt-1 text-sm text-muted">
            Chụp bìa, gáy và trang trong để người mua tin tưởng. JPEG hoặc PNG, mỗi ảnh tối đa 5 MB;
            thông tin vị trí trong ảnh sẽ bị xóa.
            {imageFiles.length > 0 ? ` Đã chọn ${imageFiles.length} ảnh.` : ''}
          </p>
        </div>
        <div>
          <textarea aria-label="Mô tả tin" className={inputClass} maxLength={2000} placeholder="Mô tả thêm (bản in, phụ kiện kèm theo…, tối đa 2.000 ký tự)" value={note} onChange={(e) => setNote(e.target.value)} rows={3} />
          <p className="mt-1 text-sm text-muted">Không ghi số điện thoại, email hay liên kết mạng xã hội trong mô tả. Liên hệ sẽ được chia sẻ riêng khi giao dịch được duyệt.</p>
        </div>
        </>
        )}
        {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>}
        <button disabled={busy} className="w-full rounded-full bg-amber px-5 py-3 font-bold text-petrol-deep disabled:opacity-60">
          {busy ? 'Đang đăng…' : type === 'WANT' ? 'Đăng tin tìm sách' : 'Đăng tin'}
        </button>
      </form>
    </section>
  );
}
