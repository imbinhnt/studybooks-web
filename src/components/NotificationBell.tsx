'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';

type Notification = {
  id: number;
  type: string;
  orderId: number;
  listingId: number;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
};

const TYPE_LABELS: Record<string, string> = {
  ORDER_REQUESTED: 'Yêu cầu mới',
  ORDER_ACCEPTED: 'Yêu cầu được duyệt',
  ORDER_REJECTED: 'Yêu cầu bị từ chối',
  ORDER_COMPLETED: 'Giao dịch hoàn tất',
  ORDER_CANCELLED: 'Đơn đã hủy',
  WANT_MATCH: 'Sách khớp nhu cầu',
  WANT_DEMAND: 'Có người đang tìm sách',
  WANT_PROPOSAL: 'Đề xuất cho nhu cầu của bạn',
};

export default function NotificationBell() {
  const { user, accessToken } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notification[]>([]);
  const [unread, setUnread] = useState(0);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!accessToken) return;
    try {
      const res = await fetch('/api/v1/me/notifications?size=10', {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('Không tải được thông báo');
      const body = await res.json();
      setItems(body.data);
      setUnread(body.meta.unreadCount);
      setError('');
    } catch {
      setError('Không tải được thông báo');
    }
  }, [accessToken]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 15000);
    return () => window.clearInterval(timer);
  }, [load]);

  if (!user || !accessToken) return null;

  async function openItem(item: Notification) {
    if (!item.read) {
      const res = await fetch(`/api/v1/me/notifications/${item.id}/read`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (res.ok) {
        const body = await res.json();
        setUnread(body.meta.unreadCount);
        setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, read: true } : n)));
      }
    }
    setOpen(false);
    // Thong bao khop nhu cau mo dung tin; thong bao don mo trang tai khoan.
    if ((item.type === 'WANT_MATCH' || item.type === 'WANT_DEMAND') && item.listingId > 0) {
      router.push(`/listing/${item.listingId}`);
    } else {
      router.push('/account');
    }
  }

  async function readAll() {
    const res = await fetch('/api/v1/me/notifications/read-all', {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (res.ok) {
      setUnread(0);
      setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    }
  }

  return (
    <span className="relative inline-flex">
      <button
        type="button"
        aria-label={unread > 0 ? `Thông báo, ${unread} chưa đọc` : 'Thông báo'}
        aria-expanded={open}
        onClick={() => {
          setOpen((v) => !v);
          if (!open) void load();
        }}
        className="relative inline-flex items-center justify-center rounded-full p-1.5 text-nav hover:text-petrol"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
             strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 min-w-[18px] rounded-full bg-red-600 px-1 text-center text-[11px] font-bold leading-[18px] text-white">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {open && (
        <>
          <button type="button" aria-label="Đóng thông báo" onClick={() => setOpen(false)}
                  className="fixed inset-0 z-20 cursor-default" />
          <span className="fixed inset-x-4 top-[7.5rem] z-30 block max-h-[70vh] sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[22rem] overflow-y-auto whitespace-normal rounded-xl border border-cardline bg-white text-left shadow-card">
            <span className="flex items-center justify-between gap-2 border-b border-cardline px-4 py-3">
              <span className="font-bold text-petrol">Thông báo</span>
              {unread > 0 && (
                <button type="button" onClick={() => void readAll()}
                        className="text-sm font-semibold text-teal hover:text-petrol">
                  Đọc tất cả
                </button>
              )}
            </span>
            {error && <span className="block px-4 py-3 text-sm font-medium text-red-700">{error}</span>}
            {!error && items.length === 0 && (
              <span className="block px-4 py-6 text-center text-sm text-muted">Chưa có thông báo nào.</span>
            )}
            {items.map((item) => (
              <button key={item.id} type="button" onClick={() => void openItem(item)}
                      className={`block w-full border-b border-cardline px-4 py-3 text-left last:border-b-0 hover:bg-pagebg ${
                        item.read ? 'text-muted' : 'bg-mint-bg text-ink'
                      }`}>
                <span className="flex items-start gap-2">
                  {!item.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-teal" aria-hidden="true" />}
                  <span className="min-w-0 [overflow-wrap:anywhere]">
                    <span className={`block text-sm ${item.read ? '' : 'font-bold'}`}>
                      {TYPE_LABELS[item.type] ?? item.type} · {item.title}
                    </span>
                    <span className="mt-0.5 block text-sm">{item.message}</span>
                    <span className="mt-0.5 block text-xs text-muted">
                      {new Date(item.createdAt).toLocaleString('vi-VN')}
                    </span>
                  </span>
                </span>
              </button>
            ))}
          </span>
        </>
      )}
    </span>
  );
}
