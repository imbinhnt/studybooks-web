'use client';

import Link from 'next/link';
import { useAuth } from '@/lib/auth';
import NotificationBell from './NotificationBell';

export default function Header() {
  const { user } = useAuth();
  const initials = user
    ? user.displayName.trim().split(/\s+/).slice(-2)
        .map((part) => part.charAt(0).toUpperCase()).join('')
    : '';
  return (
    <header className="sticky top-0 z-20 border-b-[3px] border-amber bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1240px] flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-6 sm:py-4">
        <div className="flex items-center justify-between gap-3">
          <Link href="/" className="shrink-0 text-2xl font-extrabold tracking-tight text-petrol">
            Study<span className="text-amber-deep">Books</span>
          </Link>
          <span className="flex items-center gap-3 sm:hidden">
            {user?.role === 'ADMIN' && (
              <Link href="/admin" className="text-[13px] font-semibold text-nav hover:text-petrol">
                Quản trị
              </Link>
            )}
            {user && <NotificationBell key={user.id} />}
            <Link href="/account" aria-label={user ? `Tài khoản ${user.displayName}` : 'Tài khoản'}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-petrol text-xs font-extrabold text-white">
              {user ? initials : 'TK'}
            </Link>
          </span>
        </div>
        <nav className="flex w-full min-w-0 items-center justify-between gap-2 whitespace-nowrap text-[13px] font-semibold text-nav sm:w-auto sm:justify-end sm:gap-5 sm:text-sm">
          <Link href="/" className="hover:text-petrol">Trang chủ</Link>
          <Link href="/search" className="hover:text-petrol">Tìm sách</Link>
          <Link href="/sell" className="hover:text-petrol">Đăng tin</Link>
          <Link href="/honor" className="hover:text-petrol">Cộng đồng</Link>
          {user?.role === 'ADMIN' && (
            <Link href="/admin" className="hidden hover:text-petrol sm:inline">Quản trị</Link>
          )}
          {user && (
            <span className="hidden sm:inline-flex">
              <NotificationBell key={user.id} />
            </span>
          )}
          <Link href="/account" className="hidden max-w-40 truncate hover:text-petrol sm:inline">
            {user ? user.displayName : 'Tài khoản'}
          </Link>
        </nav>
      </div>
    </header>
  );
}
