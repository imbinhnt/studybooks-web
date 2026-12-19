import './globals.css';
import Header from '@/components/Header';
import { AuthProvider } from "@/lib/auth";
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'StudyBooks — Chợ giáo trình cũ theo môn học',
  description: 'Sinh viên HCMUE trao đổi và mua bán giáo trình, sách cũ theo đúng môn học và ấn bản.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body>
        <AuthProvider>
        <Header />
        <main className="mx-auto w-full max-w-[1240px] px-4 py-8 sm:px-6">{children}</main>
        <footer className="mt-16 border-t-[3px] border-amber bg-petrol-deep py-8 text-center text-sm text-[#D6E6EE]">
          StudyBooks — Đề tài 12 COMP1084 · Thí điểm Khoa CNTT HCMUE · Nền tảng không thu phí, không giữ tiền của sinh viên
        </footer>
        </AuthProvider>
      </body>
    </html>
  );
}
