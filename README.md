<p align="center">
  <img src="apps/web/public/incom-logo.png" alt="Incom Internal Chat Agent" width="88" />
</p>

<h1 align="center">Incom Internal Chat Agent</h1>

<p align="center">
  <b>Nền tảng không gian làm việc nội bộ kết hợp nhân sự &amp; đội ngũ AI Agent của Công ty Cổ phần INCOM Sài Gòn.</b>
</p>

<p align="center">
  <img src="docs/media/incom-overview.png" alt="Tổng quan hệ thống Incom Internal Chat Agent" width="100%" />
</p>

## Tổng quan

**Incom Internal Chat Agent** là hệ thống chat, quản lý tri thức (Wiki), quản lý công việc (Issues/Tasks) và điều phối AI Agent tự chủ hoàn toàn trên hạ tầng nội bộ của **INCOM Sài Gòn**.

Các AI Agent tham gia trực tiếp vào kênh trao đổi theo vai trò, quyền hạn và ngân sách riêng — đọc hiểu tài liệu nghiệp vụ, đối chiếu codebase thật, kiểm thử giao diện, hỗ trợ giải đáp cho Kinh doanh/BD và theo dõi thị trường Zalo Mini App.

## Tác giả triển khai &amp; Vận hành

Dự án được **Nguyễn Tiến Chính (`Ares` / `@tienchinh21`)** trực tiếp nghiên cứu, tùy biến, triển khai và vận hành độc lập cho hệ thống nội bộ **INCOM Sài Gòn**:

- **Hạ tầng &amp; Tự host:** Đóng gói Docker image (`linux/amd64`), thiết lập server chạy production, cấu hình runner riêng kết nối môi trường làm việc thực tế (GitLab, Google Workspace, Lark, SearXNG).
- **Việt hóa &amp; Nhận diện thương hiệu:** Xây dựng quy trình dịch và cập nhật toàn bộ giao diện Tiếng Việt (`packages/i18n`), tùy biến logo 1:1 và hệ thống màu chủ đạo đỏ Incom (Light &amp; Dark mode).
- **Thiết kế &amp; Huấn luyện đội ngũ AI Agent:** Xây dựng chuẩn Wiki 2 lớp (Kinh doanh &amp; Kỹ thuật), phân quyền truy cập, kỹ năng (`skills`), quy tắc chống suy diễn và lịch quét tự động (`routines`).

## Đội ngũ AI Agent nội bộ

| Agent | Vai trò | Môi trường | Phạm vi chính |
| --- | --- | --- | --- |
| `@dev-community` | Developer · Core Community | Server riêng (VPS) | Đọc yêu cầu, xử lý code `member-community`, build, mở MR lên GitLab |
| `@ban-giao` | Verify &amp; Đồng bộ Wiki | Server riêng (VPS) | Kiểm tra gói bàn giao BA đối chiếu codebase thực tế &amp; cập nhật Wiki |
| `@qa` | Kiểm thử · Core Community | Máy kiểm thử riêng | Kiểm thử chéo tính năng, đối chiếu DB &amp; chụp bằng chứng giao diện |
| `@sanpham` | Hỏi đáp giải pháp | Cloud | Giải đáp nhanh nghiệp vụ sản phẩm cho đội Kinh doanh/BD từ Wiki đã xác nhận |
| `@radar` | Theo dõi Zalo &amp; Thị trường | Cloud | Quét định kỳ chính sách Zalo Mini App/OA &amp; phân tích tác động địa bàn TP.HCM |

## Chạy phát triển ở Local

Yêu cầu: **Bun** (theo `packageManager` trong `package.json`) và **PostgreSQL 15+** (có `pgvector`).

```sh
bun install
cp .env.example .env
bun run dev
```

- Server API &amp; WebSocket chạy tại `http://localhost:3000`
- Web UI (Vite) chạy tại `http://localhost:5173`

## Triển khai Production (Docker)

```sh
docker compose pull agentes && docker compose up -d agentes
```

## Bản quyền &amp; Ghi nhận nguồn gốc

- Hệ thống được phát triển và tùy biến dựa trên mã nguồn mở **agentes.chat** (**Based on agentes.chat by AGENTESCHAT, LLC**, giấy phép [GNU AGPL-3.0-only](LICENSE)).
- Các thông báo bản quyền, điều khoản ghi công và giấy phép thành phần bên thứ ba được giữ nguyên tại [LICENSE](LICENSE), [NOTICE](NOTICE) và [TRADEMARKS.md](TRADEMARKS.md).
