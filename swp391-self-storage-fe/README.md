# SWP391 — Self Storage (Frontend)

Repository Frontend (React 19 + Vite + Tailwind CSS) tách từ monorepo `swp391-self-storage-main`. Phần Backend nằm ở repository riêng (`swp391-self-storage-be`).

## Yêu cầu

- Node.js 22.12+ cùng `npm`.
- Backend API đang chạy (mặc định `http://localhost:51283`).

## Cài đặt & chạy local

1. Tạo file `.env.local` từ mẫu:

```powershell
Copy-Item .env.example .env.local
```

Kiểm tra biến `VITE_API_URL` trong `.env.local` (mặc định `http://localhost:51283/api`).

2. Cài dependencies và chạy dev server (cổng `5173` để khớp cấu hình CORS mặc định ở Backend):

```powershell
npm ci
npm run dev -- --host localhost --port 5173 --strictPort
```

Mở trình duyệt tại `http://localhost:5173`.

## Kiểm tra & Build

- Lint: `npm run lint`
- Build production: `npm run build`
- Deploy Vercel: đã có sẵn `vercel.json` ở thư mục gốc cho SPA routing. Cần cấu hình biến môi trường `VITE_API_URL` trỏ về URL Backend đã deploy.
