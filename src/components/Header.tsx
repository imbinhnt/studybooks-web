'use client';

import Link from 'next/link';
import { useAuth } from '@/lib/auth';

export default function Header() {
  const { user } = useAuth();
  return (
    <header className="sticky top-0 z-20 border-b-[3px] border-amber bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1240px] items-center justify-between px-4 py-4 sm:px-6">
        <Link href="/" className="text-2xl font-extrabold tracking-tight text-petrol">
          Study<span className="text-amber-deep">Books</span>
        </Link>
        <nav className="flex items-center gap-5 text-sm font-semibold text-nav">
          <Link href="/" className="hover:text-petrol">Trang Chủ</Link>
          <Link href="/search" className="hover:text-petrol">Tìm sách</Link>
          <Link href="/sell" className="hover:text-petrol">Đăng tin</Link>
          <Link href="/account" className="hover:text-petrol">
            {user ? user.displayName : 'Tài khoản'}
          </Link>
        </nav>
      </div>
      {user && !user.emailVerified && (
        <div className="border-t border-amber/30 bg-amber-soft px-4 py-2 text-center text-sm text-petrol">
          Xác minh email trường để đăng tin và đặt mua sách.{' '}
          <Link href={`/verify-email?email=${encodeURIComponent(user.email)}`} className="font-bold underline">Xác minh ngay</Link>
        </div>
      )}
    </header>
  );
}
