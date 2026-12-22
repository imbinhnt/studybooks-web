import type { Metadata } from 'next';
import Link from 'next/link';
import { API_BASE } from '@/lib/api';
import { GRADE_LABELS, TYPE_LABELS, formatVnd } from '@/lib/listings';
import ListingCover from '@/components/ListingCover';
import TrustedBadge from '@/components/TrustedBadge';
import SellerReviews, { type SellerReview } from './SellerReviews';

interface SellerProfile {
  seller: {
    id: number; displayName: string; universityCode: string | null; universityName: string | null;
    ratingAverage?: number | null; ratingCount: number; trusted?: boolean;
  };
  listings: {
    id: number; type: string; title: string; author: string | null; priceVnd: number;
    conditionGrade: string; originality: string; courseCodes: string[]; createdAt: string;
    coverImageUrl: string | null; coverIsIllustration: boolean;
  }[];
  reviews?: SellerReview[];
  trust?: {
    joinedAt: string | null; completedTransactions: number; acceptedOrders: number;
    completionRate: number | null; activeSell: number; activeExchange: number;
    activeGift: number; ratingDistribution: Record<string, number>; reviewsTotal: number;
  };
}

async function fetchProfile(id: string): Promise<SellerProfile | null> {
  try {
    const res = await fetch(`${API_BASE}/users/${id}/profile`, { cache: 'no-store' });
    if (!res.ok) return null;
    return (await res.json()).data ?? null;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const profile = await fetchProfile(id);
  if (!profile) return { title: 'Không tìm thấy người bán | StudyBooks' };
  const title = `${profile.seller.displayName} — hồ sơ người bán | StudyBooks`;
  const description = `Giáo trình cũ đang bán bởi ${profile.seller.displayName}`
    + `${profile.seller.universityName ? ` tại ${profile.seller.universityName}` : ''} trên StudyBooks.`;
  return { title, description, openGraph: { title, description, type: 'website' } };
}

export default async function SellerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await fetchProfile(id);
  if (!profile) {
    return (
      <section className="card mx-auto max-w-2xl p-8 text-center">
        <h1 className="text-xl font-bold text-petrol">Không tìm thấy người bán</h1>
        <p className="mt-2 text-sm text-muted">Hồ sơ bạn mở không tồn tại hoặc đường dẫn không đúng.</p>
        <Link href="/search" className="mt-4 inline-block rounded-full bg-amber px-5 py-2 font-bold text-petrol-deep">Tìm sách</Link>
      </section>
    );
  }
  const { seller, listings, reviews, trust } = profile;
  return (
    <section>
      <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted">Hồ sơ người bán</p>
      <h1 className="mt-1 break-words text-2xl font-extrabold text-petrol">{seller.displayName}{seller.trusted && <> <TrustedBadge /></>}</h1>
      <p className="mt-1 text-sm text-muted">
        {seller.universityName ?? ''}
        {seller.universityName ? ' · ' : ''}
        {seller.ratingCount > 0 && seller.ratingAverage != null
          ? `★ ${seller.ratingAverage.toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} (${seller.ratingCount} đánh giá)`
          : 'Chưa có đánh giá'}
        {` · ${listings.length} tin đang sẵn có`}
      </p>
      <p className="mt-2 text-xs text-muted">
        Thông tin liên hệ chỉ mở cho đối tác sau khi yêu cầu giao dịch được chấp nhận.
      </p>

      {trust && (
        <div className="card mt-5 p-5">
          <h2 className="text-base font-bold text-petrol">Chỉ số niềm tin</h2>
          <dl className="mt-3 grid grid-cols-2 gap-4 text-sm lg:grid-cols-4">
            <div>
              <dt className="text-muted">Tham gia từ</dt>
              <dd className="mt-1 font-bold text-ink">
                {trust.joinedAt ? new Date(trust.joinedAt).toLocaleDateString('vi-VN') : 'Chưa rõ'}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Giao dịch hoàn tất</dt>
              <dd className="mt-1 font-bold text-ink">{trust.completedTransactions}</dd>
            </div>
            <div>
              <dt className="text-muted">Tỉ lệ hoàn tất</dt>
              <dd className="mt-1 font-bold text-ink">
                {trust.completionRate == null
                  ? 'Chưa có đơn đã duyệt'
                  : `${Math.round(trust.completionRate * 100)}% (${trust.completedTransactions}/${trust.acceptedOrders} đơn đã duyệt)`}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Tin đang sẵn có</dt>
              <dd className="mt-1 font-bold text-ink">
                {trust.activeSell} bán · {trust.activeExchange} đổi · {trust.activeGift} tặng
              </dd>
            </div>
          </dl>
          {seller.ratingCount > 0 && (
            <div className="mt-4 space-y-1" aria-label="Phân bố sao đánh giá">
              {[5, 4, 3, 2, 1].map((stars) => {
                const count = trust.ratingDistribution[String(stars)] ?? 0;
                const pct = seller.ratingCount > 0 ? (count / seller.ratingCount) * 100 : 0;
                return (
                  <div key={stars} className="flex items-center gap-2 text-xs text-muted">
                    <span className="w-8 shrink-0">{stars} ★</span>
                    <span className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-mint-bg">
                      <span className="block h-full rounded-full bg-amber" style={{ width: `${pct}%` }} />
                    </span>
                    <span className="w-10 shrink-0 text-right">{count}</span>
                  </div>
                );
              })}
            </div>
          )}
          <p className="mt-3 text-xs text-muted">
            Số liệu tính từ giao dịch thật trên StudyBooks. Tỉ lệ hoàn tất là số đơn hoàn tất
            trên tổng số đơn đã được duyệt mà thành viên tham gia.
          </p>
        </div>
      )}

      <h2 className="mt-8 text-lg font-semibold text-petrol">Tin đang bán, đổi, tặng</h2>
      {listings.length === 0 ? (
        <p className="mt-3 text-sm text-muted">Người bán này hiện không có tin nào đang sẵn có.</p>
      ) : (
        <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {listings.map((l) => (
            <article key={l.id} className="card flex h-full min-w-0 flex-col break-words p-5">
              <ListingCover url={l.coverImageUrl} illustration={l.coverIsIllustration} title={l.title} />
              <p className="line-clamp-1 text-xs font-bold uppercase tracking-[0.12em] text-muted">
                {l.courseCodes.join(' · ')}
              </p>
              <h3 title={l.title} className="mt-2 line-clamp-2 text-[17px] font-semibold leading-snug text-ink">
                <Link href={`/listing/${l.id}`} className="hover:underline">{l.title}</Link>
              </h3>
              <p className="mt-1 line-clamp-1 min-h-5 text-sm text-muted">{l.author ?? ''}</p>
              <div className="mt-auto pt-3">
                <p className="text-xl font-extrabold text-petrol">
                  {l.type === 'GIFT' ? 'Tặng miễn phí' : l.type === 'EXCHANGE' ? 'Đổi sách' : formatVnd(l.priceVnd)}
                </p>
                <p className="mt-1 line-clamp-1 text-sm text-muted">
                  {TYPE_LABELS[l.type] ?? l.type} · Tình trạng: {GRADE_LABELS[l.conditionGrade] ?? l.conditionGrade}
                </p>
              </div>
            </article>
          ))}
        </div>
      )}

      <h2 className="mt-8 text-lg font-semibold text-petrol">
        Đánh giá từ đối tác{trust ? ` (${trust.reviewsTotal})` : ''}
      </h2>
      <SellerReviews sellerId={seller.id} initial={reviews ?? []}
        total={trust?.reviewsTotal ?? reviews?.length ?? 0} />
    </section>
  );
}
