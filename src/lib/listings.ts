import { API_BASE } from './api';

export type Book = { id: number; title: string; author: string | null; publisher: string | null; editionYear: number | null };

export type ListingImage = { id: number; url: string; sortOrder: number; illustration: boolean };

export type Listing = {
  id: number;
  book: Book | null;
  type: string;
  title: string;
  author: string | null;
  isbn: string | null;
  priceVnd: number;
  conditionGrade: string;
  originality: string;
  acceptCash: boolean;
  acceptTransfer: boolean;
  campusArea: string | null;
  note: string;
  status: string;
  sellerName: string;
  sellerEmailVerified: boolean;
  courseCodes: string[];
  conditionItems: { itemCode: string; valueCode: string }[];
  createdAt: string;
  expiresAt: string;
  images?: ListingImage[];
};

export const GRADE_LABELS: Record<string, string> = {
  LIKE_NEW: 'Như mới',
  GOOD: 'Tốt',
  FAIR: 'Trung bình',
  WORN: 'Cũ',
};

export const TYPE_LABELS: Record<string, string> = {
  SELL: 'Bán',
  EXCHANGE: 'Đổi',
  GIFT: 'Tặng',
};

export const MATCH_REASON_LABELS: Record<string, string> = {
  COURSE_CODE: 'Khớp mã môn',
  COURSE_NAME: 'Khớp tên môn',
  TITLE: 'Khớp tên sách',
  AUTHOR: 'Khớp tác giả',
  COURSE: 'Cùng môn học',
};

export const LISTING_STATUS_LABELS: Record<string, string> = {
  AVAILABLE: 'Đang trống',
  IN_TRANSACTION: 'Đang giao dịch',
  COMPLETED: 'Đã hoàn tất',
  REMOVED: 'Đã gỡ',
  HIDDEN_PENDING_REVIEW: 'Tạm ẩn chờ duyệt',
  WITHDRAWN: 'Đã rút',
  EXPIRED: 'Hết hạn đăng',
};

export const ORDER_STATUS_LABELS: Record<string, string> = {
  REQUESTED: 'Chờ người bán chấp nhận',
  SUSPENDED: 'Tạm treo (sách đang trong giao dịch đổi)',
  ACCEPTED: 'Đã chấp nhận',
  REJECTED: 'Đã bị từ chối',
  AWAITING_PAYMENT: 'Chờ thanh toán',
  BUYER_REPORTED_PAID: 'Người mua đã báo trả, chờ xác nhận',
  SELLER_CONFIRMED_RECEIVED: 'Người bán đã xác nhận nhận tiền',
  AWAITING_HANDOVER: 'Chờ giao nhận',
  COMPLETED: 'Hoàn tất',
  EXPIRED: 'Hết hạn',
  CANCELLED: 'Đã hủy',
  DISPUTED: 'Đang tranh chấp',
};

export const CHECKLIST: { itemCode: string; label: string; options: { value: string; label: string }[] }[] = [
  { itemCode: 'cover', label: 'Bìa sách', options: [
    { value: 'like_new', label: 'Như mới' }, { value: 'good', label: 'Tốt' },
    { value: 'worn', label: 'Sờn góc' }, { value: 'damaged', label: 'Rách/hỏng' }] },
  { itemCode: 'spine', label: 'Gáy sách', options: [
    { value: 'firm', label: 'Chắc chắn' }, { value: 'loose', label: 'Lỏng nhẹ' }, { value: 'broken', label: 'Bung gáy' }] },
  { itemCode: 'pages', label: 'Trang sách', options: [
    { value: 'clean', label: 'Sạch, đủ trang' }, { value: 'yellowed', label: 'Ngả vàng' }, { value: 'missing', label: 'Thiếu trang' }] },
  { itemCode: 'handwriting', label: 'Ghi chú/highlight', options: [
    { value: 'none', label: 'Không có' }, { value: 'few', label: 'Ít' }, { value: 'many', label: 'Nhiều' }] },
];

export async function fetchCourseBooks(courseCode: string): Promise<Book[]> {
  const res = await fetch(`${API_BASE}/courses/${courseCode}/books`);
  if (!res.ok) throw new Error('Không tải được sách của môn');
  return (await res.json()).data;
}

export async function fetchMyListings(accessToken: string): Promise<Listing[]> {
  const res = await fetch(`${API_BASE}/me/listings?size=50`, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (!res.ok) throw new Error('Không tải được tin của bạn');
  return (await res.json()).data;
}

export async function createListing(accessToken: string, payload: unknown): Promise<Listing> {
  const res = await fetch(`${API_BASE}/listings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.error?.message ?? 'Đăng tin thất bại');
  }
  return (await res.json()).data;
}

export function formatVnd(value: number): string {
  return value.toLocaleString('vi-VN') + 'đ';
}
