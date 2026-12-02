# BÁO CÁO THIẾT KẾ VÀ THỰC THI TEST CASE TỰ ĐỘNG (UNIT / API TEST REPORT)

- **Hệ thống kiểm thử:** QR Code Attendance Management System (Spring Boot 3.2.5 + Security JWT + H2 In-Memory PostgreSQL Mode)
- **Tác giả mã nguồn:** Đặng Gia Bảo (`baodang96`)
- **Công cụ thực thi tự động:** JUnit 5 + Spring Boot Test (`MockMvc` & Service Integration) + Logback Appender
- **Ngày thực thi:** `2026-11-25`
- **Tổng quan kết quả:** **122** Test Cases trên **9 nhóm chức năng** (**14 hàm kiểm thử**) — **112 Passed (`91.8%`)** | **10 Failed (`8.2%`)** | Phân loại **N / A / B = `25 / 75 / 22`**

---

## I. BẢNG TỔNG HỢP KẾT QUẢ KIỂM THỬ TOÀN HỆ THỐNG

| STT | Nhóm chức năng | Function Code | Function Name | LOC | Passed | Failed | Untested | N | A | B | Total |
| :-: | :--- | :--- | :--- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| 1 | 1. Đăng nhập | `AuthController.login / AuthService.login` | Đăng nhập hệ thống | 36 | **10** | **0** | 0 | 2 | 6 | 2 | **10** |
| 2 | 2. Tạo mã QR | `SessionService.createSession & QrCodeService.generateQrCodeImage` | Tạo phiên điểm danh và sinh mã QR | 109 | **11** | **0** | 0 | 2 | 7 | 2 | **11** |
| 3 | 3. Quét mã QR | `AttendanceController.submitAttendance / AttendanceService.recordAttendance` | Quét mã QR điểm danh sinh viên | 88 | **13** | **0** | 0 | 3 | 7 | 3 | **13** |
| 4 | 4. Tạo lớp học phần mới | `UserController.createClassGroup / UserService.createCourseSection` | Tạo lớp học phần mới | 145 | **9** | **1** | 0 | 2 | 6 | 2 | **10** |
| 5 | 5. Nhập danh sách sinh viên | `UserController.addStudentsToClassGroup / UserService.importStudentsToClass` | Nhập danh sách sinh viên vào lớp học phần | 107 | **9** | **1** | 0 | 2 | 6 | 2 | **10** |
| 6 | 6. Chỉnh sửa hồ sơ người dùng | `UserController.updateCurrentUser / UserService.updateUserProfile` | Chỉnh sửa hồ sơ cá nhân | 62 | **6** | **4** | 0 | 1 | 7 | 2 | **10** |
| 7 | 7. Quản lý người dùng (Thêm, xoá, sửa) | `UserController.createUser / UserService.createUser` | Quản lý người dùng - Thêm người dùng | 66 | **7** | **1** | 0 | 2 | 5 | 1 | **8** |
| 8 | 7. Quản lý người dùng (Thêm, xoá, sửa) | `UserController.updateUser / UserService.updateUser` | Quản lý người dùng - Sửa người dùng | 70 | **5** | **1** | 0 | 1 | 4 | 1 | **6** |
| 9 | 7. Quản lý người dùng (Thêm, xoá, sửa) | `UserController.deleteUser / UserService.softDeleteUser` | Quản lý người dùng - Xoá mềm người dùng | 13 | **4** | **1** | 0 | 1 | 3 | 1 | **5** |
| 10 | 8. Quản lý buổi học (Thêm, xoá, sửa) | `CourseLessonService.createLessonsForCourse` | Quản lý buổi học - Thêm danh sách buổi học | 78 | **9** | **0** | 0 | 1 | 6 | 2 | **9** |
| 11 | 8. Quản lý buổi học (Thêm, xoá, sửa) | `CourseLessonController.updateLessonSchedule / CourseLessonService.updateLessonSchedule` | Quản lý buổi học - Sửa lịch buổi học | 132 | **8** | **0** | 0 | 1 | 6 | 1 | **8** |
| 12 | 8. Quản lý buổi học (Thêm, xoá, sửa) | `CourseLessonRepository.deleteByCourseId & SessionController.closeSession` | Quản lý buổi học - Xoá lịch buổi học & Đóng phiên buổi học | 55 | **5** | **1** | 0 | 3 | 2 | 1 | **6** |
| 13 | 9. Chat giữa giảng viên và sinh viên | `MessageController.getOrCreateConversation / MessageService.getOrCreateConversation` | Chat - Khởi tạo / Mở cuộc hội thoại | 86 | **7** | **0** | 0 | 2 | 5 | 0 | **7** |
| 14 | 9. Chat giữa giảng viên và sinh viên | `MessageController.sendMessage / MessageService.sendMessage & ChatWebSocketController` | Chat - Gửi, nhận và đánh dấu đã đọc tin nhắn | 102 | **9** | **0** | 0 | 2 | 5 | 2 | **9** |
| **TỔNG** | **9 Chức năng** | **14 Hàm kiểm thử** | **Toàn bộ danh mục yêu cầu** | **1,149** | **112** | **10** | **0** | **25** | **75** | **22** | **122** |

### Danh sách Defect thực tế phát hiện qua thực thi Test tự động

| Defect ID | Mức độ | Hàm kiểm thử (`Function Code`) | Test Case | Kết quả mong đợi (Theo đặc tả) | Kết quả thực tế khi chạy Test | Mô tả nguyên nhân gốc (Root Cause) |
| :---: | :---: | :--- | :---: | :--- | :--- | :--- |
| `DEF-COURSE-01` | **Medium** | `UserController.createClassGroup / UserService.createCourseSection` | `UTCID10` | Fail (HTTP 400) / `IllegalArgumentException` | Success (HTTP 200) / `None` | Truyền `totalSessions = -5` (số buổi âm) khi tạo lớp học phần không bị từ chối với HTTP 400 mà hệ thống tự động ép về giá trị mặc định 15 buổi và trả về HTTP 200 OK. |
| `DEF-IMPORT-01` | **Medium** | `UserController.addStudentsToClassGroup / UserService.importStudentsToClass` | `UTCID10` | Fail (HTTP 400) hoặc bỏ qua bản ghi lỗi (enrolledCount=0) / `IllegalArgumentException / ValidationError` | Success (HTTP 200) / `None` | Nhập dòng dữ liệu sinh viên có định dạng `email` không hợp lệ (`sinhvien-sai-email`) không bị kiểm tra định dạng email mà vẫn tạo tài khoản User và ghi danh vào lớp. |
| `DEF-PROF-01` | **Low** | `UserController.updateCurrentUser / UserService.updateUserProfile` | `UTCID04` | Fail (HTTP 400) / `IllegalArgumentException / Validate Error` | Success (HTTP 200) / `None` | Trường `name` (Họ và tên) chỉ có 1 ký tự (`"B"`) không bị chặn bởi ràng buộc độ dài tối thiểu 2 ký tự theo đặc tả hồ sơ. |
| `DEF-PROF-02` | **Low** | `UserController.updateCurrentUser / UserService.updateUserProfile` | `UTCID05` | Fail (HTTP 400) / `IllegalArgumentException / Validate Error` | Success (HTTP 200) / `None` | Trường `name` (Họ và tên) dài quá 100 ký tự (105 ký tự) không bị chặn bởi ràng buộc độ dài tối đa 100 ký tự theo đặc tả hồ sơ. |
| `DEF-PROF-03` | **Medium** | `UserController.updateCurrentUser / UserService.updateUserProfile` | `UTCID06` | Fail (HTTP 400) / `IllegalArgumentException / Validate Error` | Success (HTTP 200) / `None` | Trường `phone` (Số điện thoại) dài 9 ký tự (`"098889183"`) không có bước kiểm tra biểu thức chính quy 10 chữ số nên vẫn cập nhật thành công. |
| `DEF-PROF-04` | **Medium** | `UserController.updateCurrentUser / UserService.updateUserProfile` | `UTCID07` | Fail (HTTP 400) / `IllegalArgumentException / Validate Error` | Success (HTTP 200) / `None` | Trường `phone` (Số điện thoại) dài 11 ký tự (`"09888918311"`) không có bước kiểm tra biểu thức chính quy 10 chữ số nên vẫn cập nhật thành công. |
| `DEF-USER-01` | **Medium** | `UserController.createUser / UserService.createUser` | `UTCID08` | Fail (HTTP 400) / `IllegalArgumentException / MethodArgumentNotValidException` | Success (HTTP 200) / `None` | API `POST /api/admin/users` dùng `Map<String, Object>` không gắn `@Valid` kiểm tra định dạng email và tên rỗng, cho phép tạo bản ghi với `name=""` và `email` sai định dạng. |
| `DEF-USER-02` | **Medium** | `UserController.updateUser / UserService.updateUser` | `UTCID05` | Fail (HTTP 400) / `IllegalArgumentException` | Success (HTTP 200) / `None` | Hàm `UserService.updateUser` có kiểm tra trùng `email` nhưng thiếu kiểm tra `existsByStudentCode` khi cập nhật `studentCode`, dẫn đến hai tài khoản có thể trùng mã sinh viên. |
| `DEF-USER-03` | **Medium** | `UserController.deleteUser / UserService.softDeleteUser` | `UTCID05` | Fail (HTTP 400) - Không cho phép tự vô hiệu hoá chính tài khoản quản trị đang đăng nhập / `IllegalArgumentException / IllegalStateException` | Success (HTTP 200) / `None` | API `DELETE /api/admin/users/{id}` chưa kiểm tra chặn Quản trị viên tự vô hiệu hóa (`status = false`) chính tài khoản Admin đang đăng nhập của mình. |
| `DEF-LESSON-01` | **Low** | `CourseLessonRepository.deleteByCourseId & SessionController.closeSession` | `UTCID06` | Success (HTTP 200) - Xoá lẻ thành công buổi học chưa diễn ra và cập nhật lại tổng buổi/tiết / `None` | Fail (HTTP 500) / `HttpRequestMethodNotSupportedException` | Chức năng Quản lý buổi học chưa cung cấp REST API `DELETE /api/admin/courses/{courseId}/lessons/{lessonId}` để xóa lẻ một buổi học chưa diễn ra (chỉ hỗ trợ xóa dòng khi tạo lớp trên UI và xóa toàn bộ lịch theo `courseId` ở tầng Repository). |

---

## II. CHI TIẾT BÁO CÁO TEST CASE TỪNG CHỨC NĂNG (THEO MẪU CHUẨN UTC)

## Chức năng 1. Đăng nhập

### 1. Hàm kiểm thử: `Đăng nhập hệ thống` (`AuthController.login / AuthService.login`)

#### 1) Thông tin chung & Thống kê Test Case

| Function Code | `AuthController.login / AuthService.login` | Function Name | Đăng nhập hệ thống |
| :--- | :--- | :--- | :--- |
| **Created By** | Đặng Gia Bảo (`baodang96`) | **Executed By** | Automated Test Runner (JUnit 5) |
| **Lines of code** | 36 | **Lack of test cases** | 0 |
| **Test requirement** | Kiểm tra xác thực tài khoản bằng email và mật khẩu, kiểm tra ràng buộc định dạng dữ liệu đầu vào, trạng thái khóa tài khoản và cấp phát JWT token. | **Executed Date** | 2026-11-25 |

| Passed | Failed | Untested | N (Normal) | A (Abnormal) | B (Boundary) | Total Test Cases |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **10** | **0** | **0** | **2** | **6** | **2** | **10** |

#### 2) Precondition (Điều kiện tiên quyết & Ràng buộc dữ liệu)

| Field / Thành phần | Condition (Điều kiện hợp lệ & Tiền điều kiện) |
| :--- | :--- |
| **Cơ sở dữ liệu & Hệ thống** | Hệ thống Backend Spring Boot & CSDL hoạt động; đã khởi tạo sẵn tài khoản Sinh viên, Admin và tài khoản bị khóa (status = false). |
| **email** | Bắt buộc nhập (@NotBlank), đúng định dạng email chuẩn (@Email), tối đa 255 ký tự. |
| **password** | Bắt buộc nhập (@NotBlank), khớp với bản băm BCrypt lưu trong bảng users (chuẩn tối đa 72 byte). |
| **Trạng thái tài khoản (status)** | Tài khoản phải đang kích hoạt (status = true); nếu status = false hệ thống từ chối với DisabledException. |

#### 3) Bảng Ma trận Test Case (UTC Specification & Execution Matrix)

| Phân vùng | Hạng mục / Tham số | Giá trị / Điều kiện kiểm chứng | UTCID01 | UTCID02 | UTCID03 | UTCID04 | UTCID05 | UTCID06 | UTCID07 | UTCID08 | UTCID09 | UTCID10 |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Condition** | **Precondition** | Tài khoản sinh viên "sv01@student.iuh.edu.vn" tồn tại, đang hoạt động (status=true) và ... | **O** |  |  |  |  |  |  |  |  |  |
|  |  | Tài khoản quản trị viên "admin@iuh.edu.vn" tồn tại trong CSDL và đang hoạt động (status... |  | **O** |  |  |  |  |  |  |  |  |
|  |  | Tài khoản có email ngắn tối thiểu "a@b.co" và mật khẩu 1 ký tự "1" tồn tại, status=true. |  |  | **O** |  |  |  |  |  |  |  |
|  |  | Tài khoản có email dài hợp lệ (66 ký tự) và mật khẩu biên trên chuẩn BCrypt 72 ký tự tồ... |  |  |  | **O** |  |  |  |  |  |  |
|  |  | Hệ thống sẵn sàng tiếp nhận yêu cầu POST /api/auth/login. |  |  |  |  | **O** | **O** | **O** |  |  |  |
|  |  | Email "notfound@iuh.edu.vn" chưa được đăng ký trong cơ sở dữ liệu. |  |  |  |  |  |  |  | **O** |  |  |
|  |  | Tài khoản "sv01@student.iuh.edu.vn" tồn tại với mật khẩu đúng là "Pass@123", status=true. |  |  |  |  |  |  |  |  | **O** |  |
|  |  | Tài khoản "locked@student.iuh.edu.vn" tồn tại với mật khẩu "Pass@123" nhưng đã bị khóa ... |  |  |  |  |  |  |  |  |  | **O** |
| | **Input: `email`** | `"sv01@student.iuh.edu.vn"` | **O** |  |  |  |  |  | **O** |  | **O** |  |
| |  | `"admin@iuh.edu.vn"` |  | **O** |  |  |  |  |  |  |  |  |
| |  | `"a@b.co"` |  |  | **O** |  |  |  |  |  |  |  |
| |  | `"user_" + "a".repeat(50) + "@iuh.edu.vn"` |  |  |  | **O** |  |  |  |  |  |  |
| |  | `"" (rỗng)` |  |  |  |  | **O** |  |  |  |  |  |
| |  | `"sinhvien.iuh.edu.vn"` |  |  |  |  |  | **O** |  |  |  |  |
| |  | `"notfound@iuh.edu.vn"` |  |  |  |  |  |  |  | **O** |  |  |
| |  | `"locked@student.iuh.edu.vn"` |  |  |  |  |  |  |  |  |  | **O** |
| | **Input: `password`** | `"Pass@123"` | **O** |  |  |  | **O** | **O** |  | **O** |  | **O** |
| |  | `"Admin@123"` |  | **O** |  |  |  |  |  |  |  |  |
| |  | `"1"` |  |  | **O** |  |  |  |  |  |  |  |
| |  | `"P".repeat(72) (72 ký tự)` |  |  |  | **O** |  |  |  |  |  |  |
| |  | `"" (rỗng)` |  |  |  |  |  |  | **O** |  |  |  |
| |  | `"WrongPass"` |  |  |  |  |  |  |  |  | **O** |  |
| | **Input: `accountStatus`** | `true (STUDENT, ClassGroup=DHKTPM17A)` | **O** |  |  |  |  |  |  |  |  |  |
| |  | `true (ADMIN)` |  | **O** |  |  |  |  |  |  |  |  |
| |  | `true` |  |  | **O** | **O** |  |  |  |  | **O** |  |
| |  | `N/A` |  |  |  |  | **O** | **O** | **O** |  |  |  |
| |  | `Không tồn tại` |  |  |  |  |  |  |  | **O** |  |  |
| |  | `false (Đã vô hiệu hóa)` |  |  |  |  |  |  |  |  |  | **O** |
| **Confirm** | **Return** | Success (HTTP 200) | **O** | **O** | **O** | **O** |  |  |  |  |  |  |
|  |  | Fail (HTTP 400) |  |  |  |  | **O** | **O** | **O** |  |  |  |
|  |  | Fail (HTTP 401) |  |  |  |  |  |  |  | **O** | **O** |  |
|  |  | Fail (HTTP 403) |  |  |  |  |  |  |  |  |  | **O** |
| | **Exception** | `None` | **O** | **O** | **O** | **O** |  |  |  |  |  |  |
| |  | `MethodArgumentNotValidException` |  |  |  |  | **O** | **O** | **O** |  |  |  |
| |  | `BadCredentialsException` |  |  |  |  |  |  |  | **O** | **O** |  |
| |  | `DisabledException` |  |  |  |  |  |  |  |  |  | **O** |
| | **Log message** | Thao tác người dùng thành công (email=sv01@student.iuh.edu.vn, status=true) | **O** |  |  |  |  |  |  |  |  |  |
| |  | Thao tác người dùng thành công (email=admin@iuh.edu.vn, status=true) |  | **O** |  |  |  |  |  |  |  |  |
| |  | Thao tác người dùng thành công (email=a@b.co, status=true) |  |  | **O** |  |  |  |  |  |  |  |
| |  | Thao tác người dùng thành công (email=user_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa... |  |  |  | **O** |  |  |  |  |  |  |
| |  | Validation failed (email: Email is required) |  |  |  |  | **O** |  |  |  |  |  |
| |  | Validation failed (email: Invalid email format) |  |  |  |  |  | **O** |  |  |  |  |
| |  | Validation failed (password: Password is required) |  |  |  |  |  |  | **O** |  |  |  |
| |  | Invalid email or password |  |  |  |  |  |  |  | **O** | **O** |  |
| |  | Tài khoản đã bị vô hiệu hoá, vui lòng liên hệ phòng giáo vụ để biết thêm thông tin |  |  |  |  |  |  |  |  |  | **O** |
| **Result** | **Type (N/A/B)** | Normal / Abnormal / Boundary | **N** | **N** | **B** | **B** | **A** | **A** | **A** | **A** | **A** | **A** |
| | **Passed/Failed** | P : Passed, F : Failed | **P** | **P** | **P** | **P** | **P** | **P** | **P** | **P** | **P** | **P** |
| | **Executed Date** | Ngày chạy kiểm thử tự động | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 |
| | **Defect ID** | Mã lỗi ghi nhận (nếu Failed) | - | - | - | - | - | - | - | - | - | - |

#### 4) Chi tiết dữ liệu thực thi từng Test Case (Input / Return / Exception / Log)

| Test Case ID | Loại | Precondition | Input chi tiết | Return (Thực tế) | Exception (Thực tế) | Log Message (Thực tế) | Kết quả | Defect ID |
| :---: | :---: | :--- | :--- | :--- | :--- | :--- | :---: | :---: |
| `UTCID01` | **N** | Tài khoản sinh viên "sv01@student.iuh.edu.vn" tồn tại, đang hoạt động (status=true) và được gán lớp danh nghĩa DHKTPM17A. | `email`="sv01@student.iuh.edu.vn"; `password`="Pass@123"; `accountStatus`=true (STUDENT, ClassGroup=DHKTPM17A) | Success (HTTP 200) | `None` | Thao tác người dùng thành công (email=sv01@student.iuh.edu.vn, status=true) | PASS (`P`) | - |
| `UTCID02` | **N** | Tài khoản quản trị viên "admin@iuh.edu.vn" tồn tại trong CSDL và đang hoạt động (status=true). | `email`="admin@iuh.edu.vn"; `password`="Admin@123"; `accountStatus`=true (ADMIN) | Success (HTTP 200) | `None` | Thao tác người dùng thành công (email=admin@iuh.edu.vn, status=true) | PASS (`P`) | - |
| `UTCID03` | **B** | Tài khoản có email ngắn tối thiểu "a@b.co" và mật khẩu 1 ký tự "1" tồn tại, status=true. | `email`="a@b.co"; `password`="1"; `accountStatus`=true | Success (HTTP 200) | `None` | Thao tác người dùng thành công (email=a@b.co, status=true) | PASS (`P`) | - |
| `UTCID04` | **B** | Tài khoản có email dài hợp lệ (66 ký tự) và mật khẩu biên trên chuẩn BCrypt 72 ký tự tồn tại, status=true. | `email`="user_" + "a".repeat(50) + "@iuh.edu.vn"; `password`="P".repeat(72) (72 ký tự); `accountStatus`=true | Success (HTTP 200) | `None` | Thao tác người dùng thành công (email=user_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa@iuh.edu.vn, status=true) | PASS (`P`) | - |
| `UTCID05` | **A** | Hệ thống sẵn sàng tiếp nhận yêu cầu POST /api/auth/login. | `email`="" (rỗng); `password`="Pass@123"; `accountStatus`=N/A | Fail (HTTP 400) | `MethodArgumentNotValidException` | Validation failed (email: Email is required) | PASS (`P`) | - |
| `UTCID06` | **A** | Hệ thống sẵn sàng tiếp nhận yêu cầu POST /api/auth/login. | `email`="sinhvien.iuh.edu.vn"; `password`="Pass@123"; `accountStatus`=N/A | Fail (HTTP 400) | `MethodArgumentNotValidException` | Validation failed (email: Invalid email format) | PASS (`P`) | - |
| `UTCID07` | **A** | Hệ thống sẵn sàng tiếp nhận yêu cầu POST /api/auth/login. | `email`="sv01@student.iuh.edu.vn"; `password`="" (rỗng); `accountStatus`=N/A | Fail (HTTP 400) | `MethodArgumentNotValidException` | Validation failed (password: Password is required) | PASS (`P`) | - |
| `UTCID08` | **A** | Email "notfound@iuh.edu.vn" chưa được đăng ký trong cơ sở dữ liệu. | `email`="notfound@iuh.edu.vn"; `password`="Pass@123"; `accountStatus`=Không tồn tại | Fail (HTTP 401) | `BadCredentialsException` | Invalid email or password | PASS (`P`) | - |
| `UTCID09` | **A** | Tài khoản "sv01@student.iuh.edu.vn" tồn tại với mật khẩu đúng là "Pass@123", status=true. | `email`="sv01@student.iuh.edu.vn"; `password`="WrongPass"; `accountStatus`=true | Fail (HTTP 401) | `BadCredentialsException` | Invalid email or password | PASS (`P`) | - |
| `UTCID10` | **A** | Tài khoản "locked@student.iuh.edu.vn" tồn tại với mật khẩu "Pass@123" nhưng đã bị khóa (status=false). | `email`="locked@student.iuh.edu.vn"; `password`="Pass@123"; `accountStatus`=false (Đã vô hiệu hóa) | Fail (HTTP 403) | `DisabledException` | Tài khoản đã bị vô hiệu hoá, vui lòng liên hệ phòng giáo vụ để biết thêm thông tin | PASS (`P`) | - |

---

## Chức năng 2. Tạo mã QR

### 2. Hàm kiểm thử: `Tạo phiên điểm danh và sinh mã QR` (`SessionService.createSession & QrCodeService.generateQrCodeImage`)

#### 1) Thông tin chung & Thống kê Test Case

| Function Code | `SessionService.createSession & QrCodeService.generateQrCodeImage` | Function Name | Tạo phiên điểm danh và sinh mã QR |
| :--- | :--- | :--- | :--- |
| **Created By** | Đặng Gia Bảo (`baodang96`) | **Executed By** | Automated Test Runner (JUnit 5) |
| **Lines of code** | 109 | **Lack of test cases** | 0 |
| **Test requirement** | Kiểm tra giảng viên khởi tạo phiên điểm danh gắn với khung giờ buổi học, giới hạn 1 mã QR/buổi, cấu hình GPS Geofencing và kết xuất ảnh PNG mã QR. | **Executed Date** | 2026-11-25 |

| Passed | Failed | Untested | N (Normal) | A (Abnormal) | B (Boundary) | Total Test Cases |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **11** | **0** | **0** | **2** | **7** | **2** | **11** |

#### 2) Precondition (Điều kiện tiên quyết & Ràng buộc dữ liệu)

| Field / Thành phần | Condition (Điều kiện hợp lệ & Tiền điều kiện) |
| :--- | :--- |
| **Phân quyền & Dữ liệu nền** | Người gọi đăng nhập với vai trò LECTURER và phải là giảng viên phụ trách lớp học phần đó (chống IDOR). |
| **classGroupId (Mã lớp học phần)** | Bắt buộc nhập (@NotBlank), lớp học phần phải tồn tại và thuộc học kỳ còn hiệu lực (isActive = true). |
| **Thời gian buổi học (CourseLesson)** | Thời điểm tạo mã QR phải nằm trong khung giờ tiết học đang diễn ra của lớp và buổi học chưa từng tạo mã QR trước đó. |
| **durationMinutes (Thời lượng hiệu lực)** | Số nguyên dương (@Positive, >= 1 phút); nếu vượt quá giờ kết thúc buổi học sẽ tự động giới hạn bằng thời điểm kết thúc tiết học. |
| **Tọa độ GPS & Bán kính** | Tùy chọn (latitude, longitude, maxRadiusMeters mặc định 100m); ảnh xuất ra định dạng PNG 300x300px qua ZXing. |

#### 3) Bảng Ma trận Test Case (UTC Specification & Execution Matrix)

| Phân vùng | Hạng mục / Tham số | Giá trị / Điều kiện kiểm chứng | UTCID01 | UTCID02 | UTCID03 | UTCID04 | UTCID05 | UTCID06 | UTCID07 | UTCID08 | UTCID09 | UTCID10 | UTCID11 |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Condition** | **Precondition** | Lớp học phần đang hoạt động, có lịch Buổi 1 (Tiết 1-3: 06:30-09:00 hôm nay), chưa có ph... | **O** |  |  |  |  |  |  |  |  |  |  |
|  |  | Lớp học phần đang hoạt động trong khung giờ Tiết 1-3 (07:00); giảng viên phụ trách mở p... |  | **O** |  |  |  |  |  |  |  |  |  |
|  |  | Lớp học phần đang diễn ra Tiết 1-3 lúc 07:00, chưa tạo mã QR cho buổi học. |  |  | **O** |  |  |  |  |  |  |  |  |
|  |  | Buổi học Tiết 1-3 kết thúc lúc 09:00; đồng hồ hệ thống đang ở 08:20 (còn 40 phút là hết... |  |  |  | **O** |  |  |  |  |  |  |  |
|  |  | Giảng viên đã xác thực JWT hợp lệ gọi API tạo phiên điểm danh. |  |  |  |  | **O** |  |  |  |  |  |  |
|  |  | Giảng viên phụ trách lớp gọi API tạo phiên với thời lượng bằng 0. |  |  |  |  |  | **O** |  |  |  |  |  |
|  |  | Không tồn tại lớp học phần có ID = 999999 trong cơ sở dữ liệu. |  |  |  |  |  |  | **O** |  |  |  |  |
|  |  | Lớp học phần do giảng viên gv.cntt@iuh.edu.vn phụ trách; giảng viên gv.khac@iuh.edu.vn ... |  |  |  |  |  |  |  | **O** |  |  |  |
|  |  | Lớp học phần chỉ có lịch học ca sáng Tiết 1-3 (06:30-09:00); đồng hồ hiện tại là 22:00 ... |  |  |  |  |  |  |  |  | **O** |  |  |
|  |  | Buổi học thứ 1 của lớp học phần đã được giảng viên tạo 1 phiên điểm danh QR trước đó. |  |  |  |  |  |  |  |  |  | **O** |  |
|  |  | Lớp học phần thuộc học kỳ HK1 2024-2025 có ngày kết thúc (endDate) đã qua trong quá khứ. |  |  |  |  |  |  |  |  |  |  | **O** |
| | **Input: `classGroupId`** | `"1"` | **O** |  |  |  |  |  |  |  |  |  |  |
| |  | `"2"` |  | **O** |  |  |  |  |  |  |  |  |  |
| |  | `"3"` |  |  | **O** |  |  |  |  |  |  |  |  |
| |  | `"4"` |  |  |  | **O** |  |  |  |  |  |  |  |
| |  | `"" (rỗng)` |  |  |  |  | **O** |  |  |  |  |  |  |
| |  | `"6"` |  |  |  |  |  | **O** |  |  |  |  |  |
| |  | `"999999"` |  |  |  |  |  |  | **O** |  |  |  |  |
| |  | `"8"` |  |  |  |  |  |  |  | **O** |  |  |  |
| |  | `"9"` |  |  |  |  |  |  |  |  | **O** |  |  |
| |  | `"10"` |  |  |  |  |  |  |  |  |  | **O** |  |
| |  | `"11" (học kỳ đã kết thúc)` |  |  |  |  |  |  |  |  |  |  | **O** |
| | **Input: `durationMinutes`** | `15` | **O** | **O** |  |  | **O** |  | **O** | **O** | **O** | **O** | **O** |
| |  | `1 (biên tối thiểu dương)` |  |  | **O** |  |  |  |  |  |  |  |  |
| |  | `240 (vượt quá giờ kết thúc tiết 3)` |  |  |  | **O** |  |  |  |  |  |  |  |
| |  | `0 (không dương)` |  |  |  |  |  | **O** |  |  |  |  |  |
| | **Input: `gpsConfig`** | `Không bật GPS (latitude=null, longitude=null, maxRadiusMeters=null)` | **O** |  |  |  |  |  |  |  |  |  |  |
| |  | `lat=10.8221, lon=106.6868, maxRadiusMeters=80.0` |  | **O** |  |  |  |  |  |  |  |  |  |
| |  | `Không bật GPS` |  |  | **O** | **O** | **O** | **O** | **O** | **O** | **O** | **O** | **O** |
| | **Input: `callerRoleAndTime`** | `LECTURER phụ trách lớp, lúc 07:00 (trong giờ Tiết 1-3)` | **O** |  |  |  |  |  |  |  |  |  |  |
| |  | `LECTURER phụ trách lớp, lúc 07:00 -> gọi tiếp GET /api/sessions/{id}/qrcode` |  | **O** |  |  |  |  |  |  |  |  |  |
| |  | `LECTURER phụ trách lớp, lúc 07:00` |  |  | **O** |  |  |  |  |  |  |  | **O** |
| |  | `LECTURER phụ trách lớp, lúc 08:20` |  |  |  | **O** |  |  |  |  |  |  |  |
| |  | `LECTURER, lúc 07:00` |  |  |  |  | **O** | **O** | **O** |  |  |  |  |
| |  | `LECTURER khác không phụ trách lớp, lúc 07:00` |  |  |  |  |  |  |  | **O** |  |  |  |
| |  | `LECTURER phụ trách lớp, lúc 22:00 (ngoài giờ học)` |  |  |  |  |  |  |  |  | **O** |  |  |
| |  | `LECTURER phụ trách lớp tạo lần 2 trong cùng Buổi 1, lúc 07:00` |  |  |  |  |  |  |  |  |  | **O** |  |
| **Confirm** | **Return** | Success (HTTP 200) | **O** | **O** | **O** | **O** |  |  |  |  |  |  |  |
|  |  | Fail (HTTP 400) |  |  |  |  | **O** | **O** |  |  | **O** | **O** | **O** |
|  |  | Fail (HTTP 404) |  |  |  |  |  |  | **O** |  |  |  |  |
|  |  | Fail (HTTP 403) |  |  |  |  |  |  |  | **O** |  |  |  |
| | **Exception** | `None` | **O** | **O** | **O** | **O** |  |  |  |  |  |  |  |
| |  | `MethodArgumentNotValidException` |  |  |  |  | **O** | **O** |  |  |  |  |  |
| |  | `ResourceNotFoundException` |  |  |  |  |  |  | **O** |  |  |  |  |
| |  | `AccessDeniedException` |  |  |  |  |  |  |  | **O** |  |  |  |
| |  | `IllegalStateException` |  |  |  |  |  |  |  |  | **O** | **O** |  |
| |  | `IllegalArgumentException` |  |  |  |  |  |  |  |  |  |  | **O** |
| | **Log message** | Tạo phiên QR thành công (status=ACTIVE) | **O** |  | **O** | **O** |  |  |  |  |  |  |  |
| |  | Sinh ảnh QR PNG thành công (PNG_BYTES[length=551]) |  | **O** |  |  |  |  |  |  |  |  |  |
| |  | Validation failed (classGroupId: Class group ID is required) |  |  |  |  | **O** |  |  |  |  |  |  |
| |  | Validation failed (durationMinutes: Duration must be positive) |  |  |  |  |  | **O** |  |  |  |  |  |
| |  | Course not found: 999999 |  |  |  |  |  |  | **O** |  |  |  |  |
| |  | Bạn không phải giảng viên phụ trách lớp học phần này! |  |  |  |  |  |  |  | **O** |  |  |  |
| |  | Chỉ được phép tạo mã QR trong thời gian tiết học của lớp này! Buổi học tiếp theo: Buổi ... |  |  |  |  |  |  |  |  | **O** |  |  |
| |  | Buổi học thứ 1 đã được tạo mã QR. Mỗi buổi học chỉ được tạo 1 mã duy nhất! |  |  |  |  |  |  |  |  |  | **O** |  |
| |  | Học phần này đã kết thúc (hết hạn học kỳ), không thể tạo thêm phiên điểm danh! |  |  |  |  |  |  |  |  |  |  | **O** |
| **Result** | **Type (N/A/B)** | Normal / Abnormal / Boundary | **N** | **N** | **B** | **B** | **A** | **A** | **A** | **A** | **A** | **A** | **A** |
| | **Passed/Failed** | P : Passed, F : Failed | **P** | **P** | **P** | **P** | **P** | **P** | **P** | **P** | **P** | **P** | **P** |
| | **Executed Date** | Ngày chạy kiểm thử tự động | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 |
| | **Defect ID** | Mã lỗi ghi nhận (nếu Failed) | - | - | - | - | - | - | - | - | - | - | - |

#### 4) Chi tiết dữ liệu thực thi từng Test Case (Input / Return / Exception / Log)

| Test Case ID | Loại | Precondition | Input chi tiết | Return (Thực tế) | Exception (Thực tế) | Log Message (Thực tế) | Kết quả | Defect ID |
| :---: | :---: | :--- | :--- | :--- | :--- | :--- | :---: | :---: |
| `UTCID01` | **N** | Lớp học phần đang hoạt động, có lịch Buổi 1 (Tiết 1-3: 06:30-09:00 hôm nay), chưa có phiên QR. | `classGroupId`="1"; `durationMinutes`=15; `gpsConfig`=Không bật GPS (latitude=null, longitude=null, maxRadiusMeters=null); `callerRoleAndTime`=LECTURER phụ trách lớp, lúc 07:00 (trong giờ Tiết 1-3) | Success (HTTP 200) | `None` | Tạo phiên QR thành công (status=ACTIVE) | PASS (`P`) | - |
| `UTCID02` | **N** | Lớp học phần đang hoạt động trong khung giờ Tiết 1-3 (07:00); giảng viên phụ trách mở phiên bật GPS và tải ảnh QR. | `classGroupId`="2"; `durationMinutes`=15; `gpsConfig`=lat=10.8221, lon=106.6868, maxRadiusMeters=80.0; `callerRoleAndTime`=LECTURER phụ trách lớp, lúc 07:00 -> gọi tiếp GET /api/sessions/{id}/qrcode | Success (HTTP 200) | `None` | Sinh ảnh QR PNG thành công (PNG_BYTES[length=551]) | PASS (`P`) | - |
| `UTCID03` | **B** | Lớp học phần đang diễn ra Tiết 1-3 lúc 07:00, chưa tạo mã QR cho buổi học. | `classGroupId`="3"; `durationMinutes`=1 (biên tối thiểu dương); `gpsConfig`=Không bật GPS; `callerRoleAndTime`=LECTURER phụ trách lớp, lúc 07:00 | Success (HTTP 200) | `None` | Tạo phiên QR thành công (status=ACTIVE) | PASS (`P`) | - |
| `UTCID04` | **B** | Buổi học Tiết 1-3 kết thúc lúc 09:00; đồng hồ hệ thống đang ở 08:20 (còn 40 phút là hết tiết). | `classGroupId`="4"; `durationMinutes`=240 (vượt quá giờ kết thúc tiết 3); `gpsConfig`=Không bật GPS; `callerRoleAndTime`=LECTURER phụ trách lớp, lúc 08:20 | Success (HTTP 200) | `None` | Tạo phiên QR thành công (status=ACTIVE) | PASS (`P`) | - |
| `UTCID05` | **A** | Giảng viên đã xác thực JWT hợp lệ gọi API tạo phiên điểm danh. | `classGroupId`="" (rỗng); `durationMinutes`=15; `gpsConfig`=Không bật GPS; `callerRoleAndTime`=LECTURER, lúc 07:00 | Fail (HTTP 400) | `MethodArgumentNotValidException` | Validation failed (classGroupId: Class group ID is required) | PASS (`P`) | - |
| `UTCID06` | **A** | Giảng viên phụ trách lớp gọi API tạo phiên với thời lượng bằng 0. | `classGroupId`="6"; `durationMinutes`=0 (không dương); `gpsConfig`=Không bật GPS; `callerRoleAndTime`=LECTURER, lúc 07:00 | Fail (HTTP 400) | `MethodArgumentNotValidException` | Validation failed (durationMinutes: Duration must be positive) | PASS (`P`) | - |
| `UTCID07` | **A** | Không tồn tại lớp học phần có ID = 999999 trong cơ sở dữ liệu. | `classGroupId`="999999"; `durationMinutes`=15; `gpsConfig`=Không bật GPS; `callerRoleAndTime`=LECTURER, lúc 07:00 | Fail (HTTP 404) | `ResourceNotFoundException` | Course not found: 999999 | PASS (`P`) | - |
| `UTCID08` | **A** | Lớp học phần do giảng viên gv.cntt@iuh.edu.vn phụ trách; giảng viên gv.khac@iuh.edu.vn gọi tạo QR. | `classGroupId`="8"; `durationMinutes`=15; `gpsConfig`=Không bật GPS; `callerRoleAndTime`=LECTURER khác không phụ trách lớp, lúc 07:00 | Fail (HTTP 403) | `AccessDeniedException` | Bạn không phải giảng viên phụ trách lớp học phần này! | PASS (`P`) | - |
| `UTCID09` | **A** | Lớp học phần chỉ có lịch học ca sáng Tiết 1-3 (06:30-09:00); đồng hồ hiện tại là 22:00 tối. | `classGroupId`="9"; `durationMinutes`=15; `gpsConfig`=Không bật GPS; `callerRoleAndTime`=LECTURER phụ trách lớp, lúc 22:00 (ngoài giờ học) | Fail (HTTP 400) | `IllegalStateException` | Chỉ được phép tạo mã QR trong thời gian tiết học của lớp này! Buổi học tiếp theo: Buổi 2 - Ngày 02/12/2026, Tiết 1-3 (06:30 - 09:00) | PASS (`P`) | - |
| `UTCID10` | **A** | Buổi học thứ 1 của lớp học phần đã được giảng viên tạo 1 phiên điểm danh QR trước đó. | `classGroupId`="10"; `durationMinutes`=15; `gpsConfig`=Không bật GPS; `callerRoleAndTime`=LECTURER phụ trách lớp tạo lần 2 trong cùng Buổi 1, lúc 07:00 | Fail (HTTP 400) | `IllegalStateException` | Buổi học thứ 1 đã được tạo mã QR. Mỗi buổi học chỉ được tạo 1 mã duy nhất! | PASS (`P`) | - |
| `UTCID11` | **A** | Lớp học phần thuộc học kỳ HK1 2024-2025 có ngày kết thúc (endDate) đã qua trong quá khứ. | `classGroupId`="11" (học kỳ đã kết thúc); `durationMinutes`=15; `gpsConfig`=Không bật GPS; `callerRoleAndTime`=LECTURER phụ trách lớp, lúc 07:00 | Fail (HTTP 400) | `IllegalArgumentException` | Học phần này đã kết thúc (hết hạn học kỳ), không thể tạo thêm phiên điểm danh! | PASS (`P`) | - |

---

## Chức năng 3. Quét mã QR

### 3. Hàm kiểm thử: `Quét mã QR điểm danh sinh viên` (`AttendanceController.submitAttendance / AttendanceService.recordAttendance`)

#### 1) Thông tin chung & Thống kê Test Case

| Function Code | `AttendanceController.submitAttendance / AttendanceService.recordAttendance` | Function Name | Quét mã QR điểm danh sinh viên |
| :--- | :--- | :--- | :--- |
| **Created By** | Đặng Gia Bảo (`baodang96`) | **Executed By** | Automated Test Runner (JUnit 5) |
| **Lines of code** | 88 | **Lack of test cases** | 0 |
| **Test requirement** | Kiểm tra sinh viên quét mã QR / nhập mã PIN điểm danh, đối chiếu danh sách lớp, khoảng cách GPS Haversine, chống điểm danh hộ theo Device ID và chống điểm danh trùng. | **Executed Date** | 2026-11-25 |

| Passed | Failed | Untested | N (Normal) | A (Abnormal) | B (Boundary) | Total Test Cases |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **13** | **0** | **0** | **3** | **7** | **3** | **13** |

#### 2) Precondition (Điều kiện tiên quyết & Ràng buộc dữ liệu)

| Field / Thành phần | Condition (Điều kiện hợp lệ & Tiền điều kiện) |
| :--- | :--- |
| **Phân quyền & Ghi danh** | Người gọi có vai trò STUDENT và đã có bản ghi ghi danh hợp lệ trong lớp học phần của phiên điểm danh. |
| **qrToken / Mã PIN** | Bắt buộc nhập (@NotBlank); hỗ trợ mã UUID gốc, URL chứa ?token=... hoặc mã dự phòng PIN_6so; phiên phải đang ACTIVE hoặc REOPENED và chưa quá hạn qrExpiresAt. |
| **Tọa độ GPS (latitude, longitude)** | Bắt buộc cung cấp khi phiên bật Geofencing; khoảng cách Haversine tới tâm phòng học phải <= maxRadiusMeters. |
| **deviceId & Chống gian lận** | Mỗi thiết bị (deviceId) chỉ được điểm danh cho tối đa 1 sinh viên trong cùng phiên; mỗi sinh viên chỉ được điểm danh 1 lần/phiên. |

#### 3) Bảng Ma trận Test Case (UTC Specification & Execution Matrix)

| Phân vùng | Hạng mục / Tham số | Giá trị / Điều kiện kiểm chứng | UTCID01 | UTCID02 | UTCID03 | UTCID04 | UTCID05 | UTCID06 | UTCID07 | UTCID08 | UTCID09 | UTCID10 | UTCID11 | UTCID12 | UTCID13 |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Condition** | **Precondition** | Phiên điểm danh đang ở trạng thái ACTIVE, không bật GPS; sinh viên đã đăng ký lớp học p... | **O** |  |  |  |  |  |  |  |  |  |  |  |  |
|  |  | Phiên điểm danh đang ACTIVE; mã PIN 6 số sinh từ qrToken hiện hành; sinh viên thuộc dan... |  | **O** |  |  |  |  |  |  |  |  |  |  |  |
|  |  | Phiên điểm danh ban đầu đã hết hạn và được giảng viên gia hạn mở lại (status=REOPENED);... |  |  | **O** |  |  |  |  |  |  |  |  |  |  |
|  |  | Phiên ACTIVE bật Geofencing tâm (10.8221, 106.6868), bán kính 100m; sinh viên đã đăng k... |  |  |  | **O** | **O** | **O** |  |  |  |  |  |  |  |
|  |  | Sinh viên đã đăng nhập gọi POST /api/attendance với qrToken rỗng. |  |  |  |  |  |  | **O** |  |  |  |  |  |  |
|  |  | Không tồn tại phiên điểm danh nào mang mã "invalid-uuid-token" trong cơ sở dữ liệu. |  |  |  |  |  |  |  | **O** |  |  |  |  |  |
|  |  | Phiên điểm danh mở lúc 07:00 với thời lượng 10 phút (hết hạn lúc 07:10); sinh viên quét... |  |  |  |  |  |  |  |  | **O** |  |  |  |  |
|  |  | Phiên điểm danh đang ACTIVE; tài khoản sinh viên sv.outsider@student.iuh.edu.vn không đ... |  |  |  |  |  |  |  |  |  | **O** |  |  |  |
|  |  | Phiên điểm danh đang ACTIVE và có bật Geofencing (bán kính 100m); sinh viên thuộc lớp n... |  |  |  |  |  |  |  |  |  |  | **O** |  |  |
|  |  | Sinh viên 1 (MSSV 21010012) đã điểm danh thành công trên thiết bị "DEV-SHARED"; Sinh vi... |  |  |  |  |  |  |  |  |  |  |  | **O** |  |
|  |  | Sinh viên đã điểm danh thành công trong phiên hiện tại, tiếp tục gửi yêu cầu điểm danh ... |  |  |  |  |  |  |  |  |  |  |  |  | **O** |
| | **Input: `qrToken`** | `"058c6cb8-8dbb-4312-90d5-c55a87f8d39d" (ACTIVE)` | **O** |  |  |  |  |  |  |  |  |  |  |  |  |
| |  | `"PIN_375762"` |  | **O** |  |  |  |  |  |  |  |  |  |  |  |
| |  | `"e8301b52-185f-414a-bedd-b2e3bfe0fb15" (REOPENED)` |  |  | **O** |  |  |  |  |  |  |  |  |  |  |
| |  | `"b64a34b0-5b19-4914-98cf-cddbad0d35bc"` |  |  |  | **O** |  |  |  |  |  |  |  |  |  |
| |  | `"09c8365a-370d-4527-93b9-922e87cf7f95"` |  |  |  |  | **O** |  |  |  |  |  |  |  |  |
| |  | `"b94e6340-e3c4-4591-afd7-553a3f951c40"` |  |  |  |  |  | **O** |  |  |  |  |  |  |  |
| |  | `"" (rỗng)` |  |  |  |  |  |  | **O** |  |  |  |  |  |  |
| |  | `"invalid-uuid-token"` |  |  |  |  |  |  |  | **O** |  |  |  |  |  |
| |  | `"d89d5d71-5ebe-41c9-9416-e54dd6f06d71" (đã quá hạn lúc 07:10)` |  |  |  |  |  |  |  |  | **O** |  |  |  |  |
| |  | `"86d2f06c-e258-4f1d-86d7-8974a48a270f"` |  |  |  |  |  |  |  |  |  | **O** |  |  |  |
| |  | `"175f7784-3a44-476c-a371-dc932bd615cd"` |  |  |  |  |  |  |  |  |  |  | **O** |  |  |
| |  | `"48bb9fa4-0c22-40ba-accf-1ababc312aa7"` |  |  |  |  |  |  |  |  |  |  |  | **O** |  |
| |  | `"f6fa431a-970e-47f8-8092-2a1e3c21b132"` |  |  |  |  |  |  |  |  |  |  |  |  | **O** |
| | **Input: `studentEnrollment`** | `Đã đăng ký lớp học phần` | **O** | **O** | **O** | **O** | **O** | **O** |  |  | **O** |  | **O** |  |  |
| |  | `N/A` |  |  |  |  |  |  | **O** | **O** |  |  |  |  |  |
| |  | `Chưa đăng ký lớp học phần` |  |  |  |  |  |  |  |  |  | **O** |  |  |  |
| |  | `Sinh viên 2 đã đăng ký lớp học phần` |  |  |  |  |  |  |  |  |  |  |  | **O** |  |
| |  | `Đã đăng ký lớp học phần và đã điểm danh lần 1` |  |  |  |  |  |  |  |  |  |  |  |  | **O** |
| | **Input: `gpsCoordinates`** | `latitude=null, longitude=null` | **O** | **O** | **O** |  |  |  | **O** | **O** | **O** | **O** |  | **O** | **O** |
| |  | `lat=10.8221, lon=106.6868 (khoảng cách 0m <= 100m)` |  |  |  | **O** |  |  |  |  |  |  |  |  |  |
| |  | `lat=10.82295, lon=106.6868 (khoảng cách ~94.5m <= 100m)` |  |  |  |  | **O** |  |  |  |  |  |  |  |  |
| |  | `lat=10.82305, lon=106.6868 (khoảng cách ~105.6m > 100m)` |  |  |  |  |  | **O** |  |  |  |  |  |  |  |
| |  | `latitude=null, longitude=null (thiếu GPS)` |  |  |  |  |  |  |  |  |  |  | **O** |  |  |
| | **Input: `deviceId`** | `"DEV-01"` | **O** |  |  |  |  |  |  |  |  |  |  |  |  |
| |  | `"DEV-PIN-02"` |  | **O** |  |  |  |  |  |  |  |  |  |  |  |
| |  | `"DEV-LATE-03"` |  |  | **O** |  |  |  |  |  |  |  |  |  |  |
| |  | `"DEV-GEO-04"` |  |  |  | **O** |  |  |  |  |  |  |  |  |  |
| |  | `"DEV-GEO-05"` |  |  |  |  | **O** |  |  |  |  |  |  |  |  |
| |  | `"DEV-GEO-06"` |  |  |  |  |  | **O** |  |  |  |  |  |  |  |
| |  | `"DEV-07"` |  |  |  |  |  |  | **O** |  |  |  |  |  |  |
| |  | `"DEV-08"` |  |  |  |  |  |  |  | **O** |  |  |  |  |  |
| |  | `"DEV-09"` |  |  |  |  |  |  |  |  | **O** |  |  |  |  |
| |  | `"DEV-10"` |  |  |  |  |  |  |  |  |  | **O** |  |  |  |
| |  | `"DEV-11"` |  |  |  |  |  |  |  |  |  |  | **O** |  |  |
| |  | `"DEV-SHARED" (trùng thiết bị với Sinh viên 1)` |  |  |  |  |  |  |  |  |  |  |  | **O** |  |
| |  | `"DEV-DUP-13"` |  |  |  |  |  |  |  |  |  |  |  |  | **O** |
| **Confirm** | **Return** | Success (HTTP 200) | **O** | **O** | **O** | **O** | **O** |  |  |  |  |  |  |  |  |
|  |  | Fail (HTTP 400) |  |  |  |  |  | **O** | **O** |  | **O** | **O** | **O** | **O** |  |
|  |  | Fail (HTTP 404) |  |  |  |  |  |  |  | **O** |  |  |  |  |  |
|  |  | Fail (HTTP 409) |  |  |  |  |  |  |  |  |  |  |  |  | **O** |
| | **Exception** | `None` | **O** | **O** | **O** | **O** | **O** |  |  |  |  |  |  |  |  |
| |  | `IllegalArgumentException` |  |  |  |  |  | **O** |  |  |  | **O** | **O** | **O** |  |
| |  | `MethodArgumentNotValidException` |  |  |  |  |  |  | **O** |  |  |  |  |  |  |
| |  | `ResourceNotFoundException` |  |  |  |  |  |  |  | **O** |  |  |  |  |  |
| |  | `SessionExpiredException` |  |  |  |  |  |  |  |  | **O** |  |  |  |  |
| |  | `DuplicateAttendanceException` |  |  |  |  |  |  |  |  |  |  |  |  | **O** |
| | **Log message** | Điểm danh thành công | **O** | **O** |  | **O** | **O** |  |  |  |  |  |  |  |  |
| |  | Điểm danh thành công (Ghi nhận đi học muộn) |  |  | **O** |  |  |  |  |  |  |  |  |  |  |
| |  | Bạn đang ở ngoài khu vực phòng học (khoảng cách: 106m, bán kính cho phép: 100m). Vui lò... |  |  |  |  |  | **O** |  |  |  |  |  |  |  |
| |  | Validation failed (qrToken: QR token is required) |  |  |  |  |  |  | **O** |  |  |  |  |  |  |
| |  | Mã QR hoặc PIN không hợp lệ |  |  |  |  |  |  |  | **O** |  |  |  |  |  |
| |  | Mã QR điểm danh đã hết hạn |  |  |  |  |  |  |  |  | **O** |  |  |  |  |
| |  | Bạn không thuộc lớp học này, không thể điểm danh |  |  |  |  |  |  |  |  |  | **O** |  |  |  |
| |  | Phiên điểm danh này yêu cầu bật GPS. Vui lòng bật định vị trên thiết bị để điểm danh. |  |  |  |  |  |  |  |  |  |  | **O** |  |  |
| |  | Thiết bị này đã được sử dụng để điểm danh cho sinh viên khác (Sinh Viên Một - MSSV: 210... |  |  |  |  |  |  |  |  |  |  |  | **O** |  |
| |  | Attendance already recorded for this session |  |  |  |  |  |  |  |  |  |  |  |  | **O** |
| **Result** | **Type (N/A/B)** | Normal / Abnormal / Boundary | **N** | **N** | **N** | **B** | **B** | **B** | **A** | **A** | **A** | **A** | **A** | **A** | **A** |
| | **Passed/Failed** | P : Passed, F : Failed | **P** | **P** | **P** | **P** | **P** | **P** | **P** | **P** | **P** | **P** | **P** | **P** | **P** |
| | **Executed Date** | Ngày chạy kiểm thử tự động | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 |
| | **Defect ID** | Mã lỗi ghi nhận (nếu Failed) | - | - | - | - | - | - | - | - | - | - | - | - | - |

#### 4) Chi tiết dữ liệu thực thi từng Test Case (Input / Return / Exception / Log)

| Test Case ID | Loại | Precondition | Input chi tiết | Return (Thực tế) | Exception (Thực tế) | Log Message (Thực tế) | Kết quả | Defect ID |
| :---: | :---: | :--- | :--- | :--- | :--- | :--- | :---: | :---: |
| `UTCID01` | **N** | Phiên điểm danh đang ở trạng thái ACTIVE, không bật GPS; sinh viên đã đăng ký lớp học phần. | `qrToken`="058c6cb8-8dbb-4312-90d5-c55a87f8d39d" (ACTIVE); `studentEnrollment`=Đã đăng ký lớp học phần; `gpsCoordinates`=latitude=null, longitude=null; `deviceId`="DEV-01" | Success (HTTP 200) | `None` | Điểm danh thành công | PASS (`P`) | - |
| `UTCID02` | **N** | Phiên điểm danh đang ACTIVE; mã PIN 6 số sinh từ qrToken hiện hành; sinh viên thuộc danh sách lớp. | `qrToken`="PIN_375762"; `studentEnrollment`=Đã đăng ký lớp học phần; `gpsCoordinates`=latitude=null, longitude=null; `deviceId`="DEV-PIN-02" | Success (HTTP 200) | `None` | Điểm danh thành công | PASS (`P`) | - |
| `UTCID03` | **N** | Phiên điểm danh ban đầu đã hết hạn và được giảng viên gia hạn mở lại (status=REOPENED); sinh viên thuộc lớp. | `qrToken`="e8301b52-185f-414a-bedd-b2e3bfe0fb15" (REOPENED); `studentEnrollment`=Đã đăng ký lớp học phần; `gpsCoordinates`=latitude=null, longitude=null; `deviceId`="DEV-LATE-03" | Success (HTTP 200) | `None` | Điểm danh thành công (Ghi nhận đi học muộn) | PASS (`P`) | - |
| `UTCID04` | **B** | Phiên ACTIVE bật Geofencing tâm (10.8221, 106.6868), bán kính 100m; sinh viên đã đăng ký lớp. | `qrToken`="b64a34b0-5b19-4914-98cf-cddbad0d35bc"; `studentEnrollment`=Đã đăng ký lớp học phần; `gpsCoordinates`=lat=10.8221, lon=106.6868 (khoảng cách 0m <= 100m); `deviceId`="DEV-GEO-04" | Success (HTTP 200) | `None` | Điểm danh thành công | PASS (`P`) | - |
| `UTCID05` | **B** | Phiên ACTIVE bật Geofencing tâm (10.8221, 106.6868), bán kính 100m; sinh viên đã đăng ký lớp. | `qrToken`="09c8365a-370d-4527-93b9-922e87cf7f95"; `studentEnrollment`=Đã đăng ký lớp học phần; `gpsCoordinates`=lat=10.82295, lon=106.6868 (khoảng cách ~94.5m <= 100m); `deviceId`="DEV-GEO-05" | Success (HTTP 200) | `None` | Điểm danh thành công | PASS (`P`) | - |
| `UTCID06` | **B** | Phiên ACTIVE bật Geofencing tâm (10.8221, 106.6868), bán kính 100m; sinh viên đã đăng ký lớp. | `qrToken`="b94e6340-e3c4-4591-afd7-553a3f951c40"; `studentEnrollment`=Đã đăng ký lớp học phần; `gpsCoordinates`=lat=10.82305, lon=106.6868 (khoảng cách ~105.6m > 100m); `deviceId`="DEV-GEO-06" | Fail (HTTP 400) | `IllegalArgumentException` | Bạn đang ở ngoài khu vực phòng học (khoảng cách: 106m, bán kính cho phép: 100m). Vui lòng di chuyển vào phòng học để điểm danh. | PASS (`P`) | - |
| `UTCID07` | **A** | Sinh viên đã đăng nhập gọi POST /api/attendance với qrToken rỗng. | `qrToken`="" (rỗng); `studentEnrollment`=N/A; `gpsCoordinates`=latitude=null, longitude=null; `deviceId`="DEV-07" | Fail (HTTP 400) | `MethodArgumentNotValidException` | Validation failed (qrToken: QR token is required) | PASS (`P`) | - |
| `UTCID08` | **A** | Không tồn tại phiên điểm danh nào mang mã "invalid-uuid-token" trong cơ sở dữ liệu. | `qrToken`="invalid-uuid-token"; `studentEnrollment`=N/A; `gpsCoordinates`=latitude=null, longitude=null; `deviceId`="DEV-08" | Fail (HTTP 404) | `ResourceNotFoundException` | Mã QR hoặc PIN không hợp lệ | PASS (`P`) | - |
| `UTCID09` | **A** | Phiên điểm danh mở lúc 07:00 với thời lượng 10 phút (hết hạn lúc 07:10); sinh viên quét mã lúc 07:15. | `qrToken`="d89d5d71-5ebe-41c9-9416-e54dd6f06d71" (đã quá hạn lúc 07:10); `studentEnrollment`=Đã đăng ký lớp học phần; `gpsCoordinates`=latitude=null, longitude=null; `deviceId`="DEV-09" | Fail (HTTP 400) | `SessionExpiredException` | Mã QR điểm danh đã hết hạn | PASS (`P`) | - |
| `UTCID10` | **A** | Phiên điểm danh đang ACTIVE; tài khoản sinh viên sv.outsider@student.iuh.edu.vn không đăng ký học phần này. | `qrToken`="86d2f06c-e258-4f1d-86d7-8974a48a270f"; `studentEnrollment`=Chưa đăng ký lớp học phần; `gpsCoordinates`=latitude=null, longitude=null; `deviceId`="DEV-10" | Fail (HTTP 400) | `IllegalArgumentException` | Bạn không thuộc lớp học này, không thể điểm danh | PASS (`P`) | - |
| `UTCID11` | **A** | Phiên điểm danh đang ACTIVE và có bật Geofencing (bán kính 100m); sinh viên thuộc lớp nhưng tắt GPS. | `qrToken`="175f7784-3a44-476c-a371-dc932bd615cd"; `studentEnrollment`=Đã đăng ký lớp học phần; `gpsCoordinates`=latitude=null, longitude=null (thiếu GPS); `deviceId`="DEV-11" | Fail (HTTP 400) | `IllegalArgumentException` | Phiên điểm danh này yêu cầu bật GPS. Vui lòng bật định vị trên thiết bị để điểm danh. | PASS (`P`) | - |
| `UTCID12` | **A** | Sinh viên 1 (MSSV 21010012) đã điểm danh thành công trên thiết bị "DEV-SHARED"; Sinh viên 2 dùng lại cùng thiết bị này. | `qrToken`="48bb9fa4-0c22-40ba-accf-1ababc312aa7"; `studentEnrollment`=Sinh viên 2 đã đăng ký lớp học phần; `gpsCoordinates`=latitude=null, longitude=null; `deviceId`="DEV-SHARED" (trùng thiết bị với Sinh viên 1) | Fail (HTTP 400) | `IllegalArgumentException` | Thiết bị này đã được sử dụng để điểm danh cho sinh viên khác (Sinh Viên Một - MSSV: 21010012) trong buổi học này! Mỗi thiết bị chỉ được phép điểm danh cho 1 tài khoản sinh viên duy nhất. | PASS (`P`) | - |
| `UTCID13` | **A** | Sinh viên đã điểm danh thành công trong phiên hiện tại, tiếp tục gửi yêu cầu điểm danh lần 2. | `qrToken`="f6fa431a-970e-47f8-8092-2a1e3c21b132"; `studentEnrollment`=Đã đăng ký lớp học phần và đã điểm danh lần 1; `gpsCoordinates`=latitude=null, longitude=null; `deviceId`="DEV-DUP-13" | Fail (HTTP 409) | `DuplicateAttendanceException` | Attendance already recorded for this session | PASS (`P`) | - |

---

## Chức năng 4. Tạo lớp học phần mới

### 4. Hàm kiểm thử: `Tạo lớp học phần mới` (`UserController.createClassGroup / UserService.createCourseSection`)

#### 1) Thông tin chung & Thống kê Test Case

| Function Code | `UserController.createClassGroup / UserService.createCourseSection` | Function Name | Tạo lớp học phần mới |
| :--- | :--- | :--- | :--- |
| **Created By** | Đặng Gia Bảo (`baodang96`) | **Executed By** | Automated Test Runner (JUnit 5) |
| **Lines of code** | 145 | **Lack of test cases** | 0 |
| **Test requirement** | Kiểm tra quản trị viên khởi tạo lớp học phần gắn với môn học, học kỳ, giảng viên, kiểm tra trùng tên lớp trong cùng kỳ/môn và khởi tạo lịch buổi học. | **Executed Date** | 2026-11-25 |

| Passed | Failed | Untested | N (Normal) | A (Abnormal) | B (Boundary) | Total Test Cases |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **9** | **1** | **0** | **2** | **6** | **2** | **10** |

#### 2) Precondition (Điều kiện tiên quyết & Ràng buộc dữ liệu)

| Field / Thành phần | Condition (Điều kiện hợp lệ & Tiền điều kiện) |
| :--- | :--- |
| **Phân quyền** | Chỉ Quản trị viên (ROLE_ADMIN) mới được phép khởi tạo lớp học phần mới. |
| **name (Tên lớp học phần)** | Bắt buộc nhập, không được để trống và không được trùng tên trong cùng Học kỳ (semesterId) và Môn học (subjectId). |
| **subjectId & semesterId** | Môn học phải tồn tại trong CSDL; học kỳ hợp lệ (nếu trống hệ thống lấy học kỳ mặc định). |
| **totalSessions & totalPeriods** | Số nguyên dương (mặc định 15 buổi, 45 tiết); nếu truyền kèm danh sách lessons thì số buổi và tổng số tiết phải khớp tuyệt đối. |

#### 3) Bảng Ma trận Test Case (UTC Specification & Execution Matrix)

| Phân vùng | Hạng mục / Tham số | Giá trị / Điều kiện kiểm chứng | UTCID01 | UTCID02 | UTCID03 | UTCID04 | UTCID05 | UTCID06 | UTCID07 | UTCID08 | UTCID09 | UTCID10 |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Condition** | **Precondition** | Đã khởi tạo tài khoản ADMIN, giảng viên GV001, môn học CS201 và học kỳ HK2-2026 đang ho... | **O** |  |  |  |  |  |  |  |  |  |
|  |  | Đã khởi tạo tài khoản ADMIN, giảng viên phụ trách, môn học CS201 (chưa có lớp nào) và h... |  | **O** |  |  |  |  |  |  |  |  |
|  |  | Đã khởi tạo tài khoản ADMIN, giảng viên, môn học CS201 và học kỳ HK2-2026. |  |  | **O** | **O** |  |  |  | **O** |  | **O** |
|  |  | Đã khởi tạo tài khoản ADMIN, môn học CS201 và học kỳ HK2-2026. |  |  |  |  | **O** |  |  |  |  |  |
|  |  | Trong CSDL đã tồn tại lớp học phần tên "DHKTPM17A - Nhóm 1" thuộc môn CS201 và học kỳ H... |  |  |  |  |  | **O** |  |  |  |  |
|  |  | Đã đăng nhập quyền ADMIN; bảng subjects đang trống (subjectRepository.deleteAll()). |  |  |  |  |  |  | **O** |  |  |  |
|  |  | Người dùng đăng nhập với vai trò LECTURER (không có quyền ROLE_ADMIN). |  |  |  |  |  |  |  |  | **O** |  |
| | **Input: `name`** | `"DHKTPM17A - Nhóm 1" (code="CS201-01")` | **O** |  |  |  |  |  |  |  |  |  |
| |  | `"DHKTPM17B - Nhóm 2" (code=null)` |  | **O** |  |  |  |  |  |  |  |  |
| |  | `"Chuyên đề - Nhóm 1"` |  |  | **O** |  |  |  |  |  |  |  |
| |  | `"N1" (độ dài biên dưới 2 ký tự)` |  |  |  | **O** |  |  |  |  |  |  |
| |  | `"" (chuỗi rỗng)` |  |  |  |  | **O** |  |  |  |  |  |
| |  | `"DHKTPM17A - Nhóm 1" (trùng tên)` |  |  |  |  |  | **O** |  |  |  |  |
| |  | `"DHKTPM17A - Nhóm 1"` |  |  |  |  |  |  | **O** |  |  |  |
| |  | `"DHKTPM17A - Lệch buổi"` |  |  |  |  |  |  |  | **O** |  |  |
| |  | `"DHKTPM17A - Nhóm GV Tạo"` |  |  |  |  |  |  |  |  | **O** |  |
| |  | `"DHKTPM17A - Số buổi âm"` |  |  |  |  |  |  |  |  |  | **O** |
| | **Input: `subjectId & semesterId`** | `subjectId=23 (CS201), semesterId=23 (HK2-2026)` | **O** |  |  |  |  |  |  |  |  |  |
| |  | `subjectId=24 (CS201), semesterId=24` |  | **O** |  |  |  |  |  |  |  |  |
| |  | `subjectId=25, semesterId=25` |  |  | **O** |  |  |  |  |  |  |  |
| |  | `subjectId=26, semesterId=26` |  |  |  | **O** |  |  |  |  |  |  |
| |  | `subjectId=27, semesterId=27` |  |  |  |  | **O** |  |  |  |  |  |
| |  | `subjectId=28 (CS201), semesterId=28 (HK2-2026)` |  |  |  |  |  | **O** |  |  |  |  |
| |  | `subjectId="99999" (không tồn tại), semesterId=29` |  |  |  |  |  |  | **O** |  |  |  |
| |  | `subjectId=29, semesterId=30` |  |  |  |  |  |  |  | **O** |  |  |
| |  | `subjectId=30, semesterId=31` |  |  |  |  |  |  |  |  | **O** |  |
| |  | `subjectId=31, semesterId=32` |  |  |  |  |  |  |  |  |  | **O** |
| | **Input: `totalSessions / totalPeriods`** | `totalSessions=3, totalPeriods=9` | **O** |  |  |  |  |  |  | **O** |  |  |
| |  | `null / null (mặc định 15 buổi / 45 tiết)` |  | **O** |  |  |  |  |  |  |  |  |
| |  | `totalSessions=1, totalPeriods=1 (biên tối thiểu)` |  |  | **O** |  |  |  |  |  |  |  |
| |  | `mặc định (15 / 45)` |  |  |  | **O** |  |  |  |  |  |  |
| |  | `15 / 45` |  |  |  |  | **O** | **O** | **O** |  | **O** |  |
| |  | `totalSessions=-5 (số âm không hợp lệ)` |  |  |  |  |  |  |  |  |  | **O** |
| | **Input: `lessons / callerRole`** | `3 buổi hợp lệ (mỗi buổi 3 tiết ca Sáng) / ADMIN` | **O** |  |  |  |  |  |  |  |  |  |
| |  | `lessons=null / ADMIN` |  | **O** |  | **O** | **O** | **O** | **O** |  |  | **O** |
| |  | `1 buổi học 1 tiết (startPeriod=1, numPeriods=1) / ADMIN` |  |  | **O** |  |  |  |  |  |  |  |
| |  | `Danh sách lessons chỉ có 2 buổi (không khớp 3 buổi) / ADMIN` |  |  |  |  |  |  |  | **O** |  |  |
| |  | `lessons=null / LECTURER` |  |  |  |  |  |  |  |  | **O** |  |
| **Confirm** | **Return** | Success (HTTP 200) | **O** | **O** | **O** | **O** |  |  |  |  |  | **O** |
|  |  | Fail (HTTP 400) |  |  |  |  | **O** | **O** | **O** | **O** |  |  |
|  |  | Fail (HTTP 403) |  |  |  |  |  |  |  |  | **O** |  |
| | **Exception** | `None` | **O** | **O** | **O** | **O** |  |  |  |  |  | **O** |
| |  | `IllegalArgumentException` |  |  |  |  | **O** | **O** | **O** | **O** |  |  |
| |  | `AccessDeniedException` |  |  |  |  |  |  |  |  | **O** |  |
| | **Log message** | Tạo lớp học phần thành công (code=CS201-01, name=DHKTPM17A - Nhóm 1) | **O** |  |  |  |  |  |  |  |  |  |
| |  | Tạo lớp học phần thành công (code=CS201-01, name=DHKTPM17B - Nhóm 2) |  | **O** |  |  |  |  |  |  |  |  |
| |  | Tạo lớp học phần thành công (code=CS201-01, name=Chuyên đề - Nhóm 1) |  |  | **O** |  |  |  |  |  |  |  |
| |  | Tạo lớp học phần thành công (code=CS201-01, name=N1) |  |  |  | **O** |  |  |  |  |  |  |
| |  | Vui lòng nhập tên lớp học phần! |  |  |  |  | **O** |  |  |  |  |  |
| |  | Trong cùng học kỳ và môn học, tên lớp học phần không được trùng nhau! |  |  |  |  |  | **O** |  |  |  |  |
| |  | Vui lòng chọn môn học hợp lệ hoặc tạo môn học mới! |  |  |  |  |  |  | **O** |  |  |  |
| |  | Số lượng buổi học trong file (2 buổi) không khớp với Tổng số buổi học của lớp (3 buổi)! |  |  |  |  |  |  |  | **O** |  |  |
| |  | Access Denied |  |  |  |  |  |  |  |  | **O** |  |
| |  | Tạo lớp học phần thành công (code=CS201-01, name=DHKTPM17A - Số buổi âm) |  |  |  |  |  |  |  |  |  | **O** |
| **Result** | **Type (N/A/B)** | Normal / Abnormal / Boundary | **N** | **N** | **B** | **B** | **A** | **A** | **A** | **A** | **A** | **A** |
| | **Passed/Failed** | P : Passed, F : Failed | **P** | **P** | **P** | **P** | **P** | **P** | **P** | **P** | **P** | **F** |
| | **Executed Date** | Ngày chạy kiểm thử tự động | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 |
| | **Defect ID** | Mã lỗi ghi nhận (nếu Failed) | - | - | - | - | - | - | - | - | - | `DEF-COURSE-01` |

#### 4) Chi tiết dữ liệu thực thi từng Test Case (Input / Return / Exception / Log)

| Test Case ID | Loại | Precondition | Input chi tiết | Return (Thực tế) | Exception (Thực tế) | Log Message (Thực tế) | Kết quả | Defect ID |
| :---: | :---: | :--- | :--- | :--- | :--- | :--- | :---: | :---: |
| `UTCID01` | **N** | Đã khởi tạo tài khoản ADMIN, giảng viên GV001, môn học CS201 và học kỳ HK2-2026 đang hoạt động. | `name`="DHKTPM17A - Nhóm 1" (code="CS201-01"); `subjectId & semesterId`=subjectId=23 (CS201), semesterId=23 (HK2-2026); `totalSessions / totalPeriods`=totalSessions=3, totalPeriods=9; `lessons / callerRole`=3 buổi hợp lệ (mỗi buổi 3 tiết ca Sáng) / ADMIN | Success (HTTP 200) | `None` | Tạo lớp học phần thành công (code=CS201-01, name=DHKTPM17A - Nhóm 1) | PASS (`P`) | - |
| `UTCID02` | **N** | Đã khởi tạo tài khoản ADMIN, giảng viên phụ trách, môn học CS201 (chưa có lớp nào) và học kỳ HK2-2026. | `name`="DHKTPM17B - Nhóm 2" (code=null); `subjectId & semesterId`=subjectId=24 (CS201), semesterId=24; `totalSessions / totalPeriods`=null / null (mặc định 15 buổi / 45 tiết); `lessons / callerRole`=lessons=null / ADMIN | Success (HTTP 200) | `None` | Tạo lớp học phần thành công (code=CS201-01, name=DHKTPM17B - Nhóm 2) | PASS (`P`) | - |
| `UTCID03` | **B** | Đã khởi tạo tài khoản ADMIN, giảng viên, môn học CS201 và học kỳ HK2-2026. | `name`="Chuyên đề - Nhóm 1"; `subjectId & semesterId`=subjectId=25, semesterId=25; `totalSessions / totalPeriods`=totalSessions=1, totalPeriods=1 (biên tối thiểu); `lessons / callerRole`=1 buổi học 1 tiết (startPeriod=1, numPeriods=1) / ADMIN | Success (HTTP 200) | `None` | Tạo lớp học phần thành công (code=CS201-01, name=Chuyên đề - Nhóm 1) | PASS (`P`) | - |
| `UTCID04` | **B** | Đã khởi tạo tài khoản ADMIN, giảng viên, môn học CS201 và học kỳ HK2-2026. | `name`="N1" (độ dài biên dưới 2 ký tự); `subjectId & semesterId`=subjectId=26, semesterId=26; `totalSessions / totalPeriods`=mặc định (15 / 45); `lessons / callerRole`=lessons=null / ADMIN | Success (HTTP 200) | `None` | Tạo lớp học phần thành công (code=CS201-01, name=N1) | PASS (`P`) | - |
| `UTCID05` | **A** | Đã khởi tạo tài khoản ADMIN, môn học CS201 và học kỳ HK2-2026. | `name`="" (chuỗi rỗng); `subjectId & semesterId`=subjectId=27, semesterId=27; `totalSessions / totalPeriods`=15 / 45; `lessons / callerRole`=lessons=null / ADMIN | Fail (HTTP 400) | `IllegalArgumentException` | Vui lòng nhập tên lớp học phần! | PASS (`P`) | - |
| `UTCID06` | **A** | Trong CSDL đã tồn tại lớp học phần tên "DHKTPM17A - Nhóm 1" thuộc môn CS201 và học kỳ HK2-2026. | `name`="DHKTPM17A - Nhóm 1" (trùng tên); `subjectId & semesterId`=subjectId=28 (CS201), semesterId=28 (HK2-2026); `totalSessions / totalPeriods`=15 / 45; `lessons / callerRole`=lessons=null / ADMIN | Fail (HTTP 400) | `IllegalArgumentException` | Trong cùng học kỳ và môn học, tên lớp học phần không được trùng nhau! | PASS (`P`) | - |
| `UTCID07` | **A** | Đã đăng nhập quyền ADMIN; bảng subjects đang trống (subjectRepository.deleteAll()). | `name`="DHKTPM17A - Nhóm 1"; `subjectId & semesterId`=subjectId="99999" (không tồn tại), semesterId=29; `totalSessions / totalPeriods`=15 / 45; `lessons / callerRole`=lessons=null / ADMIN | Fail (HTTP 400) | `IllegalArgumentException` | Vui lòng chọn môn học hợp lệ hoặc tạo môn học mới! | PASS (`P`) | - |
| `UTCID08` | **A** | Đã khởi tạo tài khoản ADMIN, giảng viên, môn học CS201 và học kỳ HK2-2026. | `name`="DHKTPM17A - Lệch buổi"; `subjectId & semesterId`=subjectId=29, semesterId=30; `totalSessions / totalPeriods`=totalSessions=3, totalPeriods=9; `lessons / callerRole`=Danh sách lessons chỉ có 2 buổi (không khớp 3 buổi) / ADMIN | Fail (HTTP 400) | `IllegalArgumentException` | Số lượng buổi học trong file (2 buổi) không khớp với Tổng số buổi học của lớp (3 buổi)! | PASS (`P`) | - |
| `UTCID09` | **A** | Người dùng đăng nhập với vai trò LECTURER (không có quyền ROLE_ADMIN). | `name`="DHKTPM17A - Nhóm GV Tạo"; `subjectId & semesterId`=subjectId=30, semesterId=31; `totalSessions / totalPeriods`=15 / 45; `lessons / callerRole`=lessons=null / LECTURER | Fail (HTTP 403) | `AccessDeniedException` | Access Denied | PASS (`P`) | - |
| `UTCID10` | **A** | Đã khởi tạo tài khoản ADMIN, giảng viên, môn học CS201 và học kỳ HK2-2026. | `name`="DHKTPM17A - Số buổi âm"; `subjectId & semesterId`=subjectId=31, semesterId=32; `totalSessions / totalPeriods`=totalSessions=-5 (số âm không hợp lệ); `lessons / callerRole`=lessons=null / ADMIN | Success (HTTP 200) | `None` | Tạo lớp học phần thành công (code=CS201-01, name=DHKTPM17A - Số buổi âm) | **FAIL (`F`)** | `DEF-COURSE-01` |

---

## Chức năng 5. Nhập danh sách sinh viên

### 5. Hàm kiểm thử: `Nhập danh sách sinh viên vào lớp học phần` (`UserController.addStudentsToClassGroup / UserService.importStudentsToClass`)

#### 1) Thông tin chung & Thống kê Test Case

| Function Code | `UserController.addStudentsToClassGroup / UserService.importStudentsToClass` | Function Name | Nhập danh sách sinh viên vào lớp học phần |
| :--- | :--- | :--- | :--- |
| **Created By** | Đặng Gia Bảo (`baodang96`) | **Executed By** | Automated Test Runner (JUnit 5) |
| **Lines of code** | 107 | **Lack of test cases** | 0 |
| **Test requirement** | Kiểm tra nhập hàng loạt sinh viên vào lớp học phần từ danh sách DTO (Excel/CSV), tự tạo tài khoản mới với mật khẩu mặc định 1111, gán lớp danh nghĩa và ghi danh. | **Executed Date** | 2026-11-25 |

| Passed | Failed | Untested | N (Normal) | A (Abnormal) | B (Boundary) | Total Test Cases |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **9** | **1** | **0** | **2** | **6** | **2** | **10** |

#### 2) Precondition (Điều kiện tiên quyết & Ràng buộc dữ liệu)

| Field / Thành phần | Condition (Điều kiện hợp lệ & Tiền điều kiện) |
| :--- | :--- |
| **Phân quyền & Lớp học phần** | Người gọi có vai trò ADMIN hoặc LECTURER; lớp học phần (courseId) phải tồn tại và học kỳ chưa kết thúc (isActive = true). |
| **email** | Địa chỉ email hợp lệ của sinh viên (dòng thiếu email sẽ bị bỏ qua; nếu chưa có tài khoản sẽ tự tạo mới với mật khẩu mặc định '1111'). |
| **studentId, name, gender, phone, dob** | Hỗ trợ định dạng ngày sinh yyyy-MM-dd hoặc dd/MM/yyyy; giới tính mặc định 'Nam'. |
| **classGroupName (Lớp danh nghĩa)** | Nếu cung cấp tên lớp danh nghĩa chưa có trong hệ thống sẽ tự động khởi tạo mới và gán cho sinh viên. |

#### 3) Bảng Ma trận Test Case (UTC Specification & Execution Matrix)

| Phân vùng | Hạng mục / Tham số | Giá trị / Điều kiện kiểm chứng | UTCID01 | UTCID02 | UTCID03 | UTCID04 | UTCID05 | UTCID06 | UTCID07 | UTCID08 | UTCID09 | UTCID10 |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Condition** | **Precondition** | Lớp học phần CS201-01 đang hoạt động; 2 sinh viên chưa có tài khoản trong hệ thống. | **O** |  |  |  |  |  |  |  |  |  |
|  |  | Tài khoản sinh viên SV2025003 đã tồn tại trong CSDL nhưng chưa ghi danh vào lớp học phầ... |  | **O** |  |  |  |  |  |  |  |  |
|  |  | Lớp học phần CS201-01 đang hoạt động; người gọi có quyền ADMIN. |  |  | **O** |  |  |  |  |  |  |  |
|  |  | Lớp học phần CS201-04 đang hoạt động; 45 sinh viên trong danh sách chưa có tài khoản. |  |  |  | **O** |  |  |  |  |  |  |
|  |  | Người gọi có quyền ADMIN; không tồn tại lớp học phần có ID = 999999 trong CSDL. |  |  |  |  | **O** |  |  |  |  |  |
|  |  | Lớp học phần CS201-OLD thuộc học kỳ HK1-2024 có ngày kết thúc endDate ở quá khứ (calcul... |  |  |  |  |  | **O** |  |  |  |  |
|  |  | Lớp học phần CS201-01 đang hoạt động; dòng dữ liệu import có trường email để trống. |  |  |  |  |  |  | **O** |  |  |  |
|  |  | Sinh viên SV2025004 đã được ghi danh sẵn trong bảng student_enrollments của lớp CS201-01. |  |  |  |  |  |  |  | **O** |  |  |
|  |  | Người dùng đăng nhập với vai trò STUDENT (không có quyền ADMIN hoặc LECTURER). |  |  |  |  |  |  |  |  | **O** |  |
|  |  | Lớp học phần CS201-01 đang hoạt động; dữ liệu sinh viên truyền vào có email không đúng ... |  |  |  |  |  |  |  |  |  | **O** |
| | **Input: `courseId`** | `30 (DHKTPM17A - Nhóm 1)` | **O** |  |  |  |  |  |  |  |  |  |
| |  | `31 (DHKTPM17A - Nhóm 2)` |  | **O** |  |  |  |  |  |  |  |  |
| |  | `32` |  |  | **O** |  |  |  |  |  |  |  |
| |  | `33 (DHKTPM17A - Sĩ số 45)` |  |  |  | **O** |  |  |  |  |  |  |
| |  | `"999999" (không tồn tại)` |  |  |  |  | **O** |  |  |  |  |  |
| |  | `34 (học kỳ đã kết thúc)` |  |  |  |  |  | **O** |  |  |  |  |
| |  | `35` |  |  |  |  |  |  | **O** |  |  |  |
| |  | `36` |  |  |  |  |  |  |  | **O** |  |  |
| |  | `37` |  |  |  |  |  |  |  |  | **O** |  |
| |  | `38` |  |  |  |  |  |  |  |  |  | **O** |
| | **Input: `studentListSize`** | `2` | **O** |  |  |  |  |  |  |  |  |  |
| |  | `1` |  | **O** |  |  | **O** | **O** | **O** | **O** | **O** | **O** |
| |  | `0 (danh sách rỗng [])` |  |  | **O** |  |  |  |  |  |  |  |
| |  | `45 (kích thước file mẫu CSV chuẩn IUH)` |  |  |  | **O** |  |  |  |  |  |  |
| | **Input: `studentData`** | `[SV2025001 (dob=2004-01-15, DHKTPM17A), SV2025002 (dob=20/02/2004, DHKTPM17A)]` | **O** |  |  |  |  |  |  |  |  |  |
| |  | `[SV2025003 - cuong.le2025@student.iuh.edu.vn (đã có tài khoản)]` |  | **O** |  |  |  |  |  |  |  |  |
| |  | `[]` |  |  | **O** |  |  |  |  |  |  |  |
| |  | `[SV2025001 .. SV2025045 hợp lệ]` |  |  |  | **O** |  |  |  |  |  |  |
| |  | `[SV2025099 - x.nguyen@student.iuh.edu.vn]` |  |  |  |  | **O** |  |  |  |  |  |
| |  | `[SV2025010 - khoa.ho@student.iuh.edu.vn]` |  |  |  |  |  | **O** |  |  |  |  |
| |  | `[SV2025077, email="" (trống)]` |  |  |  |  |  |  | **O** |  |  |  |
| |  | `[SV2025004 - duc.pham2025@student.iuh.edu.vn (đã ghi danh sẵn)]` |  |  |  |  |  |  |  | **O** |  |  |
| |  | `[SV2025091 - tan.nguyen@student.iuh.edu.vn]` |  |  |  |  |  |  |  |  | **O** |  |
| |  | `[SV2025100, email="sinhvien-sai-email" (sai định dạng)]` |  |  |  |  |  |  |  |  |  | **O** |
| | **Input: `callerRole`** | `ADMIN` | **O** |  | **O** | **O** | **O** | **O** | **O** | **O** |  | **O** |
| |  | `LECTURER` |  | **O** |  |  |  |  |  |  |  |  |
| |  | `STUDENT` |  |  |  |  |  |  |  |  | **O** |  |
| **Confirm** | **Return** | Success (HTTP 200) | **O** | **O** | **O** | **O** |  |  | **O** | **O** |  | **O** |
|  |  | Fail (HTTP 404) |  |  |  |  | **O** |  |  |  |  |  |
|  |  | Fail (HTTP 400) |  |  |  |  |  | **O** |  |  |  |  |
|  |  | Fail (HTTP 403) |  |  |  |  |  |  |  |  | **O** |  |
| | **Exception** | `None` | **O** | **O** | **O** | **O** |  |  | **O** | **O** |  | **O** |
| |  | `ResourceNotFoundException` |  |  |  |  | **O** |  |  |  |  |  |
| |  | `IllegalArgumentException` |  |  |  |  |  | **O** |  |  |  |  |
| |  | `AccessDeniedException` |  |  |  |  |  |  |  |  | **O** |  |
| | **Log message** | Đã thêm thành công 2 sinh viên vào lớp học phần DHKTPM17A - Nhóm 1 | **O** |  |  |  |  |  |  |  |  |  |
| |  | Đã thêm thành công 1 sinh viên vào lớp học phần DHKTPM17A - Nhóm 2 |  | **O** |  |  |  |  |  |  |  |  |
| |  | Đã thêm thành công 0 sinh viên vào lớp học phần DHKTPM17A - Nhóm 1 |  |  | **O** |  |  |  | **O** | **O** |  |  |
| |  | Đã thêm thành công 45 sinh viên vào lớp học phần DHKTPM17A - Sĩ số 45 |  |  |  | **O** |  |  |  |  |  |  |
| |  | Course section not found: 999999 |  |  |  |  | **O** |  |  |  |  |  |
| |  | Học phần này đã kết thúc, không thể thêm sinh viên vào lớp! |  |  |  |  |  | **O** |  |  |  |  |
| |  | Access Denied |  |  |  |  |  |  |  |  | **O** |  |
| |  | Đã thêm thành công 1 sinh viên vào lớp học phần DHKTPM17A - Nhóm 1 |  |  |  |  |  |  |  |  |  | **O** |
| **Result** | **Type (N/A/B)** | Normal / Abnormal / Boundary | **N** | **N** | **B** | **B** | **A** | **A** | **A** | **A** | **A** | **A** |
| | **Passed/Failed** | P : Passed, F : Failed | **P** | **P** | **P** | **P** | **P** | **P** | **P** | **P** | **P** | **F** |
| | **Executed Date** | Ngày chạy kiểm thử tự động | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 |
| | **Defect ID** | Mã lỗi ghi nhận (nếu Failed) | - | - | - | - | - | - | - | - | - | `DEF-IMPORT-01` |

#### 4) Chi tiết dữ liệu thực thi từng Test Case (Input / Return / Exception / Log)

| Test Case ID | Loại | Precondition | Input chi tiết | Return (Thực tế) | Exception (Thực tế) | Log Message (Thực tế) | Kết quả | Defect ID |
| :---: | :---: | :--- | :--- | :--- | :--- | :--- | :---: | :---: |
| `UTCID01` | **N** | Lớp học phần CS201-01 đang hoạt động; 2 sinh viên chưa có tài khoản trong hệ thống. | `courseId`=30 (DHKTPM17A - Nhóm 1); `studentListSize`=2; `studentData`=[SV2025001 (dob=2004-01-15, DHKTPM17A), SV2025002 (dob=20/02/2004, DHKTPM17A)]; `callerRole`=ADMIN | Success (HTTP 200) | `None` | Đã thêm thành công 2 sinh viên vào lớp học phần DHKTPM17A - Nhóm 1 | PASS (`P`) | - |
| `UTCID02` | **N** | Tài khoản sinh viên SV2025003 đã tồn tại trong CSDL nhưng chưa ghi danh vào lớp học phần CS201-02. | `courseId`=31 (DHKTPM17A - Nhóm 2); `studentListSize`=1; `studentData`=[SV2025003 - cuong.le2025@student.iuh.edu.vn (đã có tài khoản)]; `callerRole`=LECTURER | Success (HTTP 200) | `None` | Đã thêm thành công 1 sinh viên vào lớp học phần DHKTPM17A - Nhóm 2 | PASS (`P`) | - |
| `UTCID03` | **B** | Lớp học phần CS201-01 đang hoạt động; người gọi có quyền ADMIN. | `courseId`=32; `studentListSize`=0 (danh sách rỗng []); `studentData`=[]; `callerRole`=ADMIN | Success (HTTP 200) | `None` | Đã thêm thành công 0 sinh viên vào lớp học phần DHKTPM17A - Nhóm 1 | PASS (`P`) | - |
| `UTCID04` | **B** | Lớp học phần CS201-04 đang hoạt động; 45 sinh viên trong danh sách chưa có tài khoản. | `courseId`=33 (DHKTPM17A - Sĩ số 45); `studentListSize`=45 (kích thước file mẫu CSV chuẩn IUH); `studentData`=[SV2025001 .. SV2025045 hợp lệ]; `callerRole`=ADMIN | Success (HTTP 200) | `None` | Đã thêm thành công 45 sinh viên vào lớp học phần DHKTPM17A - Sĩ số 45 | PASS (`P`) | - |
| `UTCID05` | **A** | Người gọi có quyền ADMIN; không tồn tại lớp học phần có ID = 999999 trong CSDL. | `courseId`="999999" (không tồn tại); `studentListSize`=1; `studentData`=[SV2025099 - x.nguyen@student.iuh.edu.vn]; `callerRole`=ADMIN | Fail (HTTP 404) | `ResourceNotFoundException` | Course section not found: 999999 | PASS (`P`) | - |
| `UTCID06` | **A** | Lớp học phần CS201-OLD thuộc học kỳ HK1-2024 có ngày kết thúc endDate ở quá khứ (calculateIsActive = false). | `courseId`=34 (học kỳ đã kết thúc); `studentListSize`=1; `studentData`=[SV2025010 - khoa.ho@student.iuh.edu.vn]; `callerRole`=ADMIN | Fail (HTTP 400) | `IllegalArgumentException` | Học phần này đã kết thúc, không thể thêm sinh viên vào lớp! | PASS (`P`) | - |
| `UTCID07` | **A** | Lớp học phần CS201-01 đang hoạt động; dòng dữ liệu import có trường email để trống. | `courseId`=35; `studentListSize`=1; `studentData`=[SV2025077, email="" (trống)]; `callerRole`=ADMIN | Success (HTTP 200) | `None` | Đã thêm thành công 0 sinh viên vào lớp học phần DHKTPM17A - Nhóm 1 | PASS (`P`) | - |
| `UTCID08` | **A** | Sinh viên SV2025004 đã được ghi danh sẵn trong bảng student_enrollments của lớp CS201-01. | `courseId`=36; `studentListSize`=1; `studentData`=[SV2025004 - duc.pham2025@student.iuh.edu.vn (đã ghi danh sẵn)]; `callerRole`=ADMIN | Success (HTTP 200) | `None` | Đã thêm thành công 0 sinh viên vào lớp học phần DHKTPM17A - Nhóm 1 | PASS (`P`) | - |
| `UTCID09` | **A** | Người dùng đăng nhập với vai trò STUDENT (không có quyền ADMIN hoặc LECTURER). | `courseId`=37; `studentListSize`=1; `studentData`=[SV2025091 - tan.nguyen@student.iuh.edu.vn]; `callerRole`=STUDENT | Fail (HTTP 403) | `AccessDeniedException` | Access Denied | PASS (`P`) | - |
| `UTCID10` | **A** | Lớp học phần CS201-01 đang hoạt động; dữ liệu sinh viên truyền vào có email không đúng định dạng chuẩn. | `courseId`=38; `studentListSize`=1; `studentData`=[SV2025100, email="sinhvien-sai-email" (sai định dạng)]; `callerRole`=ADMIN | Success (HTTP 200) | `None` | Đã thêm thành công 1 sinh viên vào lớp học phần DHKTPM17A - Nhóm 1 | **FAIL (`F`)** | `DEF-IMPORT-01` |

---

## Chức năng 6. Chỉnh sửa hồ sơ người dùng

### 6. Hàm kiểm thử: `Chỉnh sửa hồ sơ cá nhân` (`UserController.updateCurrentUser / UserService.updateUserProfile`)

#### 1) Thông tin chung & Thống kê Test Case

| Function Code | `UserController.updateCurrentUser / UserService.updateUserProfile` | Function Name | Chỉnh sửa hồ sơ cá nhân |
| :--- | :--- | :--- | :--- |
| **Created By** | Đặng Gia Bảo (`baodang96`) | **Executed By** | Automated Test Runner (JUnit 5) |
| **Lines of code** | 62 | **Lack of test cases** | 0 |
| **Test requirement** | Kiểm tra cập nhật thông tin hồ sơ cá nhân (Họ tên 2-100 ký tự, SĐT 10 chữ số, Giới tính, Ngày sinh chuẩn YYYY-MM-DD và phân quyền đổi lớp danh nghĩa). | **Executed Date** | 2026-11-25 |

| Passed | Failed | Untested | N (Normal) | A (Abnormal) | B (Boundary) | Total Test Cases |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **6** | **4** | **0** | **1** | **7** | **2** | **10** |

#### 2) Precondition (Điều kiện tiên quyết & Ràng buộc dữ liệu)

| Field / Thành phần | Condition (Điều kiện hợp lệ & Tiền điều kiện) |
| :--- | :--- |
| **Phân quyền** | Người dùng đã xác thực JWT hợp lệ (Sinh viên, Giảng viên hoặc Quản trị viên). |
| **name (Họ và tên)** | Độ dài hợp lệ từ 2 đến 100 ký tự, không được để trống. |
| **phone (Số điện thoại)** | Phải đúng 10 ký tự là chữ số (ví dụ: 0988891831) hoặc để trống khi xóa SĐT. |
| **dob (Ngày sinh)** | Đúng định dạng chuẩn ISO YYYY-MM-DD (hoặc gửi chuỗi rỗng '' để xóa ngày sinh). |
| **classGroupId (Lớp danh nghĩa)** | Chỉ Quản trị viên (ROLE_ADMIN) mới được phép thay đổi lớp danh nghĩa; Sinh viên/Giảng viên gửi lên sẽ bị bỏ qua. |

#### 3) Bảng Ma trận Test Case (UTC Specification & Execution Matrix)

| Phân vùng | Hạng mục / Tham số | Giá trị / Điều kiện kiểm chứng | UTCID01 | UTCID02 | UTCID03 | UTCID04 | UTCID05 | UTCID06 | UTCID07 | UTCID08 | UTCID09 | UTCID10 |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Condition** | **Precondition** | Sinh viên SV2025201 đã đăng nhập hợp lệ (có JWT token). | **O** |  |  |  |  |  |  |  |  |  |
|  |  | Sinh viên SV2025202 đã đăng nhập hợp lệ. |  | **O** |  |  |  |  |  |  |  |  |
|  |  | Sinh viên SV2025203 đã đăng nhập hợp lệ và đang có ngày sinh 2004-01-15. |  |  | **O** |  |  |  |  |  |  |  |
|  |  | Sinh viên SV2025204 đã đăng nhập hợp lệ. |  |  |  | **O** |  |  |  |  |  |  |
|  |  | Sinh viên SV2025205 đã đăng nhập hợp lệ. |  |  |  |  | **O** |  |  |  |  |  |
|  |  | Sinh viên SV2025206 đã đăng nhập hợp lệ. |  |  |  |  |  | **O** |  |  |  |  |
|  |  | Sinh viên SV2025207 đã đăng nhập hợp lệ. |  |  |  |  |  |  | **O** |  |  |  |
|  |  | Sinh viên SV2025208 đã đăng nhập hợp lệ. |  |  |  |  |  |  |  | **O** |  |  |
|  |  | Sinh viên SV2025209 đang thuộc lớp danh nghĩa DHKTPM17A (id=8), tồn tại lớp khác DHKTPM... |  |  |  |  |  |  |  |  | **O** |  |
|  |  | Request gửi lên không có header Authorization (không có JWT token). |  |  |  |  |  |  |  |  |  | **O** |
| | **Input: `name`** | `"Lê Văn A"` | **O** |  |  |  |  | **O** | **O** | **O** | **O** | **O** |
| |  | `"AA" (biên dưới 2 ký tự)` |  | **O** |  |  |  |  |  |  |  |  |
| |  | `"AAA...A" (100 ký tự - biên trên)` |  |  | **O** |  |  |  |  |  |  |  |
| |  | `"B" (1 ký tự < 2 ký tự tối thiểu)` |  |  |  | **O** |  |  |  |  |  |  |
| |  | `"AAA...A" (105 ký tự > 100 ký tự tối đa)` |  |  |  |  | **O** |  |  |  |  |  |
| | **Input: `phone`** | `"0988891831"` | **O** |  |  | **O** | **O** |  |  | **O** |  | **O** |
| |  | `null (giữ nguyên "0988891831")` |  | **O** |  |  |  |  |  |  |  |  |
| |  | `null (giữ nguyên)` |  |  | **O** |  |  |  |  |  | **O** |  |
| |  | `"098889183" (9 chữ số)` |  |  |  |  |  | **O** |  |  |  |  |
| |  | `"09888918311" (11 chữ số)` |  |  |  |  |  |  | **O** |  |  |  |
| | **Input: `gender`** | `"Nam"` | **O** |  |  | **O** | **O** | **O** | **O** | **O** |  |  |
| |  | `null (giữ nguyên "Nam")` |  | **O** |  |  |  |  |  |  |  |  |
| |  | `null (giữ nguyên)` |  |  | **O** |  |  |  |  |  | **O** |  |
| |  | `null` |  |  |  |  |  |  |  |  |  | **O** |
| | **Input: `dob`** | `"2004-05-15"` | **O** |  |  | **O** | **O** | **O** | **O** |  |  |  |
| |  | `null (giữ nguyên "2004-01-15")` |  | **O** |  |  |  |  |  |  |  |  |
| |  | `"" (xóa ngày sinh)` |  |  | **O** |  |  |  |  |  |  |  |
| |  | `"15/05/2004" (sai chuẩn YYYY-MM-DD)` |  |  |  |  |  |  |  | **O** |  |  |
| |  | `null (giữ nguyên)` |  |  |  |  |  |  |  |  | **O** |  |
| |  | `null` |  |  |  |  |  |  |  |  |  | **O** |
| | **Input: `classGroupId`** | `null (không truyền)` | **O** |  |  |  |  |  |  |  |  |  |
| |  | `null` |  | **O** | **O** | **O** | **O** | **O** | **O** | **O** |  |  |
| |  | `9 (cố tình đổi sang DHKTPM17B với quyền STUDENT)` |  |  |  |  |  |  |  |  | **O** |  |
| |  | `null (không có JWT token)` |  |  |  |  |  |  |  |  |  | **O** |
| **Confirm** | **Return** | Success (HTTP 200) | **O** | **O** | **O** | **O** | **O** | **O** | **O** |  | **O** |  |
|  |  | Fail (HTTP 400) |  |  |  |  |  |  |  | **O** |  |  |
|  |  | Fail (HTTP 403) |  |  |  |  |  |  |  |  |  | **O** |
| | **Exception** | `None` | **O** | **O** | **O** | **O** | **O** | **O** | **O** |  | **O** |  |
| |  | `DateTimeParseException` |  |  |  |  |  |  |  | **O** |  |  |
| |  | `HttpStatus403` |  |  |  |  |  |  |  |  |  | **O** |
| | **Log message** | Thao tác người dùng thành công (email=sv.p01@student.iuh.edu.vn, status=true) | **O** |  |  |  |  |  |  |  |  |  |
| |  | Thao tác người dùng thành công (email=sv.p02@student.iuh.edu.vn, status=true) |  | **O** |  |  |  |  |  |  |  |  |
| |  | Thao tác người dùng thành công (email=sv.p03@student.iuh.edu.vn, status=true) |  |  | **O** |  |  |  |  |  |  |  |
| |  | Thao tác người dùng thành công (email=sv.p04@student.iuh.edu.vn, status=true) |  |  |  | **O** |  |  |  |  |  |  |
| |  | Thao tác người dùng thành công (email=sv.p05@student.iuh.edu.vn, status=true) |  |  |  |  | **O** |  |  |  |  |  |
| |  | Thao tác người dùng thành công (email=sv.p06@student.iuh.edu.vn, status=true) |  |  |  |  |  | **O** |  |  |  |  |
| |  | Thao tác người dùng thành công (email=sv.p07@student.iuh.edu.vn, status=true) |  |  |  |  |  |  | **O** |  |  |  |
| |  | Định dạng ngày tháng hoặc số liệu không hợp lệ (ngày cần đúng chuẩn YYYY-MM-DD). |  |  |  |  |  |  |  | **O** |  |  |
| |  | Thao tác người dùng thành công (email=sv.p09@student.iuh.edu.vn, status=true) |  |  |  |  |  |  |  |  | **O** |  |
| |  | Không có nội dung phản hồi |  |  |  |  |  |  |  |  |  | **O** |
| **Result** | **Type (N/A/B)** | Normal / Abnormal / Boundary | **N** | **B** | **B** | **A** | **A** | **A** | **A** | **A** | **A** | **A** |
| | **Passed/Failed** | P : Passed, F : Failed | **P** | **P** | **P** | **F** | **F** | **F** | **F** | **P** | **P** | **P** |
| | **Executed Date** | Ngày chạy kiểm thử tự động | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 |
| | **Defect ID** | Mã lỗi ghi nhận (nếu Failed) | - | - | - | `DEF-PROF-01` | `DEF-PROF-02` | `DEF-PROF-03` | `DEF-PROF-04` | - | - | - |

#### 4) Chi tiết dữ liệu thực thi từng Test Case (Input / Return / Exception / Log)

| Test Case ID | Loại | Precondition | Input chi tiết | Return (Thực tế) | Exception (Thực tế) | Log Message (Thực tế) | Kết quả | Defect ID |
| :---: | :---: | :--- | :--- | :--- | :--- | :--- | :---: | :---: |
| `UTCID01` | **N** | Sinh viên SV2025201 đã đăng nhập hợp lệ (có JWT token). | `name`="Lê Văn A"; `phone`="0988891831"; `gender`="Nam"; `dob`="2004-05-15"; `classGroupId`=null (không truyền) | Success (HTTP 200) | `None` | Thao tác người dùng thành công (email=sv.p01@student.iuh.edu.vn, status=true) | PASS (`P`) | - |
| `UTCID02` | **B** | Sinh viên SV2025202 đã đăng nhập hợp lệ. | `name`="AA" (biên dưới 2 ký tự); `phone`=null (giữ nguyên "0988891831"); `gender`=null (giữ nguyên "Nam"); `dob`=null (giữ nguyên "2004-01-15"); `classGroupId`=null | Success (HTTP 200) | `None` | Thao tác người dùng thành công (email=sv.p02@student.iuh.edu.vn, status=true) | PASS (`P`) | - |
| `UTCID03` | **B** | Sinh viên SV2025203 đã đăng nhập hợp lệ và đang có ngày sinh 2004-01-15. | `name`="AAA...A" (100 ký tự - biên trên); `phone`=null (giữ nguyên); `gender`=null (giữ nguyên); `dob`="" (xóa ngày sinh); `classGroupId`=null | Success (HTTP 200) | `None` | Thao tác người dùng thành công (email=sv.p03@student.iuh.edu.vn, status=true) | PASS (`P`) | - |
| `UTCID04` | **A** | Sinh viên SV2025204 đã đăng nhập hợp lệ. | `name`="B" (1 ký tự < 2 ký tự tối thiểu); `phone`="0988891831"; `gender`="Nam"; `dob`="2004-05-15"; `classGroupId`=null | Success (HTTP 200) | `None` | Thao tác người dùng thành công (email=sv.p04@student.iuh.edu.vn, status=true) | **FAIL (`F`)** | `DEF-PROF-01` |
| `UTCID05` | **A** | Sinh viên SV2025205 đã đăng nhập hợp lệ. | `name`="AAA...A" (105 ký tự > 100 ký tự tối đa); `phone`="0988891831"; `gender`="Nam"; `dob`="2004-05-15"; `classGroupId`=null | Success (HTTP 200) | `None` | Thao tác người dùng thành công (email=sv.p05@student.iuh.edu.vn, status=true) | **FAIL (`F`)** | `DEF-PROF-02` |
| `UTCID06` | **A** | Sinh viên SV2025206 đã đăng nhập hợp lệ. | `name`="Lê Văn A"; `phone`="098889183" (9 chữ số); `gender`="Nam"; `dob`="2004-05-15"; `classGroupId`=null | Success (HTTP 200) | `None` | Thao tác người dùng thành công (email=sv.p06@student.iuh.edu.vn, status=true) | **FAIL (`F`)** | `DEF-PROF-03` |
| `UTCID07` | **A** | Sinh viên SV2025207 đã đăng nhập hợp lệ. | `name`="Lê Văn A"; `phone`="09888918311" (11 chữ số); `gender`="Nam"; `dob`="2004-05-15"; `classGroupId`=null | Success (HTTP 200) | `None` | Thao tác người dùng thành công (email=sv.p07@student.iuh.edu.vn, status=true) | **FAIL (`F`)** | `DEF-PROF-04` |
| `UTCID08` | **A** | Sinh viên SV2025208 đã đăng nhập hợp lệ. | `name`="Lê Văn A"; `phone`="0988891831"; `gender`="Nam"; `dob`="15/05/2004" (sai chuẩn YYYY-MM-DD); `classGroupId`=null | Fail (HTTP 400) | `DateTimeParseException` | Định dạng ngày tháng hoặc số liệu không hợp lệ (ngày cần đúng chuẩn YYYY-MM-DD). | PASS (`P`) | - |
| `UTCID09` | **A** | Sinh viên SV2025209 đang thuộc lớp danh nghĩa DHKTPM17A (id=8), tồn tại lớp khác DHKTPM17B (id=9). | `name`="Lê Văn A"; `phone`=null (giữ nguyên); `gender`=null (giữ nguyên); `dob`=null (giữ nguyên); `classGroupId`=9 (cố tình đổi sang DHKTPM17B với quyền STUDENT) | Success (HTTP 200) | `None` | Thao tác người dùng thành công (email=sv.p09@student.iuh.edu.vn, status=true) | PASS (`P`) | - |
| `UTCID10` | **A** | Request gửi lên không có header Authorization (không có JWT token). | `name`="Lê Văn A"; `phone`="0988891831"; `gender`=null; `dob`=null; `classGroupId`=null (không có JWT token) | Fail (HTTP 403) | `HttpStatus403` | Không có nội dung phản hồi | PASS (`P`) | - |

---

## Chức năng 7. Quản lý người dùng (Thêm, xoá, sửa)

### 7. Hàm kiểm thử: `Quản lý người dùng - Thêm người dùng` (`UserController.createUser / UserService.createUser`)

#### 1) Thông tin chung & Thống kê Test Case

| Function Code | `UserController.createUser / UserService.createUser` | Function Name | Quản lý người dùng - Thêm người dùng |
| :--- | :--- | :--- | :--- |
| **Created By** | Đặng Gia Bảo (`baodang96`) | **Executed By** | Automated Test Runner (JUnit 5) |
| **Lines of code** | 66 | **Lack of test cases** | 0 |
| **Test requirement** | Kiểm tra Admin thêm mới tài khoản người dùng (Sinh viên/Giảng viên/Admin), mật khẩu mặc định, kiểm tra trùng email, trùng mã số và phân quyền. | **Executed Date** | 2026-11-25 |

| Passed | Failed | Untested | N (Normal) | A (Abnormal) | B (Boundary) | Total Test Cases |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **7** | **1** | **0** | **2** | **5** | **1** | **8** |

#### 2) Precondition (Điều kiện tiên quyết & Ràng buộc dữ liệu)

| Field / Thành phần | Condition (Điều kiện hợp lệ & Tiền điều kiện) |
| :--- | :--- |
| **Phân quyền** | Chỉ Quản trị viên (ROLE_ADMIN) mới có quyền truy cập POST /api/admin/users. |
| **name & email** | Bắt buộc nhập, email đúng định dạng chuẩn và chưa từng được đăng ký trong bảng users. |
| **studentCode (Mã SV/GV)** | Không được trùng với mã sinh viên/giảng viên đã tồn tại trong hệ thống. |
| **password, role, dob** | Mật khẩu mặc định '1111' nếu để trống; role nhận ADMIN/LECTURER/STUDENT; ngày sinh chuẩn YYYY-MM-DD. |

#### 3) Bảng Ma trận Test Case (UTC Specification & Execution Matrix)

| Phân vùng | Hạng mục / Tham số | Giá trị / Điều kiện kiểm chứng | UTCID01 | UTCID02 | UTCID03 | UTCID04 | UTCID05 | UTCID06 | UTCID07 | UTCID08 |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Condition** | **Precondition** | Tài khoản ADMIN đã xác thực JWT; lớp danh nghĩa DHKTPM17A_G3 đã tồn tại; email và mã SV... | **O** |  |  |  |  |  |  |  |
|  |  | Tài khoản ADMIN đã đăng nhập; email gv.new02@iuh.edu.vn chưa tồn tại trong CSDL. |  | **O** |  |  |  |  |  |  |
|  |  | Tài khoản ADMIN đã xác thực; email an.lec03@iuh.edu.vn chưa tồn tại. |  |  | **O** |  |  |  |  |  |
|  |  | Email sv1.g3@student.iuh.edu.vn đã được đăng ký cho sinh viên khác trong hệ thống. |  |  |  | **O** |  |  |  |  |
|  |  | Mã sinh viên SV2026001 đã tồn tại trên tài khoản student1. |  |  |  |  | **O** |  |  |  |
|  |  | Tài khoản ADMIN đã xác thực; gửi chuỗi ngày sinh sai chuẩn ISO YYYY-MM-DD. |  |  |  |  |  | **O** |  |  |
|  |  | Người dùng đăng nhập mang vai trò LECTURER (không có quyền ROLE_ADMIN). |  |  |  |  |  |  | **O** |  |
|  |  | Tài khoản ADMIN đã xác thực; gửi dữ liệu name rỗng và email không đúng định dạng chuẩn. |  |  |  |  |  |  |  | **O** |
| | **Input: `studentCode`** | `"21009001"` | **O** |  |  |  |  |  |  |  |
| |  | `"GV2026099"` |  | **O** |  |  |  |  |  |  |
| |  | `"GV2026103"` |  |  | **O** |  |  |  |  |  |
| |  | `"21009004"` |  |  |  | **O** |  |  |  |  |
| |  | `"SV2026001" (trùng)` |  |  |  |  | **O** |  |  |  |
| |  | `"21009006"` |  |  |  |  |  | **O** |  |  |
| |  | `"21009007"` |  |  |  |  |  |  | **O** |  |
| |  | `"21009008"` |  |  |  |  |  |  |  | **O** |
| | **Input: `name`** | `"Nguyễn Văn Sinh Mới"` | **O** |  |  |  |  |  |  |  |
| |  | `"TS. Trần Thị Giảng"` |  | **O** |  |  |  |  |  |  |
| |  | `"An" (2 ký tự)` |  |  | **O** |  |  |  |  |  |
| |  | `"Sinh Viên Trùng Email"` |  |  |  | **O** |  |  |  |  |
| |  | `"Sinh Viên Trùng Mã Số"` |  |  |  |  | **O** |  |  |  |
| |  | `"Sinh Viên Sai Ngày Sinh"` |  |  |  |  |  | **O** |  |  |
| |  | `"Sinh Viên Tạo Trái Quyền"` |  |  |  |  |  |  | **O** |  |
| |  | `"" (rỗng)` |  |  |  |  |  |  |  | **O** |
| | **Input: `email`** | `"sv.new01@student.iuh.edu.vn"` | **O** |  |  |  |  |  |  |  |
| |  | `"gv.new02@iuh.edu.vn"` |  | **O** |  |  |  |  |  |  |
| |  | `"an.lec03@iuh.edu.vn"` |  |  | **O** |  |  |  |  |  |
| |  | `"sv1.g3@student.iuh.edu.vn" (trùng)` |  |  |  | **O** |  |  |  |  |
| |  | `"sv.dupcode@student.iuh.edu.vn"` |  |  |  |  | **O** |  |  |  |
| |  | `"sv.baddob@student.iuh.edu.vn"` |  |  |  |  |  | **O** |  |  |
| |  | `"sv.unauth@student.iuh.edu.vn"` |  |  |  |  |  |  | **O** |  |
| |  | `"sai-dinh-dang-email"` |  |  |  |  |  |  |  | **O** |
| | **Input: `role & password`** | `role="STUDENT", password="MatKhau@123"` | **O** |  |  |  |  |  |  |  |
| |  | `role="LECTURER", password="" (mặc định "1111")` |  | **O** |  |  |  |  |  |  |
| |  | `role="lecturer" (chữ thường), password="123456"` |  |  | **O** |  |  |  |  |  |
| |  | `role="STUDENT", password="123456"` |  |  |  | **O** | **O** |  | **O** | **O** |
| |  | `role="STUDENT", password="123456", dob="2004/13/45"` |  |  |  |  |  | **O** |  |  |
| | **Input: `callerRole`** | `"ADMIN"` | **O** | **O** | **O** | **O** | **O** | **O** |  | **O** |
| |  | `"LECTURER"` |  |  |  |  |  |  | **O** |  |
| **Confirm** | **Return** | Success (HTTP 200) | **O** | **O** | **O** |  |  |  |  | **O** |
|  |  | Fail (HTTP 400) |  |  |  | **O** | **O** | **O** |  |  |
|  |  | Fail (HTTP 403) |  |  |  |  |  |  | **O** |  |
| | **Exception** | `None` | **O** | **O** | **O** |  |  |  |  | **O** |
| |  | `IllegalArgumentException` |  |  |  | **O** | **O** |  |  |  |
| |  | `DateTimeParseException` |  |  |  |  |  | **O** |  |  |
| |  | `HttpStatus403` |  |  |  |  |  |  | **O** |  |
| | **Log message** | Thao tác người dùng thành công (email=sv.new01@student.iuh.edu.vn, status=true) | **O** |  |  |  |  |  |  |  |
| |  | Thao tác người dùng thành công (email=gv.new02@iuh.edu.vn, status=true) |  | **O** |  |  |  |  |  |  |
| |  | Thao tác người dùng thành công (email=an.lec03@iuh.edu.vn, status=true) |  |  | **O** |  |  |  |  |  |
| |  | Email already registered: sv1.g3@student.iuh.edu.vn |  |  |  | **O** |  |  |  |  |
| |  | Mã sinh viên / giảng viên đã tồn tại: SV2026001 |  |  |  |  | **O** |  |  |  |
| |  | Định dạng ngày tháng hoặc số liệu không hợp lệ (ngày cần đúng chuẩn YYYY-MM-DD). |  |  |  |  |  | **O** |  |  |
| |  | Không có nội dung phản hồi |  |  |  |  |  |  | **O** |  |
| |  | Thao tác người dùng thành công (email=sai-dinh-dang-email, status=true) |  |  |  |  |  |  |  | **O** |
| **Result** | **Type (N/A/B)** | Normal / Abnormal / Boundary | **N** | **N** | **B** | **A** | **A** | **A** | **A** | **A** |
| | **Passed/Failed** | P : Passed, F : Failed | **P** | **P** | **P** | **P** | **P** | **P** | **P** | **F** |
| | **Executed Date** | Ngày chạy kiểm thử tự động | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 |
| | **Defect ID** | Mã lỗi ghi nhận (nếu Failed) | - | - | - | - | - | - | - | `DEF-USER-01` |

#### 4) Chi tiết dữ liệu thực thi từng Test Case (Input / Return / Exception / Log)

| Test Case ID | Loại | Precondition | Input chi tiết | Return (Thực tế) | Exception (Thực tế) | Log Message (Thực tế) | Kết quả | Defect ID |
| :---: | :---: | :--- | :--- | :--- | :--- | :--- | :---: | :---: |
| `UTCID01` | **N** | Tài khoản ADMIN đã xác thực JWT; lớp danh nghĩa DHKTPM17A_G3 đã tồn tại; email và mã SV chưa đăng ký. | `studentCode`="21009001"; `name`="Nguyễn Văn Sinh Mới"; `email`="sv.new01@student.iuh.edu.vn"; `role & password`=role="STUDENT", password="MatKhau@123"; `callerRole`="ADMIN" | Success (HTTP 200) | `None` | Thao tác người dùng thành công (email=sv.new01@student.iuh.edu.vn, status=true) | PASS (`P`) | - |
| `UTCID02` | **N** | Tài khoản ADMIN đã đăng nhập; email gv.new02@iuh.edu.vn chưa tồn tại trong CSDL. | `studentCode`="GV2026099"; `name`="TS. Trần Thị Giảng"; `email`="gv.new02@iuh.edu.vn"; `role & password`=role="LECTURER", password="" (mặc định "1111"); `callerRole`="ADMIN" | Success (HTTP 200) | `None` | Thao tác người dùng thành công (email=gv.new02@iuh.edu.vn, status=true) | PASS (`P`) | - |
| `UTCID03` | **B** | Tài khoản ADMIN đã xác thực; email an.lec03@iuh.edu.vn chưa tồn tại. | `studentCode`="GV2026103"; `name`="An" (2 ký tự); `email`="an.lec03@iuh.edu.vn"; `role & password`=role="lecturer" (chữ thường), password="123456"; `callerRole`="ADMIN" | Success (HTTP 200) | `None` | Thao tác người dùng thành công (email=an.lec03@iuh.edu.vn, status=true) | PASS (`P`) | - |
| `UTCID04` | **A** | Email sv1.g3@student.iuh.edu.vn đã được đăng ký cho sinh viên khác trong hệ thống. | `studentCode`="21009004"; `name`="Sinh Viên Trùng Email"; `email`="sv1.g3@student.iuh.edu.vn" (trùng); `role & password`=role="STUDENT", password="123456"; `callerRole`="ADMIN" | Fail (HTTP 400) | `IllegalArgumentException` | Email already registered: sv1.g3@student.iuh.edu.vn | PASS (`P`) | - |
| `UTCID05` | **A** | Mã sinh viên SV2026001 đã tồn tại trên tài khoản student1. | `studentCode`="SV2026001" (trùng); `name`="Sinh Viên Trùng Mã Số"; `email`="sv.dupcode@student.iuh.edu.vn"; `role & password`=role="STUDENT", password="123456"; `callerRole`="ADMIN" | Fail (HTTP 400) | `IllegalArgumentException` | Mã sinh viên / giảng viên đã tồn tại: SV2026001 | PASS (`P`) | - |
| `UTCID06` | **A** | Tài khoản ADMIN đã xác thực; gửi chuỗi ngày sinh sai chuẩn ISO YYYY-MM-DD. | `studentCode`="21009006"; `name`="Sinh Viên Sai Ngày Sinh"; `email`="sv.baddob@student.iuh.edu.vn"; `role & password`=role="STUDENT", password="123456", dob="2004/13/45"; `callerRole`="ADMIN" | Fail (HTTP 400) | `DateTimeParseException` | Định dạng ngày tháng hoặc số liệu không hợp lệ (ngày cần đúng chuẩn YYYY-MM-DD). | PASS (`P`) | - |
| `UTCID07` | **A** | Người dùng đăng nhập mang vai trò LECTURER (không có quyền ROLE_ADMIN). | `studentCode`="21009007"; `name`="Sinh Viên Tạo Trái Quyền"; `email`="sv.unauth@student.iuh.edu.vn"; `role & password`=role="STUDENT", password="123456"; `callerRole`="LECTURER" | Fail (HTTP 403) | `HttpStatus403` | Không có nội dung phản hồi | PASS (`P`) | - |
| `UTCID08` | **A** | Tài khoản ADMIN đã xác thực; gửi dữ liệu name rỗng và email không đúng định dạng chuẩn. | `studentCode`="21009008"; `name`="" (rỗng); `email`="sai-dinh-dang-email"; `role & password`=role="STUDENT", password="123456"; `callerRole`="ADMIN" | Success (HTTP 200) | `None` | Thao tác người dùng thành công (email=sai-dinh-dang-email, status=true) | **FAIL (`F`)** | `DEF-USER-01` |

---

### 8. Hàm kiểm thử: `Quản lý người dùng - Sửa người dùng` (`UserController.updateUser / UserService.updateUser`)

#### 1) Thông tin chung & Thống kê Test Case

| Function Code | `UserController.updateUser / UserService.updateUser` | Function Name | Quản lý người dùng - Sửa người dùng |
| :--- | :--- | :--- | :--- |
| **Created By** | Đặng Gia Bảo (`baodang96`) | **Executed By** | Automated Test Runner (JUnit 5) |
| **Lines of code** | 70 | **Lack of test cases** | 0 |
| **Test requirement** | Kiểm tra Admin chỉnh sửa hồ sơ, vai trò, lớp danh nghĩa và trạng thái hoạt động của người dùng theo ID. | **Executed Date** | 2026-11-25 |

| Passed | Failed | Untested | N (Normal) | A (Abnormal) | B (Boundary) | Total Test Cases |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **5** | **1** | **0** | **1** | **4** | **1** | **6** |

#### 2) Precondition (Điều kiện tiên quyết & Ràng buộc dữ liệu)

| Field / Thành phần | Condition (Điều kiện hợp lệ & Tiền điều kiện) |
| :--- | :--- |
| **Phân quyền & Tài nguyên** | Chỉ Quản trị viên (ROLE_ADMIN) được phép gọi PUT /api/admin/users/{id}; người dùng theo id phải tồn tại. |
| **email & studentCode** | Nếu cập nhật sang email hoặc mã số mới thì không được trùng lặp với tài khoản người dùng khác. |
| **status & classGroupId** | status nhận Boolean (true/false); classGroupId truyền chuỗi rỗng '' sẽ gỡ lớp danh nghĩa hiện tại. |

#### 3) Bảng Ma trận Test Case (UTC Specification & Execution Matrix)

| Phân vùng | Hạng mục / Tham số | Giá trị / Điều kiện kiểm chứng | UTCID01 | UTCID02 | UTCID03 | UTCID04 | UTCID05 | UTCID06 |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Condition** | **Precondition** | Tài khoản ADMIN đã đăng nhập; tài khoản student1 và lớp danh nghĩa DHKTPM17B_G3 đang tồ... | **O** |  |  |  |  |  |
|  |  | Tài khoản ADMIN đã đăng nhập; student1 hiện đang gắn với lớp danh nghĩa DHKTPM17A_G3 và... |  | **O** |  |  |  |  |
|  |  | Tài khoản ADMIN đã đăng nhập; không tồn tại người dùng có id=999999. |  |  | **O** |  |  |  |
|  |  | Tài khoản ADMIN đã đăng nhập; student1 và student2 đều đã tồn tại với 2 email riêng biệt. |  |  |  | **O** |  |  |
|  |  | Tài khoản ADMIN đã đăng nhập; student2 đang sở hữu mã số sinh viên SV2026002. |  |  |  |  | **O** |  |
|  |  | Tài khoản đang đăng nhập mang vai trò STUDENT (không có quyền ADMIN). |  |  |  |  |  | **O** |
| | **Input: `targetUserId`** | `"193"` | **O** |  |  |  |  |  |
| |  | `"199"` |  | **O** |  |  |  |  |
| |  | `"999999" (không tồn tại)` |  |  | **O** |  |  |  |
| |  | `"211"` |  |  |  | **O** |  |  |
| |  | `"217"` |  |  |  |  | **O** |  |
| |  | `"224"` |  |  |  |  |  | **O** |
| | **Input: `name & email`** | `name="Trần Văn Sinh Đã Sửa", email="sv1.updated@student.iuh.edu.vn"` | **O** |  |  |  |  |  |
| |  | `Giữ nguyên (không truyền)` |  | **O** |  |  |  |  |
| |  | `name="Người Dùng Ảo"` |  |  | **O** |  |  |  |
| |  | `email="sv2.g3@student.iuh.edu.vn" (thuộc về student2)` |  |  |  | **O** |  |  |
| |  | `Giữ nguyên` |  |  |  |  | **O** |  |
| |  | `name="Sửa Trái Phép"` |  |  |  |  |  | **O** |
| | **Input: `role & status`** | `role="STUDENT", status=true, gender="Nữ", phone="0988776655"` | **O** |  |  |  |  |  |
| |  | `status=false` |  | **O** |  |  |  |  |
| |  | `status=true` |  |  | **O** | **O** |  |  |
| |  | `callerRole="ADMIN"` |  |  |  |  | **O** |  |
| |  | `callerRole="STUDENT"` |  |  |  |  |  | **O** |
| | **Input: `studentCode & classGroupId`** | `studentCode="SV2026001_M", classGroupId="27"` | **O** |  |  |  |  |  |
| |  | `classGroupId="" (chuỗi rỗng để gỡ lớp)` |  | **O** |  |  |  |  |
| |  | `null` |  |  | **O** | **O** |  | **O** |
| |  | `studentCode="SV2026002" (trùng student2)` |  |  |  |  | **O** |  |
| **Confirm** | **Return** | Success (HTTP 200) | **O** | **O** |  |  | **O** |  |
|  |  | Fail (HTTP 404) |  |  | **O** |  |  |  |
|  |  | Fail (HTTP 400) |  |  |  | **O** |  |  |
|  |  | Fail (HTTP 403) |  |  |  |  |  | **O** |
| | **Exception** | `None` | **O** | **O** |  |  | **O** |  |
| |  | `ResourceNotFoundException` |  |  | **O** |  |  |  |
| |  | `IllegalArgumentException` |  |  |  | **O** |  |  |
| |  | `HttpStatus403` |  |  |  |  |  | **O** |
| | **Log message** | Thao tác người dùng thành công (email=sv1.updated@student.iuh.edu.vn, status=true) | **O** |  |  |  |  |  |
| |  | Thao tác người dùng thành công (email=sv1.g3@student.iuh.edu.vn, status=false) |  | **O** |  |  |  |  |
| |  | User not found: 999999 |  |  | **O** |  |  |  |
| |  | Email already in use: sv2.g3@student.iuh.edu.vn |  |  |  | **O** |  |  |
| |  | Thao tác người dùng thành công (email=sv1.g3@student.iuh.edu.vn, status=true) |  |  |  |  | **O** |  |
| |  | Không có nội dung phản hồi |  |  |  |  |  | **O** |
| **Result** | **Type (N/A/B)** | Normal / Abnormal / Boundary | **N** | **B** | **A** | **A** | **A** | **A** |
| | **Passed/Failed** | P : Passed, F : Failed | **P** | **P** | **P** | **P** | **F** | **P** |
| | **Executed Date** | Ngày chạy kiểm thử tự động | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 |
| | **Defect ID** | Mã lỗi ghi nhận (nếu Failed) | - | - | - | - | `DEF-USER-02` | - |

#### 4) Chi tiết dữ liệu thực thi từng Test Case (Input / Return / Exception / Log)

| Test Case ID | Loại | Precondition | Input chi tiết | Return (Thực tế) | Exception (Thực tế) | Log Message (Thực tế) | Kết quả | Defect ID |
| :---: | :---: | :--- | :--- | :--- | :--- | :--- | :---: | :---: |
| `UTCID01` | **N** | Tài khoản ADMIN đã đăng nhập; tài khoản student1 và lớp danh nghĩa DHKTPM17B_G3 đang tồn tại. | `targetUserId`="193"; `name & email`=name="Trần Văn Sinh Đã Sửa", email="sv1.updated@student.iuh.edu.vn"; `role & status`=role="STUDENT", status=true, gender="Nữ", phone="0988776655"; `studentCode & classGroupId`=studentCode="SV2026001_M", classGroupId="27" | Success (HTTP 200) | `None` | Thao tác người dùng thành công (email=sv1.updated@student.iuh.edu.vn, status=true) | PASS (`P`) | - |
| `UTCID02` | **B** | Tài khoản ADMIN đã đăng nhập; student1 hiện đang gắn với lớp danh nghĩa DHKTPM17A_G3 và status=true. | `targetUserId`="199"; `name & email`=Giữ nguyên (không truyền); `role & status`=status=false; `studentCode & classGroupId`=classGroupId="" (chuỗi rỗng để gỡ lớp) | Success (HTTP 200) | `None` | Thao tác người dùng thành công (email=sv1.g3@student.iuh.edu.vn, status=false) | PASS (`P`) | - |
| `UTCID03` | **A** | Tài khoản ADMIN đã đăng nhập; không tồn tại người dùng có id=999999. | `targetUserId`="999999" (không tồn tại); `name & email`=name="Người Dùng Ảo"; `role & status`=status=true; `studentCode & classGroupId`=null | Fail (HTTP 404) | `ResourceNotFoundException` | User not found: 999999 | PASS (`P`) | - |
| `UTCID04` | **A** | Tài khoản ADMIN đã đăng nhập; student1 và student2 đều đã tồn tại với 2 email riêng biệt. | `targetUserId`="211"; `name & email`=email="sv2.g3@student.iuh.edu.vn" (thuộc về student2); `role & status`=status=true; `studentCode & classGroupId`=null | Fail (HTTP 400) | `IllegalArgumentException` | Email already in use: sv2.g3@student.iuh.edu.vn | PASS (`P`) | - |
| `UTCID05` | **A** | Tài khoản ADMIN đã đăng nhập; student2 đang sở hữu mã số sinh viên SV2026002. | `targetUserId`="217"; `name & email`=Giữ nguyên; `role & status`=callerRole="ADMIN"; `studentCode & classGroupId`=studentCode="SV2026002" (trùng student2) | Success (HTTP 200) | `None` | Thao tác người dùng thành công (email=sv1.g3@student.iuh.edu.vn, status=true) | **FAIL (`F`)** | `DEF-USER-02` |
| `UTCID06` | **A** | Tài khoản đang đăng nhập mang vai trò STUDENT (không có quyền ADMIN). | `targetUserId`="224"; `name & email`=name="Sửa Trái Phép"; `role & status`=callerRole="STUDENT"; `studentCode & classGroupId`=null | Fail (HTTP 403) | `HttpStatus403` | Không có nội dung phản hồi | PASS (`P`) | - |

---

### 9. Hàm kiểm thử: `Quản lý người dùng - Xoá mềm người dùng` (`UserController.deleteUser / UserService.softDeleteUser`)

#### 1) Thông tin chung & Thống kê Test Case

| Function Code | `UserController.deleteUser / UserService.softDeleteUser` | Function Name | Quản lý người dùng - Xoá mềm người dùng |
| :--- | :--- | :--- | :--- |
| **Created By** | Đặng Gia Bảo (`baodang96`) | **Executed By** | Automated Test Runner (JUnit 5) |
| **Lines of code** | 13 | **Lack of test cases** | 0 |
| **Test requirement** | Kiểm tra Admin xoá mềm (vô hiệu hoá status=false) tài khoản người dùng theo ID hoặc mã số sinh viên. | **Executed Date** | 2026-11-25 |

| Passed | Failed | Untested | N (Normal) | A (Abnormal) | B (Boundary) | Total Test Cases |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **4** | **1** | **0** | **1** | **3** | **1** | **5** |

#### 2) Precondition (Điều kiện tiên quyết & Ràng buộc dữ liệu)

| Field / Thành phần | Condition (Điều kiện hợp lệ & Tiền điều kiện) |
| :--- | :--- |
| **Phân quyền & An toàn quản trị** | Chỉ Quản trị viên (ROLE_ADMIN) có quyền gọi DELETE /api/admin/users/{id}; không được tự vô hiệu hóa chính tài khoản Admin đang đăng nhập. |
| **id (Định danh người dùng)** | Hỗ trợ khóa chính ID số, mã sinh viên (studentCode) hoặc email tồn tại trong hệ thống; thực hiện xóa mềm (status = false). |

#### 3) Bảng Ma trận Test Case (UTC Specification & Execution Matrix)

| Phân vùng | Hạng mục / Tham số | Giá trị / Điều kiện kiểm chứng | UTCID01 | UTCID02 | UTCID03 | UTCID04 | UTCID05 |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **Condition** | **Precondition** | Tài khoản ADMIN đã đăng nhập; tài khoản student1 đang hoạt động (status=true). | **O** |  |  |  |  |
|  |  | Tài khoản ADMIN đã đăng nhập; student2 có mã sinh viên SV2026002 và đang có status=true. |  | **O** |  |  |  |
|  |  | Tài khoản ADMIN đã đăng nhập; không có người dùng nào mang ID hoặc mã 999999. |  |  | **O** |  |  |
|  |  | Người gọi đăng nhập bằng tài khoản LECTURER; mục tiêu là student1. |  |  |  | **O** |  |
|  |  | Tài khoản ADMIN đang đăng nhập gọi API xoá mềm với ID của chính mình. |  |  |  |  | **O** |
| | **Input: `targetId`** | `"229"` | **O** |  |  |  |  |
| |  | `"SV2026002" (tra cứu theo mã SV)` |  | **O** |  |  |  |
| |  | `"999999"` |  |  | **O** |  |  |
| |  | `"247"` |  |  |  | **O** |  |
| |  | `"250" (chính adminId đang đăng nhập)` |  |  |  |  | **O** |
| | **Input: `callerRole`** | `"ADMIN"` | **O** | **O** | **O** |  | **O** |
| |  | `"LECTURER"` |  |  |  | **O** |  |
| **Confirm** | **Return** | Success (HTTP 200) | **O** | **O** |  |  | **O** |
|  |  | Fail (HTTP 404) |  |  | **O** |  |  |
|  |  | Fail (HTTP 403) |  |  |  | **O** |  |
| | **Exception** | `None` | **O** | **O** |  |  | **O** |
| |  | `ResourceNotFoundException` |  |  | **O** |  |  |
| |  | `HttpStatus403` |  |  |  | **O** |  |
| | **Log message** | Thao tác người dùng thành công (email=sv1.g3@student.iuh.edu.vn, status=false) | **O** |  |  |  |  |
| |  | Thao tác người dùng thành công (email=sv2.g3@student.iuh.edu.vn, status=false) |  | **O** |  |  |  |
| |  | User not found: 999999 |  |  | **O** |  |  |
| |  | Không có nội dung phản hồi |  |  |  | **O** |  |
| |  | Thao tác người dùng thành công (email=admin.g3@iuh.edu.vn, status=false) |  |  |  |  | **O** |
| **Result** | **Type (N/A/B)** | Normal / Abnormal / Boundary | **N** | **B** | **A** | **A** | **A** |
| | **Passed/Failed** | P : Passed, F : Failed | **P** | **P** | **P** | **P** | **F** |
| | **Executed Date** | Ngày chạy kiểm thử tự động | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 |
| | **Defect ID** | Mã lỗi ghi nhận (nếu Failed) | - | - | - | - | `DEF-USER-03` |

#### 4) Chi tiết dữ liệu thực thi từng Test Case (Input / Return / Exception / Log)

| Test Case ID | Loại | Precondition | Input chi tiết | Return (Thực tế) | Exception (Thực tế) | Log Message (Thực tế) | Kết quả | Defect ID |
| :---: | :---: | :--- | :--- | :--- | :--- | :--- | :---: | :---: |
| `UTCID01` | **N** | Tài khoản ADMIN đã đăng nhập; tài khoản student1 đang hoạt động (status=true). | `targetId`="229"; `callerRole`="ADMIN" | Success (HTTP 200) | `None` | Thao tác người dùng thành công (email=sv1.g3@student.iuh.edu.vn, status=false) | PASS (`P`) | - |
| `UTCID02` | **B** | Tài khoản ADMIN đã đăng nhập; student2 có mã sinh viên SV2026002 và đang có status=true. | `targetId`="SV2026002" (tra cứu theo mã SV); `callerRole`="ADMIN" | Success (HTTP 200) | `None` | Thao tác người dùng thành công (email=sv2.g3@student.iuh.edu.vn, status=false) | PASS (`P`) | - |
| `UTCID03` | **A** | Tài khoản ADMIN đã đăng nhập; không có người dùng nào mang ID hoặc mã 999999. | `targetId`="999999"; `callerRole`="ADMIN" | Fail (HTTP 404) | `ResourceNotFoundException` | User not found: 999999 | PASS (`P`) | - |
| `UTCID04` | **A** | Người gọi đăng nhập bằng tài khoản LECTURER; mục tiêu là student1. | `targetId`="247"; `callerRole`="LECTURER" | Fail (HTTP 403) | `HttpStatus403` | Không có nội dung phản hồi | PASS (`P`) | - |
| `UTCID05` | **A** | Tài khoản ADMIN đang đăng nhập gọi API xoá mềm với ID của chính mình. | `targetId`="250" (chính adminId đang đăng nhập); `callerRole`="ADMIN" | Success (HTTP 200) | `None` | Thao tác người dùng thành công (email=admin.g3@iuh.edu.vn, status=false) | **FAIL (`F`)** | `DEF-USER-03` |

---

## Chức năng 8. Quản lý buổi học (Thêm, xoá, sửa)

### 10. Hàm kiểm thử: `Quản lý buổi học - Thêm danh sách buổi học` (`CourseLessonService.createLessonsForCourse`)

#### 1) Thông tin chung & Thống kê Test Case

| Function Code | `CourseLessonService.createLessonsForCourse` | Function Name | Quản lý buổi học - Thêm danh sách buổi học |
| :--- | :--- | :--- | :--- |
| **Created By** | Đặng Gia Bảo (`baodang96`) | **Executed By** | Automated Test Runner (JUnit 5) |
| **Lines of code** | 78 | **Lack of test cases** | 0 |
| **Test requirement** | Kiểm tra khởi tạo danh sách buổi học cho lớp học phần, kiểm tra khớp tổng số buổi/tiết, giới hạn tiết 1-16 trong 1 ca duy nhất, không trùng giờ và tự động sắp xếp. | **Executed Date** | 2026-11-25 |

| Passed | Failed | Untested | N (Normal) | A (Abnormal) | B (Boundary) | Total Test Cases |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **9** | **0** | **0** | **1** | **6** | **2** | **9** |

#### 2) Precondition (Điều kiện tiên quyết & Ràng buộc dữ liệu)

| Field / Thành phần | Condition (Điều kiện hợp lệ & Tiền điều kiện) |
| :--- | :--- |
| **Lớp học phần (Course)** | Đã lưu trong CSDL với cấu hình totalSessions (tổng số buổi) và totalPeriods (tổng số tiết) xác định. |
| **Danh sách buổi học (lessonDtos)** | Không được rỗng; số phần tử phải bằng đúng totalSessions và tổng numPeriods bằng đúng totalPeriods. |
| **Khung 16 tiết & Ca học** | Tiết bắt đầu từ 1..16, numPeriods >= 1; mỗi buổi chỉ được nằm trọn trong 1 ca duy nhất (Sáng: 1-6, Chiều: 7-12, Tối: 13-16) và không trùng tiết cùng ngày. |

#### 3) Bảng Ma trận Test Case (UTC Specification & Execution Matrix)

| Phân vùng | Hạng mục / Tham số | Giá trị / Điều kiện kiểm chứng | UTCID01 | UTCID02 | UTCID03 | UTCID04 | UTCID05 | UTCID06 | UTCID07 | UTCID08 | UTCID09 |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Condition** | **Precondition** | Lớp học phần cấu hình totalSessions=3, totalPeriods=9 chưa có lịch buổi học. | **O** |  |  |  |  |  |  |  |  |
|  |  | Lớp học phần cấu hình totalSessions=3, totalPeriods=16. |  | **O** |  |  |  |  |  |  |  |
|  |  | Lớp học phần cấu hình totalSessions=2, totalPeriods=2. |  |  | **O** |  |  |  |  |  |  |
|  |  | Lớp học phần cấu hình totalSessions=3, totalPeriods=9. |  |  |  | **O** | **O** | **O** |  |  |  |
|  |  | Lớp học phần cấu hình totalSessions=1, totalPeriods=3; hệ thống chỉ có Tiết 1..16. |  |  |  |  |  |  | **O** |  |  |
|  |  | Lớp học phần cấu hình totalSessions=1, totalPeriods=3; Ca Sáng là Tiết 1-6, Ca Chiều là... |  |  |  |  |  |  |  | **O** |  |
|  |  | Lớp học phần cấu hình totalSessions=2, totalPeriods=6. |  |  |  |  |  |  |  |  | **O** |
| | **Input: `courseConfig`** | `totalSessions=3, totalPeriods=9` | **O** |  |  | **O** | **O** | **O** |  |  |  |
| |  | `totalSessions=3, totalPeriods=16` |  | **O** |  |  |  |  |  |  |  |
| |  | `totalSessions=2, totalPeriods=2` |  |  | **O** |  |  |  |  |  |  |
| |  | `totalSessions=1, totalPeriods=3` |  |  |  |  |  |  | **O** | **O** |  |
| |  | `totalSessions=2, totalPeriods=6` |  |  |  |  |  |  |  |  | **O** |
| | **Input: `lessonList`** | `[2026-09-20, 2026-09-10, 2026-09-15] (ngày lộn xộn)` | **O** |  |  |  |  |  |  |  |  |
| |  | `3 buổi học ngày 10/09/2026 ở 3 ca Sáng, Chiều, Tối` |  | **O** |  |  |  |  |  |  |  |
| |  | `[2026-09-10, 2026-09-11]` |  |  | **O** |  |  |  |  |  |  |
| |  | `List.of() (danh sách rỗng)` |  |  |  | **O** |  |  |  |  |  |
| |  | `2 buổi học (khác totalSessions=3)` |  |  |  |  | **O** |  |  |  |  |
| |  | `3 buổi học [10/09, 15/09, 20/09]` |  |  |  |  |  | **O** |  |  |  |
| |  | `1 buổi học ngày 2026-09-10` |  |  |  |  |  |  | **O** | **O** |  |
| |  | `2 buổi cùng ngày 2026-09-10` |  |  |  |  |  |  |  |  | **O** |
| | **Input: `shiftAndPeriods`** | `Mỗi buổi Tiết 1-3 (3 tiết, Ca Sáng)` | **O** |  |  |  |  |  |  |  |  |
| |  | `B1: Tiết 1-6 (6 tiết), B2: Tiết 7-12 (6 tiết), B3: Tiết 13-16 (4 tiết)` |  | **O** |  |  |  |  |  |  |  |
| |  | `Buổi 1: Tiết 1 (1 tiết), Buổi 2: Tiết 16 (1 tiết)` |  |  | **O** |  |  |  |  |  |  |
| |  | `Không có` |  |  |  | **O** |  |  |  |  |  |
| |  | `Mỗi buổi Tiết 1-3 (tổng 6 tiết)` |  |  |  |  | **O** |  |  |  |  |
| |  | `3 tiết + 3 tiết + 2 tiết = 8 tiết (khác totalPeriods=9)` |  |  |  |  |  | **O** |  |  |  |
| |  | `startPeriod=17, numPeriods=3 (ngoài phạm vi 1..16)` |  |  |  |  |  |  | **O** |  |  |
| |  | `startPeriod=5, numPeriods=3 -> Tiết 5-7 (vắt qua Ca Sáng & Ca Chiều)` |  |  |  |  |  |  |  | **O** |  |
| |  | `Buổi 1: Tiết 1-3, Buổi 2: Tiết 3-5 (trùng Tiết 3)` |  |  |  |  |  |  |  |  | **O** |
| **Confirm** | **Return** | Success | **O** | **O** | **O** |  |  |  |  |  |  |
|  |  | Fail |  |  |  | **O** | **O** | **O** | **O** | **O** | **O** |
| | **Exception** | `None` | **O** | **O** | **O** |  |  |  |  |  |  |
| |  | `IllegalArgumentException` |  |  |  | **O** | **O** | **O** | **O** | **O** | **O** |
| | **Log message** | Created 3 lessons: B1=2026-09-10, B2=2026-09-15, B3=2026-09-20 | **O** |  |  |  |  |  |  |  |  |
| |  | Created 3 full-shift lessons (endPeriods=6,12,16) |  | **O** |  |  |  |  |  |  |  |
| |  | Created 2 edge lessons (P1, P16) |  |  | **O** |  |  |  |  |  |  |
| |  | Danh sách lịch các buổi học không được để trống! |  |  |  | **O** |  |  |  |  |  |
| |  | Số lượng buổi học trong file (2 buổi) không khớp với Tổng số buổi học của lớp (3 buổi)! |  |  |  |  | **O** |  |  |  |  |
| |  | Tổng số tiết học trong lịch (8 tiết) không khớp với Tổng số tiết học của lớp (9 tiết)! |  |  |  |  |  | **O** |  |  |  |
| |  | Dòng 1 (Ngày 10/09/2026): Tiết bắt đầu phải nằm trong khoảng 1 đến 16! |  |  |  |  |  |  | **O** |  |  |
| |  | Dòng 1 (Ngày 10/09/2026): Tiết 5–7 bị vắt qua nhiều ca học! Một buổi học chỉ được nằm t... |  |  |  |  |  |  |  | **O** |  |
| |  | Lịch học bị trùng khung giờ trong ngày 10/09/2026: Tiết 1-3 giao với Tiết 3-5! |  |  |  |  |  |  |  |  | **O** |
| **Result** | **Type (N/A/B)** | Normal / Abnormal / Boundary | **N** | **B** | **B** | **A** | **A** | **A** | **A** | **A** | **A** |
| | **Passed/Failed** | P : Passed, F : Failed | **P** | **P** | **P** | **P** | **P** | **P** | **P** | **P** | **P** |
| | **Executed Date** | Ngày chạy kiểm thử tự động | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 |
| | **Defect ID** | Mã lỗi ghi nhận (nếu Failed) | - | - | - | - | - | - | - | - | - |

#### 4) Chi tiết dữ liệu thực thi từng Test Case (Input / Return / Exception / Log)

| Test Case ID | Loại | Precondition | Input chi tiết | Return (Thực tế) | Exception (Thực tế) | Log Message (Thực tế) | Kết quả | Defect ID |
| :---: | :---: | :--- | :--- | :--- | :--- | :--- | :---: | :---: |
| `UTCID01` | **N** | Lớp học phần cấu hình totalSessions=3, totalPeriods=9 chưa có lịch buổi học. | `courseConfig`=totalSessions=3, totalPeriods=9; `lessonList`=[2026-09-20, 2026-09-10, 2026-09-15] (ngày lộn xộn); `shiftAndPeriods`=Mỗi buổi Tiết 1-3 (3 tiết, Ca Sáng) | Success | `None` | Created 3 lessons: B1=2026-09-10, B2=2026-09-15, B3=2026-09-20 | PASS (`P`) | - |
| `UTCID02` | **B** | Lớp học phần cấu hình totalSessions=3, totalPeriods=16. | `courseConfig`=totalSessions=3, totalPeriods=16; `lessonList`=3 buổi học ngày 10/09/2026 ở 3 ca Sáng, Chiều, Tối; `shiftAndPeriods`=B1: Tiết 1-6 (6 tiết), B2: Tiết 7-12 (6 tiết), B3: Tiết 13-16 (4 tiết) | Success | `None` | Created 3 full-shift lessons (endPeriods=6,12,16) | PASS (`P`) | - |
| `UTCID03` | **B** | Lớp học phần cấu hình totalSessions=2, totalPeriods=2. | `courseConfig`=totalSessions=2, totalPeriods=2; `lessonList`=[2026-09-10, 2026-09-11]; `shiftAndPeriods`=Buổi 1: Tiết 1 (1 tiết), Buổi 2: Tiết 16 (1 tiết) | Success | `None` | Created 2 edge lessons (P1, P16) | PASS (`P`) | - |
| `UTCID04` | **A** | Lớp học phần cấu hình totalSessions=3, totalPeriods=9. | `courseConfig`=totalSessions=3, totalPeriods=9; `lessonList`=List.of() (danh sách rỗng); `shiftAndPeriods`=Không có | Fail | `IllegalArgumentException` | Danh sách lịch các buổi học không được để trống! | PASS (`P`) | - |
| `UTCID05` | **A** | Lớp học phần cấu hình totalSessions=3, totalPeriods=9. | `courseConfig`=totalSessions=3, totalPeriods=9; `lessonList`=2 buổi học (khác totalSessions=3); `shiftAndPeriods`=Mỗi buổi Tiết 1-3 (tổng 6 tiết) | Fail | `IllegalArgumentException` | Số lượng buổi học trong file (2 buổi) không khớp với Tổng số buổi học của lớp (3 buổi)! | PASS (`P`) | - |
| `UTCID06` | **A** | Lớp học phần cấu hình totalSessions=3, totalPeriods=9. | `courseConfig`=totalSessions=3, totalPeriods=9; `lessonList`=3 buổi học [10/09, 15/09, 20/09]; `shiftAndPeriods`=3 tiết + 3 tiết + 2 tiết = 8 tiết (khác totalPeriods=9) | Fail | `IllegalArgumentException` | Tổng số tiết học trong lịch (8 tiết) không khớp với Tổng số tiết học của lớp (9 tiết)! | PASS (`P`) | - |
| `UTCID07` | **A** | Lớp học phần cấu hình totalSessions=1, totalPeriods=3; hệ thống chỉ có Tiết 1..16. | `courseConfig`=totalSessions=1, totalPeriods=3; `lessonList`=1 buổi học ngày 2026-09-10; `shiftAndPeriods`=startPeriod=17, numPeriods=3 (ngoài phạm vi 1..16) | Fail | `IllegalArgumentException` | Dòng 1 (Ngày 10/09/2026): Tiết bắt đầu phải nằm trong khoảng 1 đến 16! | PASS (`P`) | - |
| `UTCID08` | **A** | Lớp học phần cấu hình totalSessions=1, totalPeriods=3; Ca Sáng là Tiết 1-6, Ca Chiều là Tiết 7-12. | `courseConfig`=totalSessions=1, totalPeriods=3; `lessonList`=1 buổi học ngày 2026-09-10; `shiftAndPeriods`=startPeriod=5, numPeriods=3 -> Tiết 5-7 (vắt qua Ca Sáng & Ca Chiều) | Fail | `IllegalArgumentException` | Dòng 1 (Ngày 10/09/2026): Tiết 5–7 bị vắt qua nhiều ca học! Một buổi học chỉ được nằm trong 1 ca duy nhất (Sáng: Tiết 1–6 tối đa 6 tiết, Chiều: Tiết 7–12 tối đa 6 tiết, Tối: Tiết 13–16 tối đa 4 tiết). | PASS (`P`) | - |
| `UTCID09` | **A** | Lớp học phần cấu hình totalSessions=2, totalPeriods=6. | `courseConfig`=totalSessions=2, totalPeriods=6; `lessonList`=2 buổi cùng ngày 2026-09-10; `shiftAndPeriods`=Buổi 1: Tiết 1-3, Buổi 2: Tiết 3-5 (trùng Tiết 3) | Fail | `IllegalArgumentException` | Lịch học bị trùng khung giờ trong ngày 10/09/2026: Tiết 1-3 giao với Tiết 3-5! | PASS (`P`) | - |

---

### 11. Hàm kiểm thử: `Quản lý buổi học - Sửa lịch buổi học` (`CourseLessonController.updateLessonSchedule / CourseLessonService.updateLessonSchedule`)

#### 1) Thông tin chung & Thống kê Test Case

| Function Code | `CourseLessonController.updateLessonSchedule / CourseLessonService.updateLessonSchedule` | Function Name | Quản lý buổi học - Sửa lịch buổi học |
| :--- | :--- | :--- | :--- |
| **Created By** | Đặng Gia Bảo (`baodang96`) | **Executed By** | Automated Test Runner (JUnit 5) |
| **Lines of code** | 132 | **Lack of test cases** | 0 |
| **Test requirement** | Kiểm tra Admin dời ngày học và tiết bắt đầu của buổi học chưa diễn ra, khóa buổi đã học/đã tạo QR, kiểm tra trùng giờ và tự động đánh lại thứ tự buổi. | **Executed Date** | 2026-11-25 |

| Passed | Failed | Untested | N (Normal) | A (Abnormal) | B (Boundary) | Total Test Cases |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **8** | **0** | **0** | **1** | **6** | **1** | **8** |

#### 2) Precondition (Điều kiện tiên quyết & Ràng buộc dữ liệu)

| Field / Thành phần | Condition (Điều kiện hợp lệ & Tiền điều kiện) |
| :--- | :--- |
| **Phân quyền & Trạng thái khóa** | Chỉ Quản trị viên (ROLE_ADMIN) được phép đổi lịch; lớp học phần còn hiệu lực; buổi học chưa bắt đầu (now < startInstant) và chưa tạo phiên QR. |
| **lessonDate & startPeriod** | Bắt buộc nhập; thời gian bắt đầu mới phải nằm ở tương lai, không vắt qua nhiều ca học và không giao cắt tiết với buổi học khác của lớp. |

#### 3) Bảng Ma trận Test Case (UTC Specification & Execution Matrix)

| Phân vùng | Hạng mục / Tham số | Giá trị / Điều kiện kiểm chứng | UTCID01 | UTCID02 | UTCID03 | UTCID04 | UTCID05 | UTCID06 | UTCID07 | UTCID08 |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Condition** | **Precondition** | Đồng hồ hệ thống ở 01/09/2026 08:00; lớp có 3 buổi (10/09, 15/09, 20/09) đều chưa diễn ... | **O** |  |  |  |  |  |  |  |
|  |  | Đồng hồ ở 01/09/2026 08:00; Buổi 3 có thời lượng 3 tiết chưa diễn ra. |  | **O** |  |  |  |  |  |  |
|  |  | Tài khoản ADMIN đã xác thực; buổi học chưa diễn ra. |  |  | **O** |  |  |  |  |  |
|  |  | Tài khoản ADMIN đã đăng nhập; lớp học phần tồn tại nhưng lessonId=999999 không tồn tại. |  |  |  | **O** |  |  |  |  |
|  |  | Đồng hồ ở 10/09/2026 09:30; Buổi 1 (10/09/2026, 06:30-09:00) đã diễn ra. |  |  |  |  | **O** |  |  |  |
|  |  | Đồng hồ hiện tại là 01/09/2026 08:00; Buổi 1 (10/09/2026) chưa diễn ra. |  |  |  |  |  | **O** |  |  |
|  |  | Đồng hồ ở 01/09/2026 08:00; Buổi 2 đang xếp ngày 15/09/2026 Tiết 1-3. |  |  |  |  |  |  | **O** |  |
|  |  | Người gọi đăng nhập bằng tài khoản LECTURER thay vì ADMIN. |  |  |  |  |  |  |  | **O** |
| | **Input: `courseId & lessonId`** | `courseId=104, lessonId=57 (Buổi 3 - 20/09)` | **O** |  |  |  |  |  |  |  |
| |  | `courseId=106, lessonId=60` |  | **O** |  |  |  |  |  |  |
| |  | `courseId=108, lessonId=61` |  |  | **O** |  |  |  |  |  |
| |  | `courseId=110, lessonId=999999` |  |  |  | **O** |  |  |  |  |
| |  | `courseId=112, lessonId=67` |  |  |  |  | **O** |  |  |  |
| |  | `courseId=114, lessonId=70` |  |  |  |  |  | **O** |  |  |
| |  | `courseId=116, lessonId=75` |  |  |  |  |  |  | **O** |  |
| |  | `courseId=118, lessonId=78` |  |  |  |  |  |  |  | **O** |
| | **Input: `lessonDate`** | `"2026-09-05"` | **O** |  |  |  |  |  |  |  |
| |  | `"2026-09-25"` |  | **O** |  | **O** | **O** |  |  | **O** |
| |  | `"" (bỏ trống)` |  |  | **O** |  |  |  |  |  |
| |  | `"2026-08-25" (quá khứ so với 01/09/2026)` |  |  |  |  |  | **O** |  |  |
| |  | `"2026-09-15" (cùng ngày với Buổi 2)` |  |  |  |  |  |  | **O** |  |
| | **Input: `startPeriod`** | `7 (Ca Chiều, Tiết 7-9)` | **O** |  |  |  |  |  |  |  |
| |  | `14 (Tiết 14-16, biên cuối Ca Tối)` |  | **O** |  |  |  |  |  |  |
| |  | `1` |  |  | **O** | **O** | **O** | **O** |  |  |
| |  | `2 (Tiết 2-4 giao cắt với Tiết 1-3 của Buổi 2)` |  |  |  |  |  |  | **O** |  |
| |  | `7` |  |  |  |  |  |  |  | **O** |
| | **Input: `lessonState & callerRole`** | `UPCOMING (chưa diễn ra), callerRole="ADMIN"` | **O** |  |  |  |  |  |  |  |
| |  | `UPCOMING, callerRole="ADMIN"` |  | **O** | **O** |  |  | **O** | **O** |  |
| |  | `Không tồn tại, callerRole="ADMIN"` |  |  |  | **O** |  |  |  |  |
| |  | `COMPLETED (đã qua giờ bắt đầu), callerRole="ADMIN"` |  |  |  |  | **O** |  |  |  |
| |  | `UPCOMING, callerRole="LECTURER"` |  |  |  |  |  |  |  | **O** |
| **Confirm** | **Return** | Success (HTTP 200) | **O** | **O** |  |  |  |  |  |  |
|  |  | Fail (HTTP 400) |  |  | **O** |  | **O** | **O** | **O** |  |
|  |  | Fail (HTTP 404) |  |  |  | **O** |  |  |  |  |
|  |  | Fail (HTTP 403) |  |  |  |  |  |  |  | **O** |
| | **Exception** | `None` | **O** | **O** |  |  |  |  |  |  |
| |  | `IllegalArgumentException` |  |  | **O** |  |  | **O** | **O** |  |
| |  | `ResourceNotFoundException` |  |  |  | **O** |  |  |  |  |
| |  | `IllegalStateException` |  |  |  |  | **O** |  |  |  |
| |  | `HttpStatus403` |  |  |  |  |  |  |  | **O** |
| | **Log message** | Thành công (trả về danh sách 3 bản ghi) | **O** | **O** |  |  |  |  |  |  |
| |  | Vui lòng chọn ngày học mới! |  |  | **O** |  |  |  |  |  |
| |  | Không tìm thấy buổi học: 999999 |  |  |  | **O** |  |  |  |  |
| |  | Buổi học này đã diễn ra nên bị khóa, không thể chỉnh sửa thời gian! |  |  |  |  | **O** |  |  |  |
| |  | Thời gian mới của buổi học phải nằm ở tương lai (sau thời điểm hiện tại)! |  |  |  |  |  | **O** |  |  |
| |  | Khung giờ mới (Ngày 15/09/2026, Tiết 2-4) bị trùng với Buổi 2 (Tiết 1-3)! |  |  |  |  |  |  | **O** |  |
| |  | Không có nội dung phản hồi |  |  |  |  |  |  |  | **O** |
| **Result** | **Type (N/A/B)** | Normal / Abnormal / Boundary | **N** | **B** | **A** | **A** | **A** | **A** | **A** | **A** |
| | **Passed/Failed** | P : Passed, F : Failed | **P** | **P** | **P** | **P** | **P** | **P** | **P** | **P** |
| | **Executed Date** | Ngày chạy kiểm thử tự động | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 |
| | **Defect ID** | Mã lỗi ghi nhận (nếu Failed) | - | - | - | - | - | - | - | - |

#### 4) Chi tiết dữ liệu thực thi từng Test Case (Input / Return / Exception / Log)

| Test Case ID | Loại | Precondition | Input chi tiết | Return (Thực tế) | Exception (Thực tế) | Log Message (Thực tế) | Kết quả | Defect ID |
| :---: | :---: | :--- | :--- | :--- | :--- | :--- | :---: | :---: |
| `UTCID01` | **N** | Đồng hồ hệ thống ở 01/09/2026 08:00; lớp có 3 buổi (10/09, 15/09, 20/09) đều chưa diễn ra; ADMIN đăng nhập. | `courseId & lessonId`=courseId=104, lessonId=57 (Buổi 3 - 20/09); `lessonDate`="2026-09-05"; `startPeriod`=7 (Ca Chiều, Tiết 7-9); `lessonState & callerRole`=UPCOMING (chưa diễn ra), callerRole="ADMIN" | Success (HTTP 200) | `None` | Thành công (trả về danh sách 3 bản ghi) | PASS (`P`) | - |
| `UTCID02` | **B** | Đồng hồ ở 01/09/2026 08:00; Buổi 3 có thời lượng 3 tiết chưa diễn ra. | `courseId & lessonId`=courseId=106, lessonId=60; `lessonDate`="2026-09-25"; `startPeriod`=14 (Tiết 14-16, biên cuối Ca Tối); `lessonState & callerRole`=UPCOMING, callerRole="ADMIN" | Success (HTTP 200) | `None` | Thành công (trả về danh sách 3 bản ghi) | PASS (`P`) | - |
| `UTCID03` | **A** | Tài khoản ADMIN đã xác thực; buổi học chưa diễn ra. | `courseId & lessonId`=courseId=108, lessonId=61; `lessonDate`="" (bỏ trống); `startPeriod`=1; `lessonState & callerRole`=UPCOMING, callerRole="ADMIN" | Fail (HTTP 400) | `IllegalArgumentException` | Vui lòng chọn ngày học mới! | PASS (`P`) | - |
| `UTCID04` | **A** | Tài khoản ADMIN đã đăng nhập; lớp học phần tồn tại nhưng lessonId=999999 không tồn tại. | `courseId & lessonId`=courseId=110, lessonId=999999; `lessonDate`="2026-09-25"; `startPeriod`=1; `lessonState & callerRole`=Không tồn tại, callerRole="ADMIN" | Fail (HTTP 404) | `ResourceNotFoundException` | Không tìm thấy buổi học: 999999 | PASS (`P`) | - |
| `UTCID05` | **A** | Đồng hồ ở 10/09/2026 09:30; Buổi 1 (10/09/2026, 06:30-09:00) đã diễn ra. | `courseId & lessonId`=courseId=112, lessonId=67; `lessonDate`="2026-09-25"; `startPeriod`=1; `lessonState & callerRole`=COMPLETED (đã qua giờ bắt đầu), callerRole="ADMIN" | Fail (HTTP 400) | `IllegalStateException` | Buổi học này đã diễn ra nên bị khóa, không thể chỉnh sửa thời gian! | PASS (`P`) | - |
| `UTCID06` | **A** | Đồng hồ hiện tại là 01/09/2026 08:00; Buổi 1 (10/09/2026) chưa diễn ra. | `courseId & lessonId`=courseId=114, lessonId=70; `lessonDate`="2026-08-25" (quá khứ so với 01/09/2026); `startPeriod`=1; `lessonState & callerRole`=UPCOMING, callerRole="ADMIN" | Fail (HTTP 400) | `IllegalArgumentException` | Thời gian mới của buổi học phải nằm ở tương lai (sau thời điểm hiện tại)! | PASS (`P`) | - |
| `UTCID07` | **A** | Đồng hồ ở 01/09/2026 08:00; Buổi 2 đang xếp ngày 15/09/2026 Tiết 1-3. | `courseId & lessonId`=courseId=116, lessonId=75; `lessonDate`="2026-09-15" (cùng ngày với Buổi 2); `startPeriod`=2 (Tiết 2-4 giao cắt với Tiết 1-3 của Buổi 2); `lessonState & callerRole`=UPCOMING, callerRole="ADMIN" | Fail (HTTP 400) | `IllegalArgumentException` | Khung giờ mới (Ngày 15/09/2026, Tiết 2-4) bị trùng với Buổi 2 (Tiết 1-3)! | PASS (`P`) | - |
| `UTCID08` | **A** | Người gọi đăng nhập bằng tài khoản LECTURER thay vì ADMIN. | `courseId & lessonId`=courseId=118, lessonId=78; `lessonDate`="2026-09-25"; `startPeriod`=7; `lessonState & callerRole`=UPCOMING, callerRole="LECTURER" | Fail (HTTP 403) | `HttpStatus403` | Không có nội dung phản hồi | PASS (`P`) | - |

---

### 12. Hàm kiểm thử: `Quản lý buổi học - Xoá lịch buổi học & Đóng phiên buổi học` (`CourseLessonRepository.deleteByCourseId & SessionController.closeSession`)

#### 1) Thông tin chung & Thống kê Test Case

| Function Code | `CourseLessonRepository.deleteByCourseId & SessionController.closeSession` | Function Name | Quản lý buổi học - Xoá lịch buổi học & Đóng phiên buổi học |
| :--- | :--- | :--- | :--- |
| **Created By** | Đặng Gia Bảo (`baodang96`) | **Executed By** | Automated Test Runner (JUnit 5) |
| **Lines of code** | 55 | **Lack of test cases** | 0 |
| **Test requirement** | Kiểm tra xoá lịch buổi học của lớp học phần, ràng buộc toàn vẹn khi buổi học đã có phiên điểm danh, API xoá lẻ buổi học và đóng sớm phiên điểm danh. | **Executed Date** | 2026-11-25 |

| Passed | Failed | Untested | N (Normal) | A (Abnormal) | B (Boundary) | Total Test Cases |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **5** | **1** | **0** | **3** | **2** | **1** | **6** |

#### 2) Precondition (Điều kiện tiên quyết & Ràng buộc dữ liệu)

| Field / Thành phần | Condition (Điều kiện hợp lệ & Tiền điều kiện) |
| :--- | :--- |
| **Toàn vẹn dữ liệu buổi học** | Buổi học chưa phát sinh phiên điểm danh (ClassSession) mới được xóa vật lý; nếu đã có phiên điểm danh phải bị chặn bởi khóa ngoại để bảo toàn lịch sử. |
| **Đóng phiên buổi học (closeSession)** | Chỉ Giảng viên tạo phiên hoặc phụ trách lớp mới được đóng phiên; phiên ACTIVE lần đầu chuyển sang EXPIRED (nếu còn trong khung mở lại), phiên REOPENED chuyển hẳn sang CLOSED. |

#### 3) Bảng Ma trận Test Case (UTC Specification & Execution Matrix)

| Phân vùng | Hạng mục / Tham số | Giá trị / Điều kiện kiểm chứng | UTCID01 | UTCID02 | UTCID03 | UTCID04 | UTCID05 | UTCID06 |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Condition** | **Precondition** | Lớp học phần có 3 buổi học chưa gắn bất kỳ phiên điểm danh nào. | **O** |  |  |  |  |  |
|  |  | Phiên điểm danh của Buổi 1 đang ACTIVE trong khung giờ học; Giảng viên phụ trách (lectu... |  | **O** |  |  |  |  |
|  |  | Phiên điểm danh gắn Buổi 1 đang ở trạng thái REOPENED (đã dùng lượt gia hạn); Giảng viê... |  |  | **O** |  |  |  |
|  |  | Phiên điểm danh thuộc lớp do lecturer1 phụ trách; người gọi là lecturer2 (không phụ trá... |  |  |  | **O** |  |  |
|  |  | Buổi học (lessonId=91) đã gắn liên kết khóa ngoại từ bản ghi phiên điểm danh ClassSession. |  |  |  |  | **O** |  |
|  |  | Tài khoản ADMIN đã xác thực; Buổi 3 (20/09/2026) chưa diễn ra và chưa có phiên điểm danh. |  |  |  |  |  | **O** |
| | **Input: `targetLessonOrSession`** | `courseId=120 (deleteByCourseId)` | **O** |  |  |  |  |  |
| |  | `sessionId="17"` |  | **O** |  |  |  |  |
| |  | `sessionId="18"` |  |  | **O** |  |  |  |
| |  | `sessionId="19"` |  |  |  | **O** |  |  |
| |  | `lessonId=91 (deleteById + flush)` |  |  |  |  | **O** |  |
| |  | `DELETE /api/admin/courses/130/lessons/96` |  |  |  |  |  | **O** |
| | **Input: `sessionState`** | `Chưa tạo phiên điểm danh (NONE)` | **O** |  |  |  |  |  |
| |  | `"ACTIVE" (chưa từng gia hạn)` |  | **O** |  |  |  |  |
| |  | `"REOPENED"` |  |  | **O** |  |  |  |
| |  | `"ACTIVE"` |  |  |  | **O** |  |  |
| |  | `Đã gắn ClassSession trong bảng class_sessions` |  |  |  |  | **O** |  |
| |  | `UPCOMING (chưa có phiên QR)` |  |  |  |  |  | **O** |
| | **Input: `callerRole`** | `Direct Repository Call (ADMIN/System)` | **O** |  |  |  |  |  |
| |  | `"LECTURER" (giảng viên phụ trách lớp)` |  | **O** |  |  |  |  |
| |  | `"LECTURER" (giảng viên phụ trách)` |  |  | **O** |  |  |  |
| |  | `"LECTURER" (lecturer2 - không sở hữu lớp)` |  |  |  | **O** |  |  |
| |  | `Direct Repository Call` |  |  |  |  | **O** |  |
| |  | `"ADMIN"` |  |  |  |  |  | **O** |
| **Confirm** | **Return** | Success | **O** |  |  |  |  |  |
|  |  | Success (HTTP 200) |  | **O** | **O** |  |  |  |
|  |  | Fail (HTTP 403) |  |  |  | **O** |  |  |
|  |  | Fail |  |  |  |  | **O** |  |
|  |  | Fail (HTTP 500) |  |  |  |  |  | **O** |
| | **Exception** | `None` | **O** | **O** | **O** |  |  |  |
| |  | `AccessDeniedException` |  |  |  | **O** |  |  |
| |  | `DataIntegrityViolationException` |  |  |  |  | **O** |  |
| |  | `HttpRequestMethodNotSupportedException` |  |  |  |  |  | **O** |
| | **Log message** | Deleted all lessons for course, remaining=0 | **O** |  |  |  |  |  |
| |  | Tạo phiên QR thành công (status=EXPIRED) |  | **O** |  |  |  |  |
| |  | Tạo phiên QR thành công (status=CLOSED) |  |  | **O** |  |  |  |
| |  | Bạn không có quyền đóng phiên điểm danh của giảng viên khác! |  |  |  | **O** |  |  |
| |  | could not execute statement [Referential integrity constraint violation: "FKEV11DDN5D4P... |  |  |  |  | **O** |  |
| |  | Đã xảy ra lỗi hệ thống, vui lòng thử lại sau. [Log: Unhandled exception] |  |  |  |  |  | **O** |
| **Result** | **Type (N/A/B)** | Normal / Abnormal / Boundary | **N** | **N** | **B** | **A** | **A** | **N** |
| | **Passed/Failed** | P : Passed, F : Failed | **P** | **P** | **P** | **P** | **P** | **F** |
| | **Executed Date** | Ngày chạy kiểm thử tự động | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 |
| | **Defect ID** | Mã lỗi ghi nhận (nếu Failed) | - | - | - | - | - | `DEF-LESSON-01` |

#### 4) Chi tiết dữ liệu thực thi từng Test Case (Input / Return / Exception / Log)

| Test Case ID | Loại | Precondition | Input chi tiết | Return (Thực tế) | Exception (Thực tế) | Log Message (Thực tế) | Kết quả | Defect ID |
| :---: | :---: | :--- | :--- | :--- | :--- | :--- | :---: | :---: |
| `UTCID01` | **N** | Lớp học phần có 3 buổi học chưa gắn bất kỳ phiên điểm danh nào. | `targetLessonOrSession`=courseId=120 (deleteByCourseId); `sessionState`=Chưa tạo phiên điểm danh (NONE); `callerRole`=Direct Repository Call (ADMIN/System) | Success | `None` | Deleted all lessons for course, remaining=0 | PASS (`P`) | - |
| `UTCID02` | **N** | Phiên điểm danh của Buổi 1 đang ACTIVE trong khung giờ học; Giảng viên phụ trách (lecturer1) đăng nhập. | `targetLessonOrSession`=sessionId="17"; `sessionState`="ACTIVE" (chưa từng gia hạn); `callerRole`="LECTURER" (giảng viên phụ trách lớp) | Success (HTTP 200) | `None` | Tạo phiên QR thành công (status=EXPIRED) | PASS (`P`) | - |
| `UTCID03` | **B** | Phiên điểm danh gắn Buổi 1 đang ở trạng thái REOPENED (đã dùng lượt gia hạn); Giảng viên phụ trách đăng nhập. | `targetLessonOrSession`=sessionId="18"; `sessionState`="REOPENED"; `callerRole`="LECTURER" (giảng viên phụ trách) | Success (HTTP 200) | `None` | Tạo phiên QR thành công (status=CLOSED) | PASS (`P`) | - |
| `UTCID04` | **A** | Phiên điểm danh thuộc lớp do lecturer1 phụ trách; người gọi là lecturer2 (không phụ trách lớp). | `targetLessonOrSession`=sessionId="19"; `sessionState`="ACTIVE"; `callerRole`="LECTURER" (lecturer2 - không sở hữu lớp) | Fail (HTTP 403) | `AccessDeniedException` | Bạn không có quyền đóng phiên điểm danh của giảng viên khác! | PASS (`P`) | - |
| `UTCID05` | **A** | Buổi học (lessonId=91) đã gắn liên kết khóa ngoại từ bản ghi phiên điểm danh ClassSession. | `targetLessonOrSession`=lessonId=91 (deleteById + flush); `sessionState`=Đã gắn ClassSession trong bảng class_sessions; `callerRole`=Direct Repository Call | Fail | `DataIntegrityViolationException` | could not execute statement [Referential integrity constraint violation: "FKEV11DDN5D4PY7XIWLTCJFKBBB: PUBLIC.CLASS_SESSIONS FOREIGN KEY(LESSON_ID) REFERENCES PUBLIC.COURSE_LESSONS(ID) (CAST(91 AS BIGINT))"; SQL statement: delete from course_lessons where id=? [23503-224]] [delete from course_lessons where id=?]; SQL [delete from course_lessons where id=?]; constraint ["FKEV11DDN5D4PY7XIWLTCJFKBBB: PUBLIC.CLASS_SESSIONS FOREIGN KEY(LESSON_ID) REFERENCES PUBLIC.COURSE_LESSONS(ID) (CAST(91 AS BIGINT))"; SQL statement: delete from course_lessons where id=? [23503-224]] | PASS (`P`) | - |
| `UTCID06` | **N** | Tài khoản ADMIN đã xác thực; Buổi 3 (20/09/2026) chưa diễn ra và chưa có phiên điểm danh. | `targetLessonOrSession`=DELETE /api/admin/courses/130/lessons/96; `sessionState`=UPCOMING (chưa có phiên QR); `callerRole`="ADMIN" | Fail (HTTP 500) | `HttpRequestMethodNotSupportedException` | Đã xảy ra lỗi hệ thống, vui lòng thử lại sau. [Log: Unhandled exception] | **FAIL (`F`)** | `DEF-LESSON-01` |

---

## Chức năng 9. Chat giữa giảng viên và sinh viên

### 13. Hàm kiểm thử: `Chat - Khởi tạo / Mở cuộc hội thoại` (`MessageController.getOrCreateConversation / MessageService.getOrCreateConversation`)

#### 1) Thông tin chung & Thống kê Test Case

| Function Code | `MessageController.getOrCreateConversation / MessageService.getOrCreateConversation` | Function Name | Chat - Khởi tạo / Mở cuộc hội thoại |
| :--- | :--- | :--- | :--- |
| **Created By** | Đặng Gia Bảo (`baodang96`) | **Executed By** | Automated Test Runner (JUnit 5) |
| **Lines of code** | 86 | **Lack of test cases** | 0 |
| **Test requirement** | Kiểm tra khởi tạo hoặc lấy cuộc hội thoại giữa Sinh viên đã ghi danh và Giảng viên phụ trách lớp học phần còn hiệu lực học kỳ. | **Executed Date** | 2026-11-25 |

| Passed | Failed | Untested | N (Normal) | A (Abnormal) | B (Boundary) | Total Test Cases |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **7** | **0** | **0** | **2** | **5** | **0** | **7** |

#### 2) Precondition (Điều kiện tiên quyết & Ràng buộc dữ liệu)

| Field / Thành phần | Condition (Điều kiện hợp lệ & Tiền điều kiện) |
| :--- | :--- |
| **Phân quyền & Thành viên lớp** | Người gọi đã đăng nhập và chỉ hỗ trợ giữa STUDENT (đã ghi danh vào lớp) với LECTURER (phụ trách đúng lớp học phần đó); chặn vai trò ADMIN. |
| **courseId, targetUserId & Học kỳ** | Bắt buộc truyền đủ courseId và targetUserId hợp lệ; học kỳ của lớp học phần chưa kết thúc (today <= semester.endDate). |

#### 3) Bảng Ma trận Test Case (UTC Specification & Execution Matrix)

| Phân vùng | Hạng mục / Tham số | Giá trị / Điều kiện kiểm chứng | UTCID01 | UTCID02 | UTCID03 | UTCID04 | UTCID05 | UTCID06 | UTCID07 |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Condition** | **Precondition** | Sinh viên student1 đã ghi danh vào lớp activeCourse do giảng viên lecturer1 phụ trách; ... | **O** |  |  |  |  |  |  |
|  |  | Cuộc hội thoại giữa student1 và lecturer1 ở lớp activeCourse đã tồn tại (conversationId... |  | **O** |  |  |  |  |  |
|  |  | Sinh viên student1 đã xác thực JWT; payload không truyền targetUserId. |  |  | **O** |  |  |  |  |
|  |  | Tài khoản ADMIN đăng nhập và yêu cầu tạo hội thoại với lecturer1. |  |  |  | **O** |  |  |  |
|  |  | Sinh viên studentUnenrolled chưa đăng ký vào lớp học phần activeCourse. |  |  |  |  | **O** |  |  |
|  |  | Sinh viên student1 thuộc lớp activeCourse (do lecturer1 dạy), nhưng truyền targetUserId... |  |  |  |  |  | **O** |  |
|  |  | Lớp endedCourse thuộc học kỳ HK2-2023-2024 (endDate=2024-06-30 đã kết thúc); student1 đ... |  |  |  |  |  |  | **O** |
| | **Input: `courseId`** | `132` | **O** |  |  |  |  |  |  |
| |  | `134` |  | **O** |  |  |  |  |  |
| |  | `136` |  |  | **O** |  |  |  |  |
| |  | `138` |  |  |  | **O** |  |  |  |
| |  | `140` |  |  |  |  | **O** |  |  |
| |  | `142` |  |  |  |  |  | **O** |  |
| |  | `145` |  |  |  |  |  |  | **O** |
| | **Input: `currentUser`** | `student1 (role=STUDENT, đã ghi danh)` | **O** |  |  |  |  | **O** |  |
| |  | `lecturer1 (role=LECTURER, phụ trách lớp)` |  | **O** |  |  |  |  |  |
| |  | `student1 (role=STUDENT)` |  |  | **O** |  |  |  | **O** |
| |  | `adminUser (role=ADMIN)` |  |  |  | **O** |  |  |  |
| |  | `studentUnenrolled (role=STUDENT, chưa ghi danh)` |  |  |  |  | **O** |  |  |
| | **Input: `targetUser`** | `lecturer1 (role=LECTURER, phụ trách lớp)` | **O** |  |  |  | **O** |  |  |
| |  | `student1 (role=STUDENT, trong lớp)` |  | **O** |  |  |  |  |  |
| |  | `null (thiếu targetUserId)` |  |  | **O** |  |  |  |  |
| |  | `lecturer1 (role=LECTURER)` |  |  |  | **O** |  |  | **O** |
| |  | `lecturer2 (role=LECTURER, không phụ trách lớp)` |  |  |  |  |  | **O** |  |
| | **Input: `semesterState`** | `Đang hoạt động (chưa kết thúc)` | **O** |  |  |  |  |  |  |
| |  | `Đang hoạt động` |  | **O** | **O** | **O** | **O** | **O** |  |
| |  | `Đã kết thúc (endDate < hôm nay)` |  |  |  |  |  |  | **O** |
| **Confirm** | **Return** | Success (HTTP 200) | **O** | **O** |  |  |  |  |  |
|  |  | Fail (HTTP 400) |  |  | **O** | **O** | **O** | **O** | **O** |
| | **Exception** | `None` | **O** | **O** |  |  |  |  |  |
| |  | `HttpStatus400` |  |  | **O** |  |  |  |  |
| |  | `IllegalArgumentException` |  |  |  | **O** | **O** | **O** | **O** |
| | **Log message** | Mở/tạo hội thoại thành công (conversationId=1) | **O** |  |  |  |  |  |  |
| |  | Mở/tạo hội thoại thành công (conversationId=2) |  | **O** |  |  |  |  |  |
| |  | Thiếu thông tin lớp học phần hoặc người nhận |  |  | **O** |  |  |  |  |
| |  | Hệ thống chỉ hỗ trợ nhắn tin giữa Sinh viên và Giảng viên trong lớp học phần |  |  |  | **O** |  |  |  |
| |  | Bạn chỉ có thể nhắn tin cho Giảng viên nếu bạn có trong danh sách lớp học phần này |  |  |  |  | **O** |  |  |
| |  | Người nhận không phải là Giảng viên phụ trách lớp học phần này |  |  |  |  |  | **O** |  |
| |  | Học kỳ của lớp học phần này đã kết thúc. Không thể tạo cuộc trò chuyện mới |  |  |  |  |  |  | **O** |
| **Result** | **Type (N/A/B)** | Normal / Abnormal / Boundary | **N** | **N** | **A** | **A** | **A** | **A** | **A** |
| | **Passed/Failed** | P : Passed, F : Failed | **P** | **P** | **P** | **P** | **P** | **P** | **P** |
| | **Executed Date** | Ngày chạy kiểm thử tự động | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 |
| | **Defect ID** | Mã lỗi ghi nhận (nếu Failed) | - | - | - | - | - | - | - |

#### 4) Chi tiết dữ liệu thực thi từng Test Case (Input / Return / Exception / Log)

| Test Case ID | Loại | Precondition | Input chi tiết | Return (Thực tế) | Exception (Thực tế) | Log Message (Thực tế) | Kết quả | Defect ID |
| :---: | :---: | :--- | :--- | :--- | :--- | :--- | :---: | :---: |
| `UTCID01` | **N** | Sinh viên student1 đã ghi danh vào lớp activeCourse do giảng viên lecturer1 phụ trách; học kỳ đang còn hiệu lực. | `courseId`=132; `currentUser`=student1 (role=STUDENT, đã ghi danh); `targetUser`=lecturer1 (role=LECTURER, phụ trách lớp); `semesterState`=Đang hoạt động (chưa kết thúc) | Success (HTTP 200) | `None` | Mở/tạo hội thoại thành công (conversationId=1) | PASS (`P`) | - |
| `UTCID02` | **N** | Cuộc hội thoại giữa student1 và lecturer1 ở lớp activeCourse đã tồn tại (conversationId=2). | `courseId`=134; `currentUser`=lecturer1 (role=LECTURER, phụ trách lớp); `targetUser`=student1 (role=STUDENT, trong lớp); `semesterState`=Đang hoạt động | Success (HTTP 200) | `None` | Mở/tạo hội thoại thành công (conversationId=2) | PASS (`P`) | - |
| `UTCID03` | **A** | Sinh viên student1 đã xác thực JWT; payload không truyền targetUserId. | `courseId`=136; `currentUser`=student1 (role=STUDENT); `targetUser`=null (thiếu targetUserId); `semesterState`=Đang hoạt động | Fail (HTTP 400) | `HttpStatus400` | Thiếu thông tin lớp học phần hoặc người nhận | PASS (`P`) | - |
| `UTCID04` | **A** | Tài khoản ADMIN đăng nhập và yêu cầu tạo hội thoại với lecturer1. | `courseId`=138; `currentUser`=adminUser (role=ADMIN); `targetUser`=lecturer1 (role=LECTURER); `semesterState`=Đang hoạt động | Fail (HTTP 400) | `IllegalArgumentException` | Hệ thống chỉ hỗ trợ nhắn tin giữa Sinh viên và Giảng viên trong lớp học phần | PASS (`P`) | - |
| `UTCID05` | **A** | Sinh viên studentUnenrolled chưa đăng ký vào lớp học phần activeCourse. | `courseId`=140; `currentUser`=studentUnenrolled (role=STUDENT, chưa ghi danh); `targetUser`=lecturer1 (role=LECTURER, phụ trách lớp); `semesterState`=Đang hoạt động | Fail (HTTP 400) | `IllegalArgumentException` | Bạn chỉ có thể nhắn tin cho Giảng viên nếu bạn có trong danh sách lớp học phần này | PASS (`P`) | - |
| `UTCID06` | **A** | Sinh viên student1 thuộc lớp activeCourse (do lecturer1 dạy), nhưng truyền targetUserId là lecturer2. | `courseId`=142; `currentUser`=student1 (role=STUDENT, đã ghi danh); `targetUser`=lecturer2 (role=LECTURER, không phụ trách lớp); `semesterState`=Đang hoạt động | Fail (HTTP 400) | `IllegalArgumentException` | Người nhận không phải là Giảng viên phụ trách lớp học phần này | PASS (`P`) | - |
| `UTCID07` | **A** | Lớp endedCourse thuộc học kỳ HK2-2023-2024 (endDate=2024-06-30 đã kết thúc); student1 đã ghi danh. | `courseId`=145; `currentUser`=student1 (role=STUDENT); `targetUser`=lecturer1 (role=LECTURER); `semesterState`=Đã kết thúc (endDate < hôm nay) | Fail (HTTP 400) | `IllegalArgumentException` | Học kỳ của lớp học phần này đã kết thúc. Không thể tạo cuộc trò chuyện mới | PASS (`P`) | - |

---

### 14. Hàm kiểm thử: `Chat - Gửi, nhận và đánh dấu đã đọc tin nhắn` (`MessageController.sendMessage / MessageService.sendMessage & ChatWebSocketController`)

#### 1) Thông tin chung & Thống kê Test Case

| Function Code | `MessageController.sendMessage / MessageService.sendMessage & ChatWebSocketController` | Function Name | Chat - Gửi, nhận và đánh dấu đã đọc tin nhắn |
| :--- | :--- | :--- | :--- |
| **Created By** | Đặng Gia Bảo (`baodang96`) | **Executed By** | Automated Test Runner (JUnit 5) |
| **Lines of code** | 102 | **Lack of test cases** | 0 |
| **Test requirement** | Kiểm tra gửi tin nhắn qua REST và WebSocket STOMP, tự động cắt khoảng trắng, phát tán thời gian thực, kiểm tra tư cách thành viên và khóa gửi khi hết học kỳ. | **Executed Date** | 2026-11-25 |

| Passed | Failed | Untested | N (Normal) | A (Abnormal) | B (Boundary) | Total Test Cases |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **9** | **0** | **0** | **2** | **5** | **2** | **9** |

#### 2) Precondition (Điều kiện tiên quyết & Ràng buộc dữ liệu)

| Field / Thành phần | Condition (Điều kiện hợp lệ & Tiền điều kiện) |
| :--- | :--- |
| **Xác thực & Tư cách hội thoại** | Người gửi đã xác thực (HTTP JWT hoặc WebSocket Principal) và là thành viên hợp lệ (Sinh viên hoặc Giảng viên) của cuộc hội thoại. |
| **content (Nội dung tin nhắn)** | Bắt buộc nhập (@NotBlank, không được rỗng hoặc chỉ chứa khoảng trắng); tự động cắt khoảng trắng thừa hai đầu trước khi lưu. |
| **Trạng thái học kỳ** | Học kỳ của lớp học phần đang diễn ra; nếu đã kết thúc thì cuộc trò chuyện chuyển sang chế độ chỉ xem (chặn gửi tin nhắn mới). |

#### 3) Bảng Ma trận Test Case (UTC Specification & Execution Matrix)

| Phân vùng | Hạng mục / Tham số | Giá trị / Điều kiện kiểm chứng | UTCID01 | UTCID02 | UTCID03 | UTCID04 | UTCID05 | UTCID06 | UTCID07 | UTCID08 | UTCID09 |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Condition** | **Precondition** | Cuộc hội thoại (id=3) giữa student1 và lecturer1 đang hoạt động. | **O** |  |  |  |  |  |  |  |  |
|  |  | Lớp activeCourse đang hoạt động; lecturer1 phụ trách lớp và student1 đã ghi danh (chưa ... |  | **O** |  |  |  |  |  |  |  |
|  |  | Cuộc hội thoại (id=5) đang hoạt động. |  |  | **O** |  |  |  |  |  |  |
|  |  | Cuộc hội thoại (id=6) đang hoạt động; cột content kiểu TEXT. |  |  |  | **O** |  |  |  |  |  |
|  |  | Cuộc hội thoại (id=7) đang hoạt động. |  |  |  |  | **O** |  |  |  |  |
|  |  | Sinh viên student1 đã xác thực JWT; request chỉ có content, thiếu đích nhận. |  |  |  |  |  | **O** |  |  |  |
|  |  | Cuộc hội thoại (id=8) thuộc về cặp (student1, lecturer1); người gửi là student2. |  |  |  |  |  |  | **O** |  |  |
|  |  | Cuộc hội thoại (id=9) thuộc lớp endedCourse có học kỳ đã kết thúc (endDate=2024-06-30). |  |  |  |  |  |  |  | **O** |  |
|  |  | Kết nối WebSocket gửi gói tin tới /app/chat.send nhưng Principal xác thực là null. |  |  |  |  |  |  |  |  | **O** |
| | **Input: `conversationOrCourseTarget`** | `conversationId=3` | **O** |  |  |  |  |  |  |  |  |
| |  | `courseId=148, recipientId=445` |  | **O** |  |  |  |  |  |  |  |
| |  | `conversationId=5` |  |  | **O** |  |  |  |  |  |  |
| |  | `conversationId=6` |  |  |  | **O** |  |  |  |  |  |
| |  | `conversationId=7` |  |  |  |  | **O** |  |  |  |  |
| |  | `conversationId=null, courseId=null, recipientId=null` |  |  |  |  |  | **O** |  |  |  |
| |  | `conversationId=8 (của student1)` |  |  |  |  |  |  | **O** |  |  |
| |  | `conversationId=9 (học kỳ đã kết thúc)` |  |  |  |  |  |  |  | **O** |  |
| |  | `conversationId=10` |  |  |  |  |  |  |  |  | **O** |
| | **Input: `sender`** | `student1 (role=STUDENT)` | **O** |  | **O** | **O** | **O** | **O** |  | **O** |  |
| |  | `lecturer1 gửi tin -> student1 đánh dấu đã đọc` |  | **O** |  |  |  |  |  |  |  |
| |  | `student2 (không tham gia hội thoại này)` |  |  |  |  |  |  | **O** |  |  |
| |  | `principal=null (chưa xác thực)` |  |  |  |  |  |  |  |  | **O** |
| | **Input: `content`** | `"Em chào thầy, em xin hỏi bài tập nhóm ạ!"` | **O** |  |  |  |  |  |  |  |  |
| |  | `"Thầy gửi tài liệu ôn tập chương 3 nhé."` |  | **O** |  |  |  |  |  |  |  |
| |  | `"  A  " (1 ký tự kèm khoảng trắng hai đầu)` |  |  | **O** |  |  |  |  |  |  |
| |  | `Chuỗi 2000 ký tự 'N'` |  |  |  | **O** |  |  |  |  |  |
| |  | `"   " (chỉ chứa khoảng trắng)` |  |  |  |  | **O** |  |  |  |  |
| |  | `"Tin nhắn không có người nhận"` |  |  |  |  |  | **O** |  |  |  |
| |  | `" Gửi ké vào hội thoại người khác "` |  |  |  |  |  |  | **O** |  |  |
| |  | `"Thầy ơi em xin phúc khảo điểm chuyên cần"` |  |  |  |  |  |  |  | **O** |  |
| |  | `"Tin nhắn giả mạo qua WebSocket"` |  |  |  |  |  |  |  |  | **O** |
| | **Input: `channel`** | `HTTP POST /api/messages/send` | **O** |  | **O** | **O** | **O** | **O** | **O** | **O** |  |
| |  | `POST /api/messages/send & PUT /api/messages/conversations/{id}/read` |  | **O** |  |  |  |  |  |  |  |
| |  | `WebSocket STOMP ChatWebSocketController.handleChatMessage` |  |  |  |  |  |  |  |  | **O** |
| **Confirm** | **Return** | Success (HTTP 200) | **O** | **O** | **O** | **O** |  |  |  |  |  |
|  |  | Fail (HTTP 400) |  |  |  |  | **O** | **O** | **O** | **O** |  |
|  |  | Success |  |  |  |  |  |  |  |  | **O** |
| | **Exception** | `None` | **O** | **O** | **O** | **O** |  |  |  |  | **O** |
| |  | `MethodArgumentNotValidException` |  |  |  |  | **O** |  |  |  |  |
| |  | `IllegalArgumentException` |  |  |  |  |  | **O** | **O** | **O** |  |
| | **Log message** | Gửi tin nhắn thành công: "Em chào thầy, em xin hỏi bài tập nhóm ạ!" [Log: Broadcasted m... | **O** |  |  |  |  |  |  |  |  |
| |  | Gửi tin nhắn thành công: "Thầy gửi tài liệu ôn tập chương 3 nhé." [Log: Broadcasted mes... |  | **O** |  |  |  |  |  |  |  |
| |  | Gửi tin nhắn thành công: "A" [Log: Broadcasted message 3 via WebSocket to recipient 449... |  |  | **O** |  |  |  |  |  |  |
| |  | Gửi tin nhắn thành công: "NNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNN... |  |  |  | **O** |  |  |  |  |  |
| |  | Validation failed (content: Nội dung tin nhắn không được để trống) |  |  |  |  | **O** |  |  |  |  |
| |  | Cần cung cấp conversationId hoặc courseId và recipientId |  |  |  |  |  | **O** |  |  |  |
| |  | Bạn không tham gia cuộc hội thoại này |  |  |  |  |  |  | **O** |  |  |
| |  | Học kỳ của lớp học phần này đã kết thúc. Cuộc trò chuyện đang ở chế độ chỉ xem, không t... |  |  |  |  |  |  |  | **O** |  |
| |  | Ignored unauthorized WebSocket message [Log: Unauthorized WebSocket message attempt] |  |  |  |  |  |  |  |  | **O** |
| **Result** | **Type (N/A/B)** | Normal / Abnormal / Boundary | **N** | **N** | **B** | **B** | **A** | **A** | **A** | **A** | **A** |
| | **Passed/Failed** | P : Passed, F : Failed | **P** | **P** | **P** | **P** | **P** | **P** | **P** | **P** | **P** |
| | **Executed Date** | Ngày chạy kiểm thử tự động | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 | 2026-11-25 |
| | **Defect ID** | Mã lỗi ghi nhận (nếu Failed) | - | - | - | - | - | - | - | - | - |

#### 4) Chi tiết dữ liệu thực thi từng Test Case (Input / Return / Exception / Log)

| Test Case ID | Loại | Precondition | Input chi tiết | Return (Thực tế) | Exception (Thực tế) | Log Message (Thực tế) | Kết quả | Defect ID |
| :---: | :---: | :--- | :--- | :--- | :--- | :--- | :---: | :---: |
| `UTCID01` | **N** | Cuộc hội thoại (id=3) giữa student1 và lecturer1 đang hoạt động. | `conversationOrCourseTarget`=conversationId=3; `sender`=student1 (role=STUDENT); `content`="Em chào thầy, em xin hỏi bài tập nhóm ạ!"; `channel`=HTTP POST /api/messages/send | Success (HTTP 200) | `None` | Gửi tin nhắn thành công: "Em chào thầy, em xin hỏi bài tập nhóm ạ!" [Log: Broadcasted message 1 via WebSocket to recipient 437 and sender 439] | PASS (`P`) | - |
| `UTCID02` | **N** | Lớp activeCourse đang hoạt động; lecturer1 phụ trách lớp và student1 đã ghi danh (chưa có hội thoại trước đó). | `conversationOrCourseTarget`=courseId=148, recipientId=445; `sender`=lecturer1 gửi tin -> student1 đánh dấu đã đọc; `content`="Thầy gửi tài liệu ôn tập chương 3 nhé."; `channel`=POST /api/messages/send & PUT /api/messages/conversations/{id}/read | Success (HTTP 200) | `None` | Gửi tin nhắn thành công: "Thầy gửi tài liệu ôn tập chương 3 nhé." [Log: Broadcasted message 2 via WebSocket to recipient 445 and sender 443] \| MarkRead: Đã đánh dấu đã đọc (unread=0) | PASS (`P`) | - |
| `UTCID03` | **B** | Cuộc hội thoại (id=5) đang hoạt động. | `conversationOrCourseTarget`=conversationId=5; `sender`=student1 (role=STUDENT); `content`="  A  " (1 ký tự kèm khoảng trắng hai đầu); `channel`=HTTP POST /api/messages/send | Success (HTTP 200) | `None` | Gửi tin nhắn thành công: "A" [Log: Broadcasted message 3 via WebSocket to recipient 449 and sender 451] | PASS (`P`) | - |
| `UTCID04` | **B** | Cuộc hội thoại (id=6) đang hoạt động; cột content kiểu TEXT. | `conversationOrCourseTarget`=conversationId=6; `sender`=student1 (role=STUDENT); `content`=Chuỗi 2000 ký tự 'N'; `channel`=HTTP POST /api/messages/send | Success (HTTP 200) | `None` | Gửi tin nhắn thành công: "NNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNN" [Log: Broadcasted message 4 via WebSocket to recipient 455 and sender 457] | PASS (`P`) | - |
| `UTCID05` | **A** | Cuộc hội thoại (id=7) đang hoạt động. | `conversationOrCourseTarget`=conversationId=7; `sender`=student1 (role=STUDENT); `content`="   " (chỉ chứa khoảng trắng); `channel`=HTTP POST /api/messages/send | Fail (HTTP 400) | `MethodArgumentNotValidException` | Validation failed (content: Nội dung tin nhắn không được để trống) | PASS (`P`) | - |
| `UTCID06` | **A** | Sinh viên student1 đã xác thực JWT; request chỉ có content, thiếu đích nhận. | `conversationOrCourseTarget`=conversationId=null, courseId=null, recipientId=null; `sender`=student1 (role=STUDENT); `content`="Tin nhắn không có người nhận"; `channel`=HTTP POST /api/messages/send | Fail (HTTP 400) | `IllegalArgumentException` | Cần cung cấp conversationId hoặc courseId và recipientId | PASS (`P`) | - |
| `UTCID07` | **A** | Cuộc hội thoại (id=8) thuộc về cặp (student1, lecturer1); người gửi là student2. | `conversationOrCourseTarget`=conversationId=8 (của student1); `sender`=student2 (không tham gia hội thoại này); `content`=" Gửi ké vào hội thoại người khác "; `channel`=HTTP POST /api/messages/send | Fail (HTTP 400) | `IllegalArgumentException` | Bạn không tham gia cuộc hội thoại này | PASS (`P`) | - |
| `UTCID08` | **A** | Cuộc hội thoại (id=9) thuộc lớp endedCourse có học kỳ đã kết thúc (endDate=2024-06-30). | `conversationOrCourseTarget`=conversationId=9 (học kỳ đã kết thúc); `sender`=student1 (role=STUDENT); `content`="Thầy ơi em xin phúc khảo điểm chuyên cần"; `channel`=HTTP POST /api/messages/send | Fail (HTTP 400) | `IllegalArgumentException` | Học kỳ của lớp học phần này đã kết thúc. Cuộc trò chuyện đang ở chế độ chỉ xem, không thể gửi tin nhắn mới | PASS (`P`) | - |
| `UTCID09` | **A** | Kết nối WebSocket gửi gói tin tới /app/chat.send nhưng Principal xác thực là null. | `conversationOrCourseTarget`=conversationId=10; `sender`=principal=null (chưa xác thực); `content`="Tin nhắn giả mạo qua WebSocket"; `channel`=WebSocket STOMP ChatWebSocketController.handleChatMessage | Success | `None` | Ignored unauthorized WebSocket message [Log: Unauthorized WebSocket message attempt] | PASS (`P`) | - |

---
