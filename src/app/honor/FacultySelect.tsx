'use client';

import { useRouter } from 'next/navigation';

export default function FacultySelect({ faculties, value }: {
  faculties: string[]; value: string;
}) {
  const router = useRouter();
  return (
    <select id="faculty" aria-label="Lọc theo khoa" value={value}
      onChange={(e) => {
        const v = e.target.value;
        router.push(v ? `/honor?faculty=${encodeURIComponent(v)}` : '/honor');
      }}
      className="min-w-0 h-11 flex-1 rounded-[10px] border border-cardline bg-white px-3 text-[15px] sm:flex-none">
      <option value="">Tất cả các khoa</option>
      {faculties.map((f) => (
        <option key={f} value={f}>{f}</option>
      ))}
    </select>
  );
}
