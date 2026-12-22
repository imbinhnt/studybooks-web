'use client';

import { useState } from 'react';

export default function TrustedBadge() {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-flex">
      <button
        type="button"
        aria-expanded={open}
        aria-label="Giải thích huy hiệu thành viên uy tín"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1 rounded-full bg-mint-bg px-2 py-0.5 text-xs font-bold text-petrol"
      >
        <span aria-hidden="true">✓</span> Uy tín
      </button>
      {open && (
        <span
          role="tooltip"
          className="fixed inset-x-4 bottom-4 z-50 w-auto sm:absolute sm:inset-x-auto sm:bottom-auto sm:left-0 sm:top-full sm:mt-1 sm:w-64 rounded-xl border border-cardline bg-white p-3 text-left text-xs font-normal leading-relaxed text-ink shadow-lg"
        >
          Thành viên uy tín: tối thiểu 5 giao dịch hoàn tất hai phía (lặp lại với cùng
          một đối tác tính tối đa 2 lần), điểm đánh giá từ 4,5 sao với tối thiểu 3 đánh
          giá, tỉ lệ hoàn tất từ 70% đơn đã duyệt và không có tranh chấp đang mở.
        </span>
      )}
    </span>
  );
}
