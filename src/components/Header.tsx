'use client';

import Link from 'next/link';
import { useAuth } from '@/lib/auth';
import NotificationBell from './NotificationBell';

export default function Header() {
  const { user } = useAuth();
  return (
    <header className="sticky top-0 z-20 border-b-[3px] border-amber bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1240px] flex-col items-center justify-between gap-3 px-4 py-3 sm:flex-row sm:px-6 sm:py-4">
        <Link href="/" className="text-2xl font-extrabold tracking-tight text-petrol">
          Study<span className="text-amber-deep">Books</span>
        </Link>
        <nav className="flex w-full min-w-0 flex-wrap items-center justify-between gap-2 whitespace-nowrap text-[13px] font-semibold text-nav sm:w-auto sm:gap-5 sm:text-sm">
          <Link href="/" className="hover:text-petrol">Trang Chủ</Link>
          <Link href="/search" className="hover:text-petrol">Tìm sách</Link>
          <Link href="/sell" className="hover:text-petrol">Đăng tin</Link>
          <Link href="/honor" className="hover:text-petrol">Vinh danh</Link>
          {user?.role === 'ADMIN' && (
            <Link href="/admin" className="hover:text-petrol">Quản trị</Link>
          )}
          {user && <NotificationBell key={user.id} />}
          <Link href="/account" className="truncate hover:text-petrol">
            {user ? user.displayName : 'Tài khoản'}
          </Link>
        </nav>
      </div>
    </header>
  );
}
