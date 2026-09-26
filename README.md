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
Backend sẽ khởi chạy ở địa chỉ `http://localhost:8386`.

### 3. Chạy Frontend (React + Vite)
Mở một cửa sổ Terminal/Command Prompt khác:

```bash
cd frontend
npm install
npm run dev
```
Frontend sẽ khởi chạy ở địa chỉ `http://localhost:5173`. Bạn có thể mở link này trên trình duyệt để sử dụng ứng dụng.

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
