import type { Metadata } from 'next';
import Link from 'next/link';
import { API_BASE } from '@/lib/api';
import { CHECKLIST, GRADE_LABELS, LISTING_STATUS_LABELS, TYPE_LABELS, formatVnd } from '@/lib/listings';
import OrderActions from '@/components/OrderActions';

interface SellerSummary {
  id: number; displayName: string; universityCode: string | null; universityName: string | null;
  ratingAverage?: number | null; ratingCount: number;
}

interface ListingDetail {
  id: number; type: string; title: string; author: string | null; isbn: string | null;
  priceVnd: number; conditionGrade: string; originality: string;
  acceptCash: boolean; acceptTransfer: boolean; campusArea: string | null;
  note: string; status: string;
  courses: { code: string; name: string; typicalSemester: number | null; universityCode: string | null; universityName: string | null }[];
  conditionItems: { itemCode: string; valueCode: string }[];
  seller: SellerSummary; createdAt: string;
  images?: { id: number; url: string; sortOrder: number; illustration: boolean }[];
  sellerReviews?: Review[];
}

interface Review {
  id: number; stars: number; comment: string | null; raterName: string;
  createdAt: string; imageUrls: string[];
}

const ORIGINALITY_LABELS: Record<string, string> = { ORIGINAL: 'Bản gốc', PHOTO: 'Bản photo' };

async function fetchListing(id: string): Promise<ListingDetail | null> {
  try {
    const res = await fetch(`${API_BASE}/listings/${id}`, { cache: 'no-store' });
    if (!res.ok) return null;
    return (await res.json()).data ?? null;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const listing = await fetchListing(id);
  if (!listing) return { title: 'Tin không tồn tại | StudyBooks' };
  const title = `${listing.title} | StudyBooks`;
  const description = `${TYPE_LABELS[listing.type] ?? listing.type} giáo trình cũ: ${listing.title}`
    + `${listing.author ? ` của ${listing.author}` : ''}, tình trạng ${GRADE_LABELS[listing.conditionGrade] ?? listing.conditionGrade}, giao nhận trực tiếp trong trường.`;
  return { title, description, openGraph: { title, description, type: 'website' } };
}

function ratingText(seller: SellerSummary): string {
  return seller.ratingCount > 0 && seller.ratingAverage != null
    ? `★ ${seller.ratingAverage.toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} (${seller.ratingCount} đánh giá)`
    : 'Chưa có đánh giá';
}

export default async function ListingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const listing = await fetchListing(id);
  if (!listing) {
    return (
      <section className="card mx-auto max-w-2xl p-8 text-center">
        <h1 className="text-xl font-bold text-petrol">Tin không tồn tại hoặc đã bị ẩn</h1>
        <p className="mt-2 text-sm text-muted">Tin bạn mở có thể đã được gỡ, bị ẩn chờ duyệt, hoặc đường dẫn không đúng.</p>
        <Link href="/search" className="mt-4 inline-block rounded-full bg-amber px-5 py-2 font-bold text-petrol-deep">Tìm sách khác</Link>
      </section>
    );
  }
  const checklist = CHECKLIST.map((item) => {
    const found = listing.conditionItems.find((i) => i.itemCode === item.itemCode);
    const option = item.options.find((o) => o.value === found?.valueCode);
    return { label: item.label, value: option?.label ?? found?.valueCode ?? 'Chưa khai báo' };
  });
  const payment = [listing.acceptCash && 'Tiền mặt khi gặp', listing.acceptTransfer && 'Chuyển khoản']
    .filter(Boolean).join(' · ');
  return (
    <article className="mx-auto max-w-3xl">
      <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted">
        {listing.courses.map((c) => (
          <span key={c.code} className="mr-3">
            {c.universityCode ? (
              <Link href={`/${c.universityCode.toLowerCase()}/course/${c.code}`} className="hover:underline">
                {c.code} · {c.name}
              </Link>
            ) : `${c.code} · ${c.name}`}
            {c.typicalSemester ? ` · thường học ở học kỳ ${c.typicalSemester}` : ''}
            {c.universityName ? ` · ${c.universityName}` : ''}
          </span>
        ))}
      </p>
      <h1 className="mt-2 break-words text-2xl font-extrabold leading-tight text-petrol">{listing.title}</h1>
      <p className="mt-1 text-sm text-muted">
        {listing.author ?? ''}{listing.isbn ? ` · ISBN ${listing.isbn}` : ''}
      </p>
      {listing.images && listing.images.length > 0 && (
        <section aria-label="Ảnh sách" className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {listing.images.map((image, index) => (
            <figure key={image.id} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image.url} alt={index === 0 ? `Ảnh bìa ${listing.title}` : `Ảnh sách ${index + 1}`}
                className="aspect-[4/3] w-full rounded-xl object-cover" />
              {image.illustration && (
                <figcaption className="absolute bottom-2 left-2 rounded-full bg-petrol-deep/85 px-2.5 py-1 text-[11px] font-semibold text-white">
                  Ảnh minh họa
                </figcaption>
              )}
            </figure>
          ))}
        </section>
      )}
      <div className="card mt-5 p-5">
        <p className="text-2xl font-extrabold text-petrol">
          {listing.type === 'GIFT' ? 'Tặng miễn phí' : listing.type === 'EXCHANGE' ? 'Đổi sách' : formatVnd(listing.priceVnd)}
        </p>
        <p className="mt-1 text-sm text-muted">
          {TYPE_LABELS[listing.type] ?? listing.type} · {ORIGINALITY_LABELS[listing.originality] ?? listing.originality}
          {' · '}Tình trạng: {GRADE_LABELS[listing.conditionGrade] ?? listing.conditionGrade}
          {' · '}{LISTING_STATUS_LABELS[listing.status] ?? listing.status}
        </p>
        {payment && <p className="mt-1 text-sm text-muted">Hình thức nhận tiền: {payment}</p>}
        {listing.campusArea && <p className="mt-1 text-sm text-muted">Khu vực giao nhận: {listing.campusArea}</p>}
        {listing.status === 'AVAILABLE' ? (
          <OrderActions listingId={listing.id} type={listing.type} />
        ) : (
          <p role="status" className="mt-4 rounded-xl bg-amber-soft p-3 text-sm text-ink">
            Tin này hiện không nhận yêu cầu mới ({(LISTING_STATUS_LABELS[listing.status] ?? listing.status).toLowerCase()}).
          </p>
        )}
      </div>

      <section className="card mt-5 p-5">
        <h2 className="font-bold text-petrol">Mô tả của chủ tin</h2>
        <p className="mt-2 whitespace-pre-wrap break-words text-sm text-ink">
          {listing.note?.trim() ? listing.note : 'Chủ tin chưa viết mô tả thêm.'}
        </p>
        <h2 className="mt-5 font-bold text-petrol">Checklist tình trạng</h2>
        <dl className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
          {checklist.map((row) => (
            <div key={row.label} className="flex justify-between gap-3 rounded-xl bg-mint-bg px-3 py-2">
              <dt className="text-muted">{row.label}</dt>
              <dd className="font-semibold text-ink">{row.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="card mt-5 p-5">
        <h2 className="font-bold text-petrol">Chủ tin</h2>
        <p className="mt-2 text-sm text-ink">
          <Link href={`/seller/${listing.seller.id}`} className="font-semibold text-teal hover:underline">
            {listing.seller.displayName}
          </Link>
          {listing.seller.universityName ? ` · ${listing.seller.universityName}` : ''}
        </p>
        <p className="mt-1 text-sm text-muted">Đánh giá: {ratingText(listing.seller)}</p>
        <p className="mt-2 text-xs text-muted">
          Thông tin liên hệ chỉ mở cho đối tác sau khi yêu cầu giao dịch được chấp nhận.
        </p>
        {listing.sellerReviews && listing.sellerReviews.length > 0 && (
          <>
            <h3 className="mt-5 font-bold text-petrol">Đánh giá gần đây về chủ tin</h3>
            <ul className="mt-2 space-y-3">
              {listing.sellerReviews.map((review) => (
                <li key={review.id} className="rounded-xl bg-mint-bg px-4 py-3 text-sm text-ink">
                  <span className="font-bold text-amber-deep">{'★'.repeat(review.stars)}{'☆'.repeat(5 - review.stars)}</span>
                  {' '}{review.raterName}
                  {review.comment && <span className="mt-1 block">“{review.comment}”</span>}
                  {review.imageUrls.length > 0 && (
                    <span className="mt-2 flex flex-wrap gap-2">
                      {review.imageUrls.map((url) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img key={url} src={url} alt="Ảnh đánh giá" loading="lazy"
                          className="aspect-[4/3] w-20 rounded-lg object-cover" />
                      ))}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </article>
  );
}
