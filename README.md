# QR Code Attendance Management System

Một hệ thống điểm danh hiện đại, tiện lợi sử dụng mã QR Code được phát triển với mô hình Full-stack (Spring Boot + React). Hệ thống giúp tự động hóa quá trình điểm danh trong lớp học, cho phép Giảng viên tạo phiên điểm danh bằng mã QR và Sinh viên dùng điện thoại để quét mã nhằm xác nhận sự có mặt một cách nhanh chóng, chính xác.

## 🌟 Tính Năng Nổi Bật

- **Quản lý phân quyền (Role-based Access):** Hỗ trợ 3 vai trò: Quản trị viên (ADMIN), Giảng viên (LECTURER), và Sinh viên (STUDENT).
- **Điểm danh bằng QR Code:** Giảng viên tạo phiên điểm danh với một mã QR động. Sinh viên quét mã QR trên màn hình thông qua camera để ghi nhận có mặt.
- **Bảo mật & Chống gian lận:** Mã QR có thời hạn (có thể cấu hình) và hệ thống chống điểm danh hộ hoặc điểm danh trùng lặp.
- **Thống kê & Báo cáo:** Cung cấp Dashboard thống kê cho Giảng viên xem được tỷ lệ chuyên cần của từng lớp học. Sinh viên cũng có thể xem lịch sử điểm danh cá nhân của mình.
- **Giao diện hiện đại:** Giao diện Dark mode sang trọng với hiệu ứng Glassmorphism.

## 🛠️ Công Nghệ Sử Dụng

### Backend
- **Java 17 & Spring Boot 3.2.5**
- **Spring Security & JWT** (Bảo mật và xác thực người dùng)
- **Spring Data JPA & Hibernate** (ORM)
- **PostgreSQL** (Cơ sở dữ liệu chính)
- **ZXing** (Tạo hình ảnh mã QR)
- **Maven** (Quản lý thư viện)

### Frontend
- **React 18 & TypeScript**
- **Vite** (Build tool siêu tốc)
- **Tailwind CSS v3** (Utility-first CSS framework)
- **Axios** (Gọi API)
- **html5-qrcode** (Quét mã QR bằng camera)
- **qrcode.react** (Hiển thị mã QR)

---

## 📋 Yêu Cầu Cài Đặt (Prerequisites)

Trước khi chạy dự án, hãy đảm bảo máy tính của bạn đã cài đặt sẵn các phần mềm sau:
1. **Java Development Kit (JDK) 17** trở lên
2. **Node.js 20** trở lên và npm
3. **Maven** (có thể dùng maven wrapper tích hợp sẵn trong Spring Boot)
4. **PostgreSQL 15** trở lên

---

## 🚀 Hướng Dẫn Cài Đặt và Chạy Dự Án

> 💡 **Cách nhanh nhất:** dùng **Docker** — chạy toàn bộ hệ thống chỉ bằng 1 lệnh, không cần cài JDK/Node/PostgreSQL. Xem mục **🐳 Chạy Bằng Docker** bên dưới. Phần ngay dưới đây là cách chạy **thủ công** (cài đặt & chạy từng thành phần).

### 1. Thiết lập Cơ Sở Dữ Liệu (Database)
- Mở PostgreSQL (có thể dùng pgAdmin hoặc psql) và tạo một database mới có tên là `attendancedb`.
- Chạy file script SQL `script/script.sql` (bạn có thể copy nội dung chạy trực tiếp trong pgAdmin) vào database `attendancedb` vừa tạo để khởi tạo các bảng và thêm dữ liệu mẫu (các tài khoản Demo sẽ được tạo sẵn).
- Đảm bảo thông tin đăng nhập PostgreSQL trên máy bạn khớp với cấu hình trong file `backend/src/main/resources/application.properties`. Mặc định cấu hình như sau:
  ```properties
  spring.datasource.url=jdbc:postgresql://localhost:5432/attendancedb
  spring.datasource.username=postgres
  spring.datasource.password=postgres
  ```

### 2. Chạy Backend (Spring Boot)
Mở một cửa sổ Terminal/Command Prompt mới:

```bash
cd backend
mvn clean install -DskipTests
mvn spring-boot:run
```
Backend sẽ khởi chạy ở địa chỉ `http://localhost:8080`.

### 3. Chạy Frontend (React + Vite)
Mở một cửa sổ Terminal/Command Prompt khác:

```bash
cd frontend
npm install
npm run dev
```
Frontend sẽ khởi chạy ở địa chỉ `http://localhost:5173`. Bạn có thể mở link này trên trình duyệt để sử dụng ứng dụng.

---

## 🐳 Chạy Bằng Docker (Khuyến nghị)

Cách này chạy **toàn bộ hệ thống** (PostgreSQL + Backend + Frontend) chỉ bằng **một lệnh**, **không cần** cài JDK, Node.js hay PostgreSQL thủ công — chỉ cần cài **Docker**.

Frontend được phục vụ qua **Nginx reverse proxy**: trình duyệt và API dùng **chung một origin** (gọi API qua đường dẫn tương đối `/api`). Nhờ vậy **không dính CORS** và **quét QR từ điện thoại trong mạng LAN** chạy được ngay mà không phải sửa IP trong mã nguồn.

### Yêu cầu
- **Docker Desktop** (Windows / macOS) hoặc **Docker Engine + Compose plugin** (Linux).

### Các bước chạy

1. **Tạo file `.env`** từ file mẫu, rồi đổi `JWT_SECRET`:
   ```bash
   cp .env.example .env      # Windows PowerShell dùng được luôn; CMD thì: copy .env.example .env
   ```
   > ⚠️ **Bắt buộc** đổi `JWT_SECRET` thành chuỗi ngẫu nhiên **dài ≥ 32 ký tự** (thuật toán HS256 yêu cầu), nếu không backend sẽ crash khi khởi động.
   > Gợi ý sinh nhanh: `openssl rand -base64 48` (hoặc dán bất kỳ chuỗi ngẫu nhiên đủ dài).

2. **Khởi chạy** (lần đầu sẽ build image, hơi lâu):
   ```bash
   docker compose up -d --build
   ```

3. **Mở ứng dụng**: truy cập **http://localhost** → đăng nhập bằng [tài khoản demo](#-tài-khoản-demo) bên dưới.
   - **Từ điện thoại cùng WiFi:** mở `http://<IP-LAN-của-máy>` (ví dụ `http://192.168.1.10`) để quét QR.

### Kiến trúc các service

| Service | Container | Cổng (host:container) | Vai trò |
| :--- | :--- | :--- | :--- |
| `frontend` | attendance-frontend | `80:80` | Nginx phục vụ React build + proxy `/api` sang backend |
| `backend` | attendance-backend | `8080:8080` | Spring Boot API (mở cổng để debug trực tiếp nếu cần) |
| `db` | attendance-db | `5433:5432` | PostgreSQL 16, tự seed từ `script/script.sql` ở lần đầu |

### Biến môi trường (`.env`)

| Biến | Mặc định | Ý nghĩa |
| :--- | :--- | :--- |
| `DB_NAME` | attendancedb | Tên database |
| `DB_USERNAME` | postgres | User PostgreSQL |
| `DB_PASSWORD` | postgres | Mật khẩu PostgreSQL |
| `JWT_SECRET` | *(bắt buộc đổi)* | Khoá ký JWT, **≥ 32 ký tự** |
| `JWT_EXPIRATION_MS` | 86400000 | Thời hạn token (ms), mặc định 24 giờ |
| `QR_DEFAULT_DURATION_MINUTES` | 10 | Thời hạn mặc định của mã QR (phút) |
| `CORS_ALLOWED_ORIGINS` | http://localhost | Origin được phép (sau proxy thường không cần đổi) |

### Lệnh thường dùng

```bash
docker compose ps                 # Xem trạng thái các container
docker compose logs -f backend    # Xem log backend (Ctrl+C để thoát)
docker compose down               # Dừng & xoá container (GIỮ lại dữ liệu DB)
docker compose down -v            # Dừng + XOÁ luôn dữ liệu DB (để seed lại từ đầu)
docker compose up -d --build      # Build lại image sau khi sửa code
```

### Lưu ý & Xử lý sự cố

- **Dữ liệu mẫu chỉ seed 1 lần:** `script/script.sql` chỉ chạy khi volume DB còn trống. Muốn nạp lại dữ liệu demo → `docker compose down -v` rồi `up` lại.
- **Đổi `DB_PASSWORD` sau khi đã chạy:** volume cũ vẫn giữ mật khẩu cũ nên sẽ lỗi xác thực DB. Cần `docker compose down -v` để tạo lại volume với mật khẩu mới.
- **Cổng bị chiếm** (80 / 8080 / 5433): sửa phần `ports` trong `docker-compose.yml` (ví dụ đổi `"80:80"` thành `"8081:80"` rồi mở `http://localhost:8081`).
- **Container kẹt ở trạng thái `Created` / không start được** (hay gặp trên Docker Desktop Windows): **Quit Docker Desktop** → chạy `wsl --shutdown` trong PowerShell → mở lại Docker Desktop → `docker compose up -d`.

### Các file Docker trong dự án
| File | Vai trò |
| :--- | :--- |
| `docker-compose.yml` | Định nghĩa & liên kết 3 service |
| `backend/Dockerfile` | Build Spring Boot (multi-stage Maven → JRE) |
| `frontend/Dockerfile` | Build React rồi phục vụ bằng Nginx |
| `frontend/nginx.conf` | Cấu hình Nginx + proxy `/api` |
| `.env.example` | Mẫu biến môi trường |

---

## 🔑 Tài Khoản Demo

Hệ thống đã tạo sẵn một số tài khoản để bạn có thể test ngay lập tức (Bạn cũng có thể dùng nút "Quick Login" ngoài màn hình đăng nhập):

| Vai Trò (Role) | Email | Mật khẩu |
| :--- | :--- | :--- |
| **Admin** | admin@attendance.com | admin123 |
| **Lecturer** (Giảng viên) | lecturer@attendance.com | lecturer123 |
| **Student** (Sinh viên 1) | student1@attendance.com | student123 |
| **Student** (Sinh viên 2) | student2@attendance.com | student123 |
| **Student** (Sinh viên 3) | student3@attendance.com | student123 |

---

## 🧪 Kịch Bản Sử Dụng Tiêu Biểu (Test Scenario)

1. **Giảng Viên tạo mã QR:** 
   - Đăng nhập bằng tài khoản Giảng viên.
   - Vào menu `Sessions` -> Nhấn `New Session` -> Chọn Lớp học và nhập số phút hiệu lực -> Nhấn `Create`.
   - Một mã QR Code lớn sẽ hiện lên màn hình. (Bạn có thể nhấn "Show QR" trong danh sách Session nếu lỡ đóng modal).
2. **Sinh Viên điểm danh:**
   - Mở một tab ẩn danh (Incognito/Private) hoặc dùng điện thoại truy cập vào địa chỉ mạng LAN của Frontend (ví dụ: `http://192.168.1.x:5173`).
   - Đăng nhập bằng tài khoản Sinh viên.
   - Vào menu `Scan QR` -> Cấp quyền sử dụng Camera và đưa camera hướng về phía mã QR đang chiếu trên màn hình Giảng viên. 
   - (Hoặc nếu test trên cùng 1 máy tính không có cam, bạn có thể copy chuỗi token bên dưới mã QR và dán vào ô "Manual entry" ở màn hình quét).
   - Hệ thống thông báo "Attendance Recorded!".
3. **Xem Báo Cáo:**
   - Chuyển lại tab của Giảng viên. Vào menu `Reports`.
   - Xem thống kê số lượng sinh viên tham gia, tỷ lệ chuyên cần trên Dashboard.

---

## 📁 Cấu Trúc Thư Mục

```text
qrcode_attendance_management_system/
├── backend/                  # Mã nguồn Java Spring Boot
│   ├── src/main/java/com/example/attendance/
│   │   ├── config/           # Cấu hình bảo mật, CORS, Seeder
│   │   ├── controller/       # Các RESTful APIs
│   │   ├── dto/              # Các Data Transfer Objects
│   │   ├── entity/           # Các JPA Entities (Models)
│   │   ├── exception/        # Xử lý lỗi tập trung
│   │   ├── repository/       # Data Access Layer (JPA Repositories)
│   │   ├── security/         # Bộ lọc JWT và Authentication
│   │   └── service/          # Chứa Business Logic
│   └── src/main/resources/
│       └── application.properties # File cấu hình kết nối DB
│
├── frontend/                 # Mã nguồn React + TypeScript
│   ├── src/
│   │   ├── components/       # Các UI Component dùng chung (Navbar, Card...)
│   │   ├── contexts/         # React Context (AuthContext)
│   │   ├── pages/            # Các trang giao diện chính
│   │   ├── services/         # Axios config & các hàm gọi API
│   │   ├── App.tsx           # Config Routing
│   │   └── index.css         # Cấu hình CSS/Tailwind toàn cục
│   ├── index.html
│   ├── package.json
│   └── tailwind.config.js    # Cấu hình UI Theme
│
└── specs/                    # Chứa các tài liệu thiết kế (Spec, Mockups)
```
