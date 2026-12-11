# StudyBooks Web

Frontend của StudyBooks — website C2C trao đổi và mua bán giáo trình, sách cũ cho sinh viên
theo đúng môn học và ấn bản. Đề tài 12, học phần Thương mại điện tử (COMP1084),
thí điểm tại Khoa CNTT HCMUE.

## Công nghệ

- Next.js 15 (React 19 + TypeScript)
- Tailwind CSS 3
- Font Be Vietnam Pro (tự host, chạy offline khi demo)

## Chạy môi trường phát triển

```bash
npm install
cp .env.example .env.local
npm run dev
```

Mở http://localhost:3000. Backend tương ứng: studybooks-api.

## Quy ước commit

Commit theo Conventional Commits:
`feat:`, `fix:`, `docs:`, `style:`, `refactor:`, `test:`, `chore:` — mô tả ngắn gọn, rõ ràng.
Mọi commit đều được duyệt trước khi push.
