'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function HomeSearch() {
  const router = useRouter();
  const [q, setQ] = useState('');
  return (
    <form
      className="mt-6 flex max-w-xl gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        router.push(q.trim() ? `/search?q=${encodeURIComponent(q.trim())}` : '/search');
      }}
    >
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Tìm sách theo tên môn, mã môn hoặc tên sách…"
        className="w-full rounded-xl border border-white/30 bg-white px-4 py-3 text-[15px] text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-amber"
      />
      <button
        type="submit"
        className="shrink-0 rounded-xl bg-amber px-5 py-3 font-semibold text-petrol-deep transition hover:brightness-105"
      >
        Tìm sách
      </button>
    </form>
  );
}
