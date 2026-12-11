import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'StudyBooks — Chợ giáo trình cũ theo môn học',
  description: 'Sinh viên HCMUE trao đổi và mua bán giáo trình, sách cũ theo đúng môn học và ấn bản.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
