# QR Code Attendance Management System

Một hệ thống điểm danh sinh viên thông minh, hiện đại và toàn diện sử dụng công nghệ mã QR động và định vị GPS, được phát triển theo mô hình Đa nền tảng (**Backend Spring Boot REST API** + **Web App React & Vite** + **Mobile App React Native & Expo**). Hệ thống được chuẩn hóa theo quy chế đào tạo tín chỉ của **Trường Đại học Công nghiệp TP.HCM (IUH)**, giúp tự động hóa 100% quy trình điểm danh, kiểm soát gian lận, tính điểm chuyên cần tự động và phát hiện sinh viên có nguy cơ bị cấm thi.

---

## 🌟 Tính Năng Nổi Bật

### 1. Quản lý Phân Quyền Đa Cấp (Role-Based Access Control)
- **Quản trị viên (ADMIN):** Quản lý người dùng (thêm, sửa, xóa, khóa tài khoản), quản lý học kỳ, quản lý danh mục môn học và lớp học phần, phân công giảng viên, import sinh viên hàng loạt bằng file Excel/CSV, xem thống kê toàn trường.
- **Giảng viên (LECTURER):** Quản lý lớp học phần được phân công, tạo và điều khiển phiên điểm danh, trình chiếu mã QR động và mã PIN dự phòng, xem danh sách sinh viên, cấu hình quy tắc điểm chuyên cần, điều chỉnh điểm, xuất báo cáo Excel/CSV.
- **Sinh viên (STUDENT):** Đăng nhập an toàn, sử dụng Camera quét mã QR hoặc nhập mã PIN 6 số để điểm danh, theo dõi lịch sử điểm danh, tỷ lệ an toàn chuyên cần và dự báo nguy cơ cấm thi theo thời gian thực.

### 2. Điểm Danh Thông Minh & Chống Gian Lận Đa Tầng (Anti-Cheat Engine)
- **Mã QR động (Dynamic Rotating QR Code):** Mã QR được sinh ngẫu nhiên kèm thời hạn hiệu lực (tùy chỉnh 5 - 60 phút). Giảng viên có thể đóng phiên bất kỳ lúc nào để khóa điểm danh ngay lập tức.
- **Mã PIN dự phòng (6-digit PIN Code):** Tự động sinh mã PIN 6 chữ số đồng bộ thuật toán hash giữa backend và client, cho phép sinh viên điểm danh trong trường hợp camera điện thoại bị mờ, hỏng hoặc ở xa màn hình chiếu.
- **Chống điểm danh hộ & Trùng lặp:** Hệ thống kiểm tra và tự động từ chối nếu sinh viên đã ghi nhận điểm danh trong cùng phiên (`DUPLICATE`).
- **Định vị Geofencing GPS:** Giảng viên có thể kích hoạt giới hạn khoảng cách (tọa độ Latitude/Longitude và bán kính cho phép). Thiết bị sinh viên kiểm tra vị trí thực tế qua thuật toán khoảng cách Haversine và từ chối nếu ở ngoài phạm vi phòng học.

### 3. Chuẩn Quy Chế Học Vụ & Cảnh Báo Cấm Thi IUH (Academic Regulations)
- **Thời lượng môn học:** Chuẩn hóa mặc định **15 buổi/học phần** (`courseTotalSessions`), có thể cấu hình linh hoạt theo từng môn học.
- **Công thức tính toán chuyên cần:**
  - **% Điểm danh (Attendance Rate):**
    $$\% \text{ Điểm danh} = \frac{\text{Số buổi đã điểm danh thành công}}{\text{Số phiên điểm danh đã diễn ra}} \times 100\%$$
  - **% Tỉ lệ an toàn (Safety Rate):**
    $$\% \text{ An toàn} = \frac{\text{Tổng số buổi môn học (15) } - \text{ Số buổi vắng}}{\text{Tổng số buổi môn học (15)}} \times 100\%$$
- **4 Cấp độ Trạng thái Dự thi chuẩn hóa:**
  1. 🟢 **Đủ điều kiện dự thi (An toàn):** Tỉ lệ an toàn $\ge 85\%$ (vắng $\le 2$ buổi đối với môn 15 buổi).
  2. 🟡 **Nguy cơ cấm thi (Cảnh báo - Warning):** Tỉ lệ an toàn $< 85\%$ (vắng $\ge 15\%$ thời lượng môn học, tương đương vắng từ 3 buổi trở lên).
  3. 🔴 **Đủ điều kiện cấm thi (Eligible for Ban):** Tỉ lệ an toàn $< 80\%$ (vắng $\ge 20\%$ thời lượng môn học, tương đương vắng từ 4 buổi trở lên theo quy chế học vụ IUH).
  4. ⛔ **Đã bị cấm thi (`examBanned = true`):** Sinh viên bị giảng viên hoặc nhà trường đình chỉ tư cách dự thi thủ công.
- **Đồng bộ số liệu 100%:** Thống kê sinh viên nguy cơ cấm thi hiển thị đồng nhất tuyệt đối giữa trang **Quản lý lớp**, **Báo cáo & Thống kê** trên Web và **Ứng dụng Mobile**.

### 4. Hệ Thống Tính Điểm Chuyên Cần Tự Động (Score Engine)
- **Quy tắc tính điểm linh hoạt theo từng lớp học phần:**
  - Điểm gốc ban đầu (thang 10).
  - Điểm trừ mỗi buổi vắng có phép (`absentExcusedPenalty`).
  - Điểm trừ mỗi buổi vắng không phép (`absentUnexcusedPenalty`).
  - Điểm thưởng chuyên cần / phát biểu (`bonusScore`).
- **Tính toán tự động & Điều chỉnh thủ công:** Giảng viên có thể kích hoạt tính lại toàn bộ điểm cho cả lớp chỉ với 1 cú click hoặc điều chỉnh điểm riêng cho từng sinh viên kèm lý do minh bạch.

### 5. Quản Lý Danh Sách Lớp & Báo Cáo Chuyên Sâu
- **Bộ lọc sinh viên đa tiêu chí:** Lọc tức thì theo MSSV, Họ tên, Email, Giới tính, Tỉ lệ an toàn ($\ge 85\%$, $< 85\%$, $< 80\%$) và Trạng thái dự thi.
- **Import/Export dữ liệu:**
  - Tải file template CSV chuẩn của IUH.
  - Import danh sách sinh viên hàng loạt có bảng xem trước (preview) và kiểm tra trùng lặp.
  - Xuất báo cáo điểm danh, bảng điểm chuyên cần và báo cáo tổng hợp ra file Excel/CSV.

---

## 🛠️ Công Nghệ Sử Dụng (Tech Stack)

### Backend (Spring Boot REST API)
- **Java 17 & Spring Boot 3.2.5**
- **Spring Security & JJWT (io.jsonwebtoken 0.11.5):** Xác thực phi trạng thái (Stateless Authentication) với JWT bearer token.
- **Spring Data JPA & Hibernate:** ORM quản lý dữ liệu quan hệ, transaction phân tán.
- **PostgreSQL 16 & H2 Database:** Hỗ trợ cả cơ sở dữ liệu production và in-memory database test.
- **Apache POI 5.2.5 (poi-ooxml):** Xử lý đọc/ghi file bảng tính Microsoft Excel (.xlsx, .xls).
- **ZXing 3.5.3 (Zebra Crossing):** Thư viện tạo và mã hóa hình ảnh mã QR chuẩn quốc tế.
- **Maven:** Quản lý vòng đời build và thư viện dependencies.

### Frontend Web (React + Vite)
- **React 18 & TypeScript**
- **Vite:** Build tool siêu tốc với Hot Module Replacement (HMR).
- **Tailwind CSS v3:** Hệ thống giao diện hiện đại, responsive, phong cách Glassmorphism chuẩn IUH.
- **Axios:** Xử lý HTTP requests với interceptors tự động đính kèm JWT token.
- **html5-qrcode & qrcode.react:** Quét và hiển thị mã QR trên nền tảng Web.
- **Lucide React Icons:** Bộ icon đồ họa sắc nét.

### Mobile App (React Native + Expo)
- **React Native 0.76 & React 19**
- **Expo SDK 53 & Expo Router:** Định tuyến dạng thư mục (File-based routing), chuyển tab mượt mà.
- **TypeScript:** Định kiểu chặt chẽ toàn diện.
- **NativeWind (Tailwind CSS cho Mobile):** Đồng bộ phong cách giao diện thẩm mỹ cao.
- **TanStack Query (React Query v5):** Quản lý server state, tự động cache, refetch khi kéo để làm mới (Pull-to-refresh).
- **Expo Camera:** Trải nghiệm quét mã QR camera chuyên dụng với tốc độ nhận diện dưới 0.5s.
- **Expo SecureStore & AsyncStorage:** Lưu trữ bảo mật token và thông tin phiên đăng nhập.
- **React Native Toast Message:** Thông báo phản hồi trực quan.

---

## 📋 Yêu Cầu Cài Đặt (Prerequisites)

Trước khi khởi chạy hệ thống, hãy đảm bảo máy tính của bạn đã cài đặt:
1. **Java Development Kit (JDK) 17** trở lên
2. **Node.js 20** trở lên và npm
3. **Maven 3.8+** (hoặc dùng Maven wrapper)
4. **PostgreSQL 15+** (hoặc Docker Engine nếu dùng Docker)
5. **Expo Go** (cài đặt trên điện thoại Android hoặc iOS để test Mobile App)

---

## 🚀 Hướng Dẫn Cài Đặt và Khởi Chạy

> 💡 **Khuyến nghị:** Bạn có thể khởi chạy nhanh toàn bộ Database + Backend + Frontend Web bằng **Docker Compose** (Mục 1), hoặc chạy thủ công từng thành phần (Mục 2).

### Cách 1: Chạy Siêu Tốc Bằng Docker (Khuyến nghị)

Chạy toàn bộ hệ thống (PostgreSQL + Backend + Frontend Web) chỉ bằng 1 lệnh duy nhất:

1. **Chuẩn bị file môi trường `.env`:**
   ```bash
   cp .env.example .env      # Trên Windows PowerShell hoặc CMD: copy .env.example .env
   ```
   > ⚠️ **Lưu ý:** Đổi giá trị `JWT_SECRET` trong file `.env` thành một chuỗi ngẫu nhiên dài $\ge 32$ ký tự (ví dụ: `dGhpc19pc19hX3Zlcnlfc2VjdXJlX2p3dF9zZWNyZXRfa2V5XzIwMjY=`).

2. **Khởi chạy các container:**
   ```bash
   docker compose up -d --build
   ```

3. **Truy cập ứng dụng:**
   - **Frontend Web:** Mở trình duyệt truy cập `http://localhost`.
   - **Backend API:** `http://localhost:8080/api` (Swagger/Endpoints).
   - **Thiết bị trong mạng LAN:** Mở `http://<IP-LAN-của-máy>` (ví dụ: `http://192.168.1.15`).

---

### Cách 2: Chạy Thủ Công Từng Thành Phần

#### 1. Cấu hình Cơ sở dữ liệu PostgreSQL
- Tạo cơ sở dữ liệu mới trong PostgreSQL có tên `attendancedb`.
- Chạy script khởi tạo bảng và dữ liệu mẫu `script/script.sql` (hoặc hệ thống sẽ tự động khởi tạo qua `DataInitializer` của Spring Boot).
- Cấu hình thông số DB trong file `backend/src/main/resources/application.properties` hoặc biến môi trường:
  ```properties
  spring.datasource.url=jdbc:postgresql://localhost:5432/attendancedb
  spring.datasource.username=postgres
  spring.datasource.password=postgres
  ```

#### 2. Khởi chạy Backend (Spring Boot)
Mở cửa sổ Terminal 1:
```bash
cd backend
mvn clean install -DskipTests
mvn spring-boot:run
```
Backend API sẽ hoạt động tại: **`http://localhost:8386`**.

#### 3. Khởi chạy Frontend Web (React + Vite)
Mở cửa sổ Terminal 2:
```bash
cd frontend
npm install
npm run dev
```
Frontend Web sẽ hoạt động tại: **`http://localhost:5173`**.

#### 4. Khởi chạy Mobile App (React Native + Expo)
Mở cửa sổ Terminal 3:
```bash
cd mobile
npm install
npx expo start
```
- Mở ứng dụng **Expo Go** trên điện thoại (cùng kết nối chung mạng Wi-Fi với máy tính) và quét mã QR trên terminal để mở ứng dụng.
- *Cơ chế tự động:* File `mobile/src/utils/constants.ts` đã tích hợp hàm `resolveBackendUrl()` tự động phát hiện IP Wi-Fi của máy tính đang chạy Metro Bundler để kết nối trực tiếp đến backend Spring Boot cổng 8386 mà không cần chỉnh sửa IP thủ công.

---

## 🔑 Tài Khoản Demo Hệ Thống

Hệ thống được nạp sẵn danh sách tài khoản demo đầy đủ các vai trò để bạn trải nghiệm ngay lập tức (có hỗ trợ nút **"Quick Login"** trên giao diện đăng nhập):

| Vai Trò | Email | Mật khẩu | Chức năng chính |
| :--- | :--- | :--- | :--- |
| **Quản trị viên (Admin)** | `admin@attendance.com` | `admin123` | Quản lý người dùng, lớp học phần, môn học, import dữ liệu sinh viên |
| **Giảng viên (Lecturer)** | `lecturer@attendance.com` | `lecturer123` | Quản lý lớp, tạo phiên điểm danh QR, tính điểm, xuất báo cáo |
| **Sinh viên 1 (Student)** | `student1@attendance.com` | `student123` | Quét QR điểm danh, xem lịch sử, theo dõi chuyên cần |
| **Sinh viên 2 (Student)** | `student2@attendance.com` | `student123` | Trải nghiệm điểm danh và theo dõi tỷ lệ an toàn |
| **Sinh viên 3 (Student)** | `student3@attendance.com` | `student123` | Trải nghiệm điểm danh và theo dõi tỷ lệ an toàn |

---

## 📑 Đặc Tả Kỹ Thuật Chi Tiết (System Specifications)

### 1. Đặc Tả Trạng Thái Điểm Danh (`VerificationStatus`)
- **`VERIFIED` (Có mặt hợp lệ):** Sinh viên quét QR hoặc nhập mã PIN hợp lệ trong thời gian phiên điểm danh đang mở và đúng bán kính GPS (nếu có).
- **`EXCUSED` (Vắng có phép):** Giảng viên duyệt đơn nghỉ phép có lý do chính đáng, sinh viên bị trừ điểm ít hơn theo cấu hình.
- **`REJECTED` (Vắng không phép):** Sinh viên không điểm danh trong buổi học hoặc điểm danh không hợp lệ.
- **`DUPLICATE` (Quét trùng):** Sinh viên cố gắng quét lại mã khi đã được ghi nhận trước đó.

### 2. Đặc Tả Quy Chuẩn Cấm Thi & An Toàn (IUH Rules)
| Tỉ lệ an toàn chuyên cần | Số buổi vắng (Môn 15 buổi) | Phân loại trạng thái | Hành động của hệ thống |
| :--- | :--- | :--- | :--- |
| $\ge 85\%$ | $0 - 2$ buổi | 🟢 **Đủ điều kiện thi (An toàn)** | Trạng thái bình thường |
| $80\% \le \text{Rate} < 85\%$ | $3$ buổi ($\ge 15\%$) | 🟡 **Nguy cơ cấm thi (Cảnh báo)** | Gửi cảnh báo trên Dashboard Web & Mobile, thông báo giảng viên |
| $< 80\%$ | $\ge 4$ buổi ($\ge 20\%$) | 🔴 **Đủ điều kiện cấm thi** | Đạt ngưỡng cấm thi theo quy chế IUH, đưa vào danh sách đề xuất cấm thi |
| Bất kỳ | Bất kỳ | ⛔ **Đã bị cấm thi** | Cột cờ `examBanned = true` được bật thủ công bởi Giảng viên/Admin |

### 3. Danh Mục RESTful API Chính

| Nhóm chức năng | Phương thức | Đường dẫn API | Mô tả | Quyền truy cập |
| :--- | :---: | :--- | :--- | :---: |
| **Xác thực** | `POST` | `/api/auth/login` | Đăng nhập bằng Email/Mật khẩu nhận JWT token | Public |
| **Phiên điểm danh** | `POST` | `/api/sessions` | Tạo phiên điểm danh mới kèm QR Token và thời hạn | `LECTURER`, `ADMIN` |
| | `GET` | `/api/sessions/{id}` | Lấy chi tiết phiên, QR token hiện tại và trạng thái | Authenticated |
| | `PUT` | `/api/sessions/{id}/close` | Đóng phiên điểm danh thủ công | `LECTURER`, `ADMIN` |
| | `GET` | `/api/sessions/class-group/{id}` | Lấy danh sách các phiên của lớp học phần | Authenticated |
| **Ghi nhận điểm danh**| `POST` | `/api/attendance/scan` | Quét QR token hoặc gửi chuỗi `PIN_{code}` để điểm danh | `STUDENT` |
| | `GET` | `/api/attendance/my` | Xem lịch sử điểm danh của sinh viên hiện tại | `STUDENT` |
| | `GET` | `/api/attendance/session/{id}` | Lấy danh sách điểm danh chi tiết của một phiên | `LECTURER`, `ADMIN` |
| | `PUT` | `/api/attendance/{id}/excuse` | Cập nhật phép vắng học cho sinh viên | `LECTURER`, `ADMIN` |
| **Điểm chuyên cần** | `GET` | `/api/classes/{id}/score-config` | Lấy cấu hình thang điểm chuyên cần của lớp | Authenticated |
| | `PUT` | `/api/classes/{id}/score-config` | Cập nhật mức điểm trừ vắng phép/không phép | `LECTURER`, `ADMIN` |
| | `POST` | `/api/classes/{id}/scores/calculate` | Kích hoạt động cơ tính điểm tự động cho lớp | `LECTURER`, `ADMIN` |
| | `GET` | `/api/scores/my` | Sinh viên xem bảng điểm chuyên cần của bản thân | `STUDENT` |
| | `PUT` | `/api/sessions/{sessionId}/scores/{studentId}` | Giảng viên điều chỉnh điểm cá nhân của sinh viên | `LECTURER`, `ADMIN` |
| **Báo cáo thống kê** | `GET` | `/api/reports/attendance` | Lấy danh sách báo cáo chuyên cần các lớp học phần | `LECTURER`, `ADMIN` |
| | `GET` | `/api/reports/attendance/{id}` | Báo cáo chi tiết của một lớp (Sĩ số, tỉ lệ, SV nguy cơ) | `LECTURER`, `ADMIN` |
| | `GET` | `/api/reports/export/{id}` | Xuất file CSV báo cáo điểm danh lớp học phần | `LECTURER`, `ADMIN` |
| **Quản trị hệ thống**| `GET` | `/api/class-groups` | Lấy danh sách lớp học phần theo phân quyền | Authenticated |
| | `GET` | `/api/class-groups/{id}/students` | Lấy danh sách sinh viên ghi danh trong lớp học | `LECTURER`, `ADMIN` |
| | `POST` | `/api/admin/students/import` | Import sinh viên hàng loạt từ danh sách dữ liệu | `ADMIN` |
| | `GET` | `/api/admin/students/template` | Tải về file CSV mẫu nhập liệu sinh viên | `ADMIN` |

---

## 🧪 Kịch Bản Kiểm Thử Tiêu Biểu (End-to-End Workflow)

```mermaid
sequenceDiagram
    autonumber
    actor L as Giảng Viên (Web/Mobile)
    actor S as Sinh Viên (Mobile/Web)
    participant B as Backend Server (Spring Boot)
    participant DB as PostgreSQL Database

    Note over L,DB: 1. Tạo Phiên Điểm Danh
    L->>B: POST /api/sessions (classGroupId, duration: 15m)
    B->>DB: Lưu ClassSession (Active, QrToken, ExpiresAt)
    B-->>L: Trả về SessionResponse (Mã QR & PIN 6 số)
    L->>L: Trình chiếu QR Code lớn & Mã PIN trên màn hình

    Note over S,DB: 2. Sinh Viên Thực Hiện Điểm Danh
    S->>S: Mở Camera trong ứng dụng Mobile quét mã QR
    S->>B: POST /api/attendance/scan (qrToken hoặc PIN_123456)
    B->>B: Kiểm tra thời hạn QR + Trùng lặp + Geofencing
    B->>DB: Lưu AttendanceRecord (VERIFIED)
    B->>B: Tự động cập nhật điểm chuyên cần (Score Engine)
    B-->>S: Thông báo "Điểm danh thành công!" (Haptic Feedback)

    Note over L,DB: 3. Tổng Hợp & Cảnh Báo Cấm Thi
    L->>B: GET /api/reports/attendance
    B->>DB: Tính toán missedSessions & safetyRate trên chuẩn 15 buổi
    B-->>L: Trả về danh sách lớp và số lượng SV nguy cơ (< 85%)
    L->>L: Xem chi tiết sinh viên & Xuất file báo cáo Excel
```

---

## 📁 Cấu Trúc Thư Mục Toàn Dự Án

```text
qrcode_attendance_management_system/
├── backend/                       # Backend Java Spring Boot
│   ├── src/main/java/com/example/attendance/
│   │   ├── config/                # Cấu hình Security, CORS, JWT, Seeder dữ liệu
│   │   ├── controller/            # REST API Controllers (Auth, Session, Attendance, Reports...)
│   │   ├── dto/                   # Data Transfer Objects (Requests, Responses)
│   │   ├── entity/                # JPA Entities (User, ClassSession, Course, Score...)
│   │   ├── exception/             # Xử lý ngoại lệ tập trung (GlobalExceptionHandler)
│   │   ├── repository/            # Spring Data JPA Repositories
│   │   ├── security/              # JWT Token Provider & Filter
│   │   └── service/               # Core Business Logic (Session, Attendance, Score, Report...)
│   ├── src/main/resources/
│   │   └── application.properties # File cấu hình kết nối DB & thông số hệ thống
│   ├── Dockerfile                 # Multi-stage Docker build cho Spring Boot
│   └── pom.xml                    # Quản lý thư viện Maven
│
├── frontend/                      # Web Application (React + Vite + TypeScript)
│   ├── src/
│   │   ├── components/            # Reusable UI Components (Navbar, Modal, Card, QR Scanner...)
│   │   ├── contexts/              # React Contexts (AuthContext, ThemeContext)
│   │   ├── pages/                 # Các trang chính (Dashboard, Sessions, Reports, ClassStudents...)
│   │   ├── services/              # Axios API clients & mapping logic
│   │   ├── types/                 # TypeScript interfaces & types
│   │   ├── App.tsx                # Client Routing & Protected Routes
│   │   └── index.css              # Custom Tailwind CSS & Glassmorphism styles
│   ├── Dockerfile                 # Nginx multi-stage build cho Frontend Web
│   ├── nginx.conf                 # Cấu hình Nginx reverse proxy
│   └── package.json
│
├── mobile/                        # Mobile Application (React Native + Expo SDK 53)
│   ├── src/
│   │   ├── app/                   # Expo Router file-based screens
│   │   │   ├── (auth)/            # Màn hình đăng nhập & quên mật khẩu
│   │   │   ├── (student)/         # Màn hình Sinh viên (Dashboard, Scan QR/PIN, Lịch sử, Điểm số)
│   │   │   ├── (lecturer)/        # Màn hình Giảng viên (Dashboard, Lớp học, Phiên QR, Điểm, Báo cáo)
│   │   │   └── (admin)/           # Màn hình Quản trị viên
│   │   ├── components/ui/         # Atomic UI Components (Button, Card, Badge, Modal, Input...)
│   │   ├── hooks/                 # Custom React Query Hooks (queries, mutations)
│   │   ├── services/              # API Client (Axios + Auto LAN host IP resolver)
│   │   ├── types/                 # Shared Mobile TypeScript definitions
│   │   └── utils/                 # Constants, Geolocation & File sharing utils
│   ├── app.config.ts              # Cấu hình Expo và permissions (Camera, Splash...)
│   └── package.json
│
├── script/
│   └── script.sql                 # SQL script khởi tạo cấu trúc bảng & dữ liệu mẫu
├── specs/                         # Tài liệu đặc tả kỹ thuật dự án (Specs & Contracts)
├── docker-compose.yml             # Cấu hình Docker Compose toàn bộ hệ thống
└── README.md                      # Tài liệu hướng dẫn và đặc tả hệ thống
```

---

## 👨‍💻 Tác Giả & Bản Quyền

Dự án được xây dựng và phát triển phục vụ công tác nghiên cứu học phần tại **Trường Đại học Công nghiệp TP.HCM (IUH)**. Mọi đóng góp và thắc mắc xin vui lòng liên hệ nhóm phát triển dự án.
