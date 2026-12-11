package com.example.attendance.repository;

import com.example.attendance.entity.User;
import com.example.attendance.entity.Role;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

/**
 * Repository quản lý truy vấn dữ liệu cho thực thể User (tài khoản người dùng gồm quản trị viên, giảng viên và sinh viên).
 * Hỗ trợ xác thực đăng nhập qua email, tra cứu mã số sinh viên, lọc người dùng theo vai trò và theo lớp sinh hoạt.
 * Tác giả: baodang96
 * @author baodang96
 */
@Repository
public interface UserRepository extends JpaRepository<User, Long> {

    /**
     * Tìm kiếm tài khoản người dùng dựa trên địa chỉ email đăng nhập.
     * Nhận vào chuỗi địa chỉ email (email), truy vấn bảng users theo cột email duy nhất
     * và trả về Optional chứa đối tượng User phục vụ đăng nhập hoặc xác thực JWT.
     * Tác giả: baodang96
     * @param email Địa chỉ email của người dùng cần tìm
     * @return Đối tượng Optional chứa thông tin người dùng tương ứng hoặc rỗng
     * @author baodang96
     */
    Optional<User> findByEmail(String email);

    /**
     * Kiểm tra xem một địa chỉ email đã được đăng ký cho tài khoản nào trong hệ thống hay chưa.
     * Nhận vào chuỗi email (email), kiểm tra sự tồn tại bản ghi khớp cột email trong CSDL
     * và trả về true nếu email đã tồn tại, ngược lại trả về false.
     * Tác giả: baodang96
     * @param email Địa chỉ email cần kiểm tra trùng lặp
     * @return Giá trị boolean xác nhận email đã được sử dụng hay chưa
     * @author baodang96
     */
    boolean existsByEmail(String email);

    /**
     * Tìm kiếm tài khoản sinh viên dựa trên mã số sinh viên (studentCode).
     * Nhận vào chuỗi mã sinh viên (studentCode), truy vấn CSDL theo cột student_code
     * và trả về Optional chứa đối tượng User nếu tìm thấy sinh viên tương ứng.
     * Tác giả: baodang96
     * @param studentCode Mã số sinh viên cần tra cứu
     * @return Đối tượng Optional chứa tài khoản sinh viên khớp mã số hoặc rỗng
     * @author baodang96
     */
    Optional<User> findByStudentCode(String studentCode);

    /**
     * Kiểm tra xem mã số sinh viên đã tồn tại trong CSDL hay chưa (dùng khi thêm mới hoặc import danh sách sinh viên).
     * Nhận vào chuỗi mã sinh viên (studentCode), thực hiện kiểm tra tồn tại trên cột student_code
     * và trả về true nếu mã số đã được gán cho người dùng khác, ngược lại false.
     * Tác giả: baodang96
     * @param studentCode Mã số sinh viên cần kiểm tra trùng lặp
     * @return Giá trị boolean cho biết mã số sinh viên đã tồn tại hay chưa
     * @author baodang96
     */
    boolean existsByStudentCode(String studentCode);

    /**
     * Truy vấn danh sách tất cả người dùng mang một vai trò phân quyền cụ thể (ADMIN, LECTURER hoặc STUDENT).
     * Nhận vào giá trị enum vai trò (role), lọc bảng users theo cột role
     * và trả về danh sách các đối tượng User thuộc vai trò đó.
     * Tác giả: baodang96
     * @param role Vai trò người dùng cần lọc (kiểu Role)
     * @return Danh sách người dùng có vai trò tương ứng
     * @author baodang96
     */
    List<User> findByRole(Role role);

    /**
     * Truy vấn danh sách tất cả sinh viên thuộc biên chế của một lớp sinh hoạt (ClassGroup) cụ thể.
     * Nhận vào mã lớp sinh hoạt (classGroupId), lọc dữ liệu trong bảng users theo trường classGroup.id
     * và trả về danh sách các đối tượng User thuộc lớp danh nghĩa đó.
     * Tác giả: baodang96
     * @param classGroupId Mã định danh của lớp sinh hoạt / lớp danh nghĩa
     * @return Danh sách người dùng (sinh viên) trực thuộc lớp sinh hoạt chỉ định
     * @author baodang96
     */
    List<User> findByClassGroupId(Long classGroupId);

    Optional<User> findByEmailIgnoreCase(String email);

    @Query("SELECT u FROM User u WHERE LOWER(u.email) IN :emails")
    List<User> findByLowerEmailIn(@Param("emails") Collection<String> emails);

    List<User> findByStudentCodeIn(Collection<String> studentCodes);
}
