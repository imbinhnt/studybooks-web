import type { Metadata } from 'next';
import Link from 'next/link';
import { API_BASE } from '@/lib/api';
import { GRADE_LABELS, TYPE_LABELS, formatVnd } from '@/lib/listings';
import ListingCover from '@/components/ListingCover';

interface SellerProfile {
  seller: {
    id: number; displayName: string; universityCode: string | null; universityName: string | null;
    ratingAverage?: number | null; ratingCount: number;
  };
  listings: {
    id: number; type: string; title: string; author: string | null; priceVnd: number;
    conditionGrade: string; originality: string; courseCodes: string[]; createdAt: string;
    coverImageUrl: string | null; coverIsIllustration: boolean;
  }[];
  reviews?: {
    id: number; stars: number; comment: string | null; raterName: string;
    createdAt: string; imageUrls: string[];
  }[];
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
  const { seller, listings, reviews } = profile;
  return (
    <section>
      <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted">Hồ sơ người bán</p>
      <h1 className="mt-1 break-words text-2xl font-extrabold text-petrol">{seller.displayName}</h1>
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

      <h2 className="mt-8 text-lg font-semibold text-petrol">Đánh giá gần đây</h2>
      {!reviews || reviews.length === 0 ? (
        <p className="mt-3 text-sm text-muted">Chưa có đánh giá nào.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {reviews.map((review) => (
            <li key={review.id} className="card p-4 text-sm text-ink">
              <span className="font-bold text-amber-deep">{'★'.repeat(review.stars)}{'☆'.repeat(5 - review.stars)}</span>
              {' '}{review.raterName}
              <span className="text-muted"> · {new Date(review.createdAt).toLocaleDateString('vi-VN')}</span>
              {review.comment && <p className="mt-1">“{review.comment}”</p>}
              {review.imageUrls.length > 0 && (
                <span className="mt-2 flex flex-wrap gap-2">
                  {review.imageUrls.map((url) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={url} src={url} alt="Ảnh đánh giá" loading="lazy"
                      className="aspect-[4/3] w-24 rounded-lg object-cover" />
                  ))}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
