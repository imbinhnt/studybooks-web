'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { API_BASE } from '@/lib/api';
import {
  CHECKLIST, GRADE_LABELS, LISTING_STATUS_LABELS, TYPE_LABELS, formatVnd, type Listing,
} from '@/lib/listings';

import ListingImageEditor from './ListingImageEditor';

const inputClass = 'w-full rounded-xl border border-cardline bg-white px-4 py-3 text-ink outline-none focus:border-petrol';

const LISTING_BADGE_CLASSES: Record<string, string> = {
  AVAILABLE: 'bg-mint-bg text-mint-text',
  IN_TRANSACTION: 'bg-sky-100 text-sky-800',
  COMPLETED: 'bg-slate-100 text-slate-600',
  WITHDRAWN: 'bg-slate-100 text-slate-600',
  EXPIRED: 'bg-slate-100 text-slate-600',
  HIDDEN_PENDING_REVIEW: 'bg-amber-soft text-amber-deep',
};

function expiryText(listing: Listing): string {
  const date = new Date(listing.expiresAt);
  const label = date.toLocaleDateString('vi-VN');
  return date.getTime() <= Date.now() ? `Đã hết hạn ${label}` : `Hết hạn ${label}`;
}

export default function MyListings({ token, listings, onChanged }: {
  token: string; listings: Listing[]; onChanged: () => void;
}) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<Record<number, string>>({});
  const [notice, setNotice] = useState<Record<number, string>>({});
  const [wantMatches, setWantMatches] = useState<Record<number, { wantId: number; courseCode: string; bookTitle?: string | null; wantedType: string; maxPriceVnd?: number | null; minCondition?: string | null; createdAt?: string | null }[]>>({});

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const entries: Record<number, { wantId: number; courseCode: string; bookTitle?: string | null; wantedType: string; maxPriceVnd?: number | null; minCondition?: string | null; createdAt?: string | null }[]> = {};
      for (const l of listings) {
        if (l.status !== 'AVAILABLE' || l.type === 'EXCHANGE') continue;
        const res = await fetch(`${API_BASE}/me/listings/${l.id}/want-matches`, {
          headers: { Authorization: `Bearer ${token}` }, cache: 'no-store',
        }).catch(() => null);
        if (res?.ok) entries[l.id] = (await res.json()).data;
      }
      if (!cancelled) setWantMatches(entries);
    })();
    return () => { cancelled = true; };
  }, [token, listings]);

  async function propose(listing: Listing, wantId: number) {
    const ok = await call(listing, `/me/wants/${wantId}/proposals`, 'POST',
      { listingId: listing.id });
    if (ok) {
      setNotice((n) => ({ ...n, [listing.id]:
        'Đã gửi đề xuất. Người tìm sách duyệt mới giữ sách và mở liên hệ.' }));
      setWantMatches((m) => ({ ...m,
        [listing.id]: (m[listing.id] ?? []).filter((w) => w.wantId !== wantId) }));
    }
  }

  async function call(listing: Listing, path: string, method: string, body?: unknown) {
    setBusyId(listing.id);
    setError((e) => ({ ...e, [listing.id]: '' }));
    try {
      const res = await fetch(`${API_BASE}${path}`, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError((e) => ({ ...e, [listing.id]: data?.error?.message ?? 'Thao tác thất bại. Vui lòng thử lại.' }));
        return false;
      }
      onChanged();
      return true;
    } catch {
      setError((e) => ({ ...e, [listing.id]: 'Không kết nối được máy chủ. Vui lòng thử lại.' }));
      return false;
    } finally {
      setBusyId(null);
    }
  }

  if (listings.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-cardline px-5 py-8 text-center">
        <p className="text-sm text-muted">Bạn chưa có tin nào. Đăng cuốn sách đã học xong để sinh viên khóa sau tìm thấy.</p>
        <a href="/sell" className="mt-4 inline-block rounded-full bg-amber px-4 py-2 text-sm font-bold text-petrol-deep hover:bg-amber-bright">
          Đăng tin đầu tiên
        </a>
      </div>
    );
  }
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {listings.map((l) => {
        const available = l.status === 'AVAILABLE';
        const expired = available && new Date(l.expiresAt).getTime() <= Date.now();
        return (
          <li key={l.id} className={`flex h-full flex-col rounded-2xl border border-cardline bg-white p-4 ${editingId === l.id ? 'sm:col-span-2' : ''}`}>
            <div className="flex items-start justify-between gap-3">
              <p className="min-w-0 break-words font-semibold leading-snug text-ink">{l.title}</p>
              <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold ${expired ? 'bg-amber-soft text-amber-deep' : LISTING_BADGE_CLASSES[l.status] ?? 'bg-slate-100 text-slate-600'}`}>
                {expired ? 'Đã hết hạn' : LISTING_STATUS_LABELS[l.status] ?? l.status}
              </span>
            </div>
            <p className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm text-muted">
              <span className="text-base font-extrabold text-petrol">
                {l.type === 'SELL' ? formatVnd(l.priceVnd) : TYPE_LABELS[l.type] ?? l.type}
              </span>
              {l.type === 'SELL' && <span>· Tin bán</span>}
              <span>· Tình trạng: {GRADE_LABELS[l.conditionGrade] ?? l.conditionGrade}</span>
              <span>· {expiryText(l)}</span>
            </p>
            {!available && (
              <p className="mt-1 text-sm text-muted">
                {l.status === 'IN_TRANSACTION'
                  ? 'Tin đang giao dịch nên không sửa, rút hoặc gia hạn được.'
                  : 'Tin ở trạng thái này không sửa, rút hoặc gia hạn được.'}
              </p>
            )}
            {available && (
              <div className="mt-auto flex flex-wrap gap-2 pt-4">
                <button type="button" disabled={busyId === l.id}
                  className="rounded-full border border-teal px-4 py-2 text-sm font-semibold text-teal disabled:opacity-60"
                  onClick={() => setEditingId(editingId === l.id ? null : l.id)}>
                  {editingId === l.id ? 'Đóng form sửa' : 'Sửa tin'}
                </button>
                <button type="button" disabled={busyId === l.id}
                  className="rounded-full border border-teal px-4 py-2 text-sm font-semibold text-teal disabled:opacity-60"
                  onClick={async () => {
                    if (await call(l, `/me/listings/${l.id}/renew`, 'POST')) {
                      setNotice((n) => ({ ...n, [l.id]: 'Đã gia hạn tới 30 ngày từ hiện tại.' }));
                    }
                  }}>
                  Gia hạn 30 ngày
                </button>
                {(wantMatches[l.id] ?? []).map((w) => (
                  <button key={w.wantId} type="button" disabled={busyId === l.id}
                    onClick={() => void propose(l, w.wantId)}
                    className="rounded-full bg-amber px-3 py-2 text-sm font-bold text-petrol-deep disabled:opacity-60">
                    Đề xuất · {w.bookTitle ?? w.courseCode}
                    {' · '}{w.wantedType === 'SELL' ? 'Muốn mua' : w.wantedType === 'GIFT' ? 'Muốn được tặng' : w.wantedType === 'EXCHANGE' ? 'Muốn đổi' : 'Mọi hình thức'}
                    {w.maxPriceVnd ? ` · tối đa ${w.maxPriceVnd.toLocaleString('vi-VN')}đ` : ''}
                    {w.minCondition ? ` · ${w.minCondition === 'LIKE_NEW' ? 'như mới' : w.minCondition === 'GOOD' ? 'còn tốt' : 'đọc được'}` : ''}
                    {w.createdAt ? ` · đăng ${new Date(w.createdAt).toLocaleDateString('vi-VN')}` : ''}
                  </button>
                ))}
                <button type="button" disabled={busyId === l.id}
                  className="rounded-full px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                  onClick={async () => {
                    if (!window.confirm(`Rút tin “${l.title}” khỏi sàn? Tin sẽ biến mất khỏi tìm kiếm.`)) return;
                    if (await call(l, `/me/listings/${l.id}/withdraw`, 'POST')) {
                      setNotice((n) => ({ ...n, [l.id]: 'Đã rút tin.' }));
                    }
                  }}>
                  Rút tin
                </button>
              </div>
            )}
            {expired && <p className="mt-2 text-sm font-medium text-amber-deep">Tin đã hết hạn và tạm ẩn khỏi tìm kiếm. Gia hạn để hiện lại.</p>}
            {notice[l.id] && <p role="status" className="mt-2 text-sm font-medium text-petrol">{notice[l.id]}</p>}
            {error[l.id] && <p role="alert" className="mt-2 text-sm font-medium text-red-700">{error[l.id]}</p>}
            {available && (
              <ListingImageEditor token={token} listingId={l.id}
                images={l.images ?? []} onChanged={onChanged} />
            )}
            {editingId === l.id && available && (
              <EditForm listing={l} busy={busyId === l.id}
                onSubmit={async (body) => {
                  if (await call(l, `/me/listings/${l.id}`, 'PUT', body)) {
                    setEditingId(null);
                    setNotice((n) => ({ ...n, [l.id]: 'Đã lưu thay đổi.' }));
                  }
                }} />
            )}
          </li>
        );
      })}
    </ul>
  );
}

function EditForm({ listing, busy, onSubmit }: {
  listing: Listing; busy: boolean; onSubmit: (body: unknown) => Promise<void>;
}) {
  const [price, setPrice] = useState(String(listing.priceVnd));
  const [grade, setGrade] = useState(listing.conditionGrade);
  const [note, setNote] = useState(listing.note ?? '');
  const [campusArea, setCampusArea] = useState(listing.campusArea ?? '');
  const [acceptCash, setAcceptCash] = useState(listing.acceptCash);
  const [acceptTransfer, setAcceptTransfer] = useState(listing.acceptTransfer);
  const [items, setItems] = useState<Record<string, string>>(() =>
    Object.fromEntries(listing.conditionItems.map((i) => [i.itemCode, i.valueCode])));

  async function submit(event: FormEvent) {
    event.preventDefault();
    await onSubmit({
      priceVnd: Number(price.replaceAll('.', '')) || 0,
      conditionGrade: grade,
      acceptCash, acceptTransfer,
      campusArea: campusArea.trim() || null,
      note,
      conditionItems: CHECKLIST.map((item) => ({
        itemCode: item.itemCode,
        valueCode: items[item.itemCode] ?? item.options[0].value,
      })),
    });
  }

  return (
    <form className="mt-4 space-y-3 border-t border-cardline pt-4" onSubmit={submit}>
      {listing.type === 'SELL' && (
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-ink">Giá bán (đồng)</span>
          <input className={inputClass} inputMode="numeric" required value={price}
            onChange={(e) => setPrice(e.target.value)} />
        </label>
      )}
      <label className="block">
        <span className="mb-1 block text-sm font-semibold text-ink">Mức tình trạng</span>
        <select className={inputClass} value={grade} onChange={(e) => setGrade(e.target.value)}>
          {Object.entries(GRADE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        {CHECKLIST.map((item) => (
          <label key={item.itemCode} className="block">
            <span className="mb-1 block text-sm font-semibold text-ink">{item.label}</span>
            <select className={inputClass} value={items[item.itemCode] ?? item.options[0].value}
              onChange={(e) => setItems((v) => ({ ...v, [item.itemCode]: e.target.value }))}>
              {item.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </label>
        ))}
      </div>
      <label className="block">
        <span className="mb-1 block text-sm font-semibold text-ink">Mô tả</span>
        <textarea className={inputClass} rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
        <span className="mt-1 block text-xs text-muted">Không ghi số điện thoại, email hay liên kết mạng xã hội; liên hệ mở theo giao dịch.</span>
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-semibold text-ink">Khu vực giao nhận</span>
        <input className={inputClass} value={campusArea} onChange={(e) => setCampusArea(e.target.value)} />
      </label>
      <div className="flex flex-wrap gap-4 text-sm text-ink">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={acceptCash} onChange={(e) => setAcceptCash(e.target.checked)} />
          Nhận tiền mặt
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={acceptTransfer} onChange={(e) => setAcceptTransfer(e.target.checked)} />
          Nhận chuyển khoản
        </label>
      </div>
      <button type="submit" disabled={busy}
        className="rounded-full bg-amber px-5 py-2 font-bold text-petrol-deep disabled:cursor-not-allowed disabled:opacity-60">
        {busy ? 'Đang lưu…' : 'Lưu thay đổi'}
      </button>
    </form>
  );
}
