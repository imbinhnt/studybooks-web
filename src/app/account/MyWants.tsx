'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { formatVnd } from '@/lib/listings';

type Want = {
  id: number; universityCode: string; courseCode: string; courseName: string;
  wantedType: string; maxPriceVnd: number | null; minCondition: string | null;
  note: string; status: string; expiresAt: string; matchingListings: number;
  bookId: number | null; bookTitle: string | null;
};

const TYPE_LABELS: Record<string, string> = {
  ANY: 'Bất kỳ', SELL: 'Mua', EXCHANGE: 'Đổi', GIFT: 'Xin tặng',
};
const STATUS_LABELS: Record<string, string> = {
  OPEN: 'Đang tìm', WITHDRAWN: 'Đã rút', FULFILLED: 'Đã có sách', EXPIRED: 'Hết hạn',
};

export default function MyWants({ token }: { token: string }) {
  const [wants, setWants] = useState<Want[]>([]);

  const load = useCallback(async () => {
    const res = await fetch('/api/v1/me/wants', {
      headers: { Authorization: 'Bearer ' + token }, cache: 'no-store',
    });
    if (res.ok) setWants((await res.json()).data);
  }, [token]);

  useEffect(() => { void load(); }, [load]);


  async function act(id: number, action: 'withdraw' | 'renew') {
    await fetch(`/api/v1/me/wants/${id}/${action}`, {
      method: 'POST', headers: { Authorization: 'Bearer ' + token },
    });
    await load();
  }

  return (
    <div className="mt-6">
      <h3 className="text-base font-extrabold text-petrol">Tin tìm sách của tôi</h3>
      <p className="mt-1 text-sm text-muted">
        Đăng nhu cầu theo môn học. Khi có tin khớp, bạn nhận thông báo; danh tính của bạn
        không hiện trên bảng nhu cầu công khai.
      </p>
      <a href="/sell"
        className="mt-4 inline-block rounded-full bg-amber px-5 py-2 text-sm font-bold text-petrol-deep">
        Đăng tin tìm sách
      </a>

      {wants.length === 0 ? (
        <p className="mt-5 rounded-xl border border-dashed border-cardline px-4 py-6 text-center text-sm text-muted">
          Bạn chưa đăng tin tìm sách nào. Đăng nhu cầu theo môn để nhận thông báo khi có sách khớp.
        </p>
      ) : (
        <ul className="mt-5 space-y-3">
          {wants.map((w) => (
            <li key={w.id} className="rounded-xl border border-cardline p-4 text-sm text-ink">
              <p className="font-bold">
                {w.courseCode} · {w.courseName}
                <span className="ml-2 rounded-full bg-pagebg px-2.5 py-0.5 text-xs font-bold text-petrol">
                  {STATUS_LABELS[w.status] ?? w.status}
                </span>
              </p>
              <p className="mt-1 text-muted">
                {w.bookTitle ? `Sách mong muốn: ${w.bookTitle} · ` : 'Bất kỳ sách của môn · '}
                {TYPE_LABELS[w.wantedType] ?? w.wantedType}
                {w.maxPriceVnd ? ` · tối đa ${formatVnd(w.maxPriceVnd)}` : ''}
                {' · '}hạn {new Date(w.expiresAt).toLocaleDateString('vi-VN')}
                {' · '}{w.matchingListings} tin khớp đang trống
              </p>
              {w.note && <p className="mt-1 text-muted">{w.note}</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                {w.matchingListings > 0 && (
                  <Link href={`/search?course=${w.courseCode}`}
                    className="rounded-full bg-amber px-4 py-1.5 text-sm font-bold text-petrol-deep">
                    Xem tin khớp
                  </Link>
                )}
                {w.status === 'OPEN' && (
                  <button type="button" onClick={() => void act(w.id, 'withdraw')}
                    className="rounded-full border border-red-300 px-4 py-1.5 font-semibold text-red-700">
                    Rút nhu cầu
                  </button>
                )}
                {(w.status === 'OPEN' || w.status === 'EXPIRED') && (
                  <button type="button" onClick={() => void act(w.id, 'renew')}
                    className="rounded-full border border-teal px-4 py-1.5 font-semibold text-teal">
                    Gia hạn 30 ngày
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
