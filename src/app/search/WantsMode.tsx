'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth';
import { formatVnd } from '@/lib/listings';

interface PublicWant {
  id: number; universityCode: string; courseCode: string; courseName: string;
  bookTitle: string | null; wantedType: string; maxPriceVnd: number | null;
  minCondition: string | null; expiresAt: string; mine: boolean; proposed: boolean;
}

interface MyListing {
  id: number; title: string; type: string; priceVnd: number; status: string;
  courseCodes?: string[];
}

const WANTED_LABELS: Record<string, string> = {
  ANY: 'Mua, đổi hoặc tặng đều được', SELL: 'Muốn mua', EXCHANGE: 'Muốn đổi', GIFT: 'Mong được tặng',
};
const GRADE_LABELS: Record<string, string> = {
  LIKE_NEW: 'Như mới', GOOD: 'Tốt', FAIR: 'Khá',
};

export default function WantsMode({ course, q }: { course: string; q: string }) {
  const { user, accessToken } = useAuth();
  const [wants, setWants] = useState<PublicWant[] | null>(null);
  const [error, setError] = useState('');
  const [myListings, setMyListings] = useState<MyListing[]>([]);
  const [proposing, setProposing] = useState<number | null>(null);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!accessToken) return;
    const params = new URLSearchParams();
    if (course) params.set('course', course);
    if (q) params.set('q', q);
    fetch(`/api/v1/wants?${params.toString()}`, {
      headers: { Authorization: `Bearer ${accessToken}` }, cache: 'no-store',
    })
      .then(async (res) => {
        if (!res.ok) throw new Error('Không tải được nhu cầu');
        setWants((await res.json()).data);
      })
      .catch(() => setError('Chưa tải được phần này. Hãy thử lại.'));
    fetch('/api/v1/me/listings?size=50', {
      headers: { Authorization: `Bearer ${accessToken}` }, cache: 'no-store',
    })
      .then(async (res) => {
        if (res.ok) setMyListings((await res.json()).data ?? []);
      })
      .catch(() => undefined);
  }, [accessToken, course, q]);

  if (!user) {
    return (
      <div className="mt-8 rounded-2xl border border-cardline bg-white p-6 text-center">
        <p className="text-muted">
          Thẻ nhu cầu của từng sinh viên chỉ hiện cho sinh viên đã đăng nhập bằng email trường,
          để bảo vệ người đang tìm sách. Khách chỉ thấy số tổng hợp ở trang Cộng đồng.
        </p>
        <Link href="/account" className="mt-4 inline-block rounded-xl bg-petrol px-5 py-3 font-bold text-white">
          Đăng nhập để xem nhu cầu
        </Link>
      </div>
    );
  }
  if (error) return <p role="alert" className="mt-8 text-red-700">{error}</p>;
  if (wants === null) return <p className="mt-8 text-muted">Đang tải nhu cầu…</p>;
  if (wants.length === 0) {
    return (
      <div className="mt-8 rounded-2xl border border-cardline bg-white p-6 text-center">
        <p className="text-muted">
          Chưa có sinh viên nào đang tìm theo bộ lọc này. Có sách cũ, hãy đăng tin để người
          cần tìm thấy bạn.
        </p>
        <p className="mt-4 flex justify-center gap-3">
          <Link href={`/sell${course ? `?course=${encodeURIComponent(course)}` : ''}`}
            className="rounded-xl bg-petrol px-5 py-3 font-bold text-white">Đăng tin</Link>
          <Link href="/search?mode=wants"
            className="rounded-xl border border-petrol px-5 py-3 font-bold text-petrol">Bỏ lọc</Link>
        </p>
      </div>
    );
  }

  async function propose(want: PublicWant, listingId: number) {
    setMessage('');
    const res = await fetch(`/api/v1/me/wants/${want.id}/proposals`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json',
      },
      body: JSON.stringify({ listingId }),
    });
    if (res.ok) {
      setWants((prev) => prev?.map((w) => (w.id === want.id ? { ...w, proposed: true } : w)) ?? prev);
      setProposing(null);
      setMessage('Đã gửi đề xuất, đang chờ người tìm sách duyệt. Sách chưa bị giữ và liên hệ '
        + 'chưa mở cho tới khi người tìm duyệt.');
    } else {
      const body = await res.json().catch(() => null);
      setMessage(body?.error?.message ?? 'Không gửi được đề xuất, hãy thử lại.');
    }
  }

  return (
    <div className="mt-6">
      <p className="text-sm text-muted">
        {wants.length} nhu cầu đang mở{course ? ` · môn ${course}` : ''}. Thẻ ẩn danh:
        không hiện tên hay liên hệ người tìm.
      </p>
      {message && <p role="status" className="mt-3 rounded-xl bg-mint-bg px-4 py-3 text-sm text-ink">{message}</p>}
      <ul className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {wants.map((w) => {
          const matching = myListings.filter((l) => l.status === 'AVAILABLE'
            && l.type !== 'EXCHANGE');
          return (
            <li key={w.id} className="flex flex-col rounded-2xl border border-cardline bg-white p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-petrol">
                Một sinh viên {w.universityCode} đang tìm
              </p>
              <p className="mt-2 line-clamp-2 font-bold text-ink">
                {w.bookTitle ?? 'Bất kỳ sách của môn này'}
              </p>
              <p className="mt-1 text-sm text-muted">{w.courseCode} · {w.courseName}</p>
              <p className="mt-2 flex flex-wrap gap-1.5 text-xs">
                <span className="rounded-full bg-pagebg px-2 py-1 font-semibold text-nav">
                  {WANTED_LABELS[w.wantedType] ?? w.wantedType}
                </span>
                {w.maxPriceVnd != null && (
                  <span className="rounded-full bg-pagebg px-2 py-1 font-semibold text-nav">
                    Tối đa {formatVnd(w.maxPriceVnd)}
                  </span>
                )}
                {w.minCondition && (
                  <span className="rounded-full bg-pagebg px-2 py-1 font-semibold text-nav">
                    Tình trạng từ {GRADE_LABELS[w.minCondition] ?? w.minCondition}
                  </span>
                )}
                <span className="rounded-full bg-pagebg px-2 py-1 font-semibold text-nav">
                  Còn hạn đến {new Date(w.expiresAt).toLocaleDateString('vi-VN')}
                </span>
              </p>
              <div className="mt-auto pt-4">
                {w.mine ? (
                  <>
                    <p className="mb-2 text-sm font-semibold text-petrol">Đây là nhu cầu của bạn</p>
                    <Link href="/account"
                      className="block rounded-xl border border-petrol px-4 py-2.5 text-center font-bold text-petrol">
                      Quản lý nhu cầu
                    </Link>
                  </>
                ) : w.proposed ? (
                  <p className="rounded-xl bg-pagebg px-4 py-2.5 text-center font-bold text-muted">
                    Đã đề xuất · chờ duyệt
                  </p>
                ) : w.wantedType === 'EXCHANGE' ? (
                  <>
                    <p className="mb-2 text-sm text-muted">
                      Nhu cầu đổi sách: người tìm phải chọn sách đem đổi nên chưa đề xuất
                      đảo chiều. Hãy đăng tin Đổi để người tìm thấy bạn.
                    </p>
                    <Link href={`/sell?type=EXCHANGE&course=${encodeURIComponent(w.courseCode)}`}
                      className="block rounded-xl border border-petrol px-4 py-2.5 text-center font-bold text-petrol">
                      Đăng tin Đổi
                    </Link>
                  </>
                ) : proposing === w.id ? (
                  <div className="space-y-2">
                    <p className="text-sm text-muted">
                      Chọn tin Bán/Tặng của bạn để đề xuất. Người tìm duyệt mới giữ sách
                      và mở liên hệ.
                    </p>
                    {matching.length === 0 ? (
                      <Link href={`/sell?course=${encodeURIComponent(w.courseCode)}`}
                        className="block rounded-xl bg-petrol px-4 py-2.5 text-center font-bold text-white">
                        Đăng tin môn này rồi quay lại đề xuất
                      </Link>
                    ) : matching.map((l) => (
                      <button key={l.id} type="button" onClick={() => void propose(w, l.id)}
                        className="block w-full rounded-xl border border-cardline px-4 py-2.5 text-left text-sm hover:border-petrol">
                        <span className="font-semibold text-ink">{l.title}</span>
                        <span className="block text-muted">
                          {l.type === 'GIFT' ? 'Tặng' : formatVnd(l.priceVnd)}
                          {w.maxPriceVnd != null && l.type === 'SELL' && l.priceVnd > w.maxPriceVnd
                            ? ` · cao hơn giá tối đa ${formatVnd(w.maxPriceVnd)}` : ''}
                        </span>
                      </button>
                    ))}
                    <button type="button" onClick={() => setProposing(null)}
                      className="text-sm font-semibold text-teal">Hủy</button>
                  </div>
                ) : (
                  <button type="button" onClick={() => setProposing(w.id)}
                    className="w-full rounded-xl bg-petrol px-4 py-2.5 font-bold text-white hover:opacity-90">
                    Đề xuất sách của tôi
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
