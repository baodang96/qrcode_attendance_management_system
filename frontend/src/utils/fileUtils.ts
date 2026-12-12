/**
 * Bộ tiện ích xử lý tệp CSV/Excel phục vụ tải tệp mẫu danh sách sinh viên, phân tích dữ liệu sinh viên nhập vào,
 * xuất báo cáo thống kê chuyên cần, xuất kết quả điểm danh theo phiên và sinh dữ liệu sinh viên giả lập.
 * Tác giả: baodang96
 */
import * as XLSX from 'xlsx';

export const MAX_STUDENT_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

// Cấu trúc dữ liệu một sinh viên sau khi được bóc tách từ tệp CSV/Excel nhập danh sách
export interface ParsedStudent {
  // Mã số sinh viên định danh duy nhất
  studentId: string;
  // Họ và tên đầy đủ của sinh viên
  name: string;
  // Địa chỉ email sinh viên dùng để đăng nhập và nhận thông báo
  email: string;
  // Giới tính của sinh viên ('Nam' hoặc 'Nữ')
  gender?: string;
  // Số điện thoại liên hệ của sinh viên
  phone?: string;
  // Ngày tháng năm sinh định dạng YYYY-MM-DD
  dob?: string;
  // Tên lớp danh nghĩa (ví dụ: DHKTPM17A)
  classGroupName: string;
}

// Danh sách hằng số gồm 45 sinh viên mẫu chuẩn hóa thuộc 4 lớp DHKTPM17A–D dùng để tạo file CSV mẫu tải về
export const SAMPLE_45_STUDENTS: ParsedStudent[] = [
  { studentId: 'SV2025001', name: 'Nguyễn Văn An', email: 'an.nguyen2025@student.iuh.edu.vn', gender: 'Nam', phone: '0903123001', dob: '2004-01-15', classGroupName: 'DHKTPM17A' },
  { studentId: 'SV2025002', name: 'Trần Thị Bình', email: 'binh.tran2025@student.iuh.edu.vn', gender: 'Nữ', phone: '0903123002', dob: '2004-02-20', classGroupName: 'DHKTPM17A' },
  { studentId: 'SV2025003', name: 'Lê Hoàng Cường', email: 'cuong.le2025@student.iuh.edu.vn', gender: 'Nam', phone: '0903123003', dob: '2004-03-12', classGroupName: 'DHKTPM17A' },
  { studentId: 'SV2025004', name: 'Phạm Minh Đức', email: 'duc.pham2025@student.iuh.edu.vn', gender: 'Nam', phone: '0903123004', dob: '2004-04-05', classGroupName: 'DHKTPM17A' },
  { studentId: 'SV2025005', name: 'Vũ Thanh Em', email: 'em.vu2025@student.iuh.edu.vn', gender: 'Nữ', phone: '0903123005', dob: '2004-05-18', classGroupName: 'DHKTPM17A' },
  { studentId: 'SV2025006', name: 'Đỗ Gia Phúc', email: 'phuc.do2025@student.iuh.edu.vn', gender: 'Nam', phone: '0903123006', dob: '2004-06-22', classGroupName: 'DHKTPM17A' },
  { studentId: 'SV2025007', name: 'Hoàng Hương Giang', email: 'giang.hoang2025@student.iuh.edu.vn', gender: 'Nữ', phone: '0903123007', dob: '2004-07-09', classGroupName: 'DHKTPM17A' },
  { studentId: 'SV2025008', name: 'Bùi Quốc Hùng', email: 'hung.bui2025@student.iuh.edu.vn', gender: 'Nam', phone: '0903123008', dob: '2004-08-14', classGroupName: 'DHKTPM17A' },
  { studentId: 'SV2025009', name: 'Đặng Hải Yến', email: 'yen.dang2025@student.iuh.edu.vn', gender: 'Nữ', phone: '0903123009', dob: '2004-09-25', classGroupName: 'DHKTPM17A' },
  { studentId: 'SV2025010', name: 'Hồ Đăng Khoa', email: 'khoa.ho2025@student.iuh.edu.vn', gender: 'Nam', phone: '0903123010', dob: '2004-10-30', classGroupName: 'DHKTPM17A' },
  { studentId: 'SV2025011', name: 'Ngô Tùng Lâm', email: 'lam.ngo2025@student.iuh.edu.vn', gender: 'Nam', phone: '0903123011', dob: '2004-11-11', classGroupName: 'DHKTPM17A' },
  { studentId: 'SV2025012', name: 'Dương Phương Nam', email: 'nam.duong2025@student.iuh.edu.vn', gender: 'Nam', phone: '0903123012', dob: '2004-12-04', classGroupName: 'DHKTPM17A' },
  { studentId: 'SV2025013', name: 'Lý Kim Oanh', email: 'oanh.ly2025@student.iuh.edu.vn', gender: 'Nữ', phone: '0903123013', dob: '2004-01-28', classGroupName: 'DHKTPM17B' },
  { studentId: 'SV2025014', name: 'Võ Thanh Phong', email: 'phong.vo2025@student.iuh.edu.vn', gender: 'Nam', phone: '0903123014', dob: '2004-02-17', classGroupName: 'DHKTPM17B' },
  { studentId: 'SV2025015', name: 'Mai Minh Quân', email: 'quan.mai2025@student.iuh.edu.vn', gender: 'Nam', phone: '0903123015', dob: '2004-03-29', classGroupName: 'DHKTPM17B' },
  { studentId: 'SV2025016', name: 'Đinh Thái Sơn', email: 'son.dinh2025@student.iuh.edu.vn', gender: 'Nam', phone: '0903123016', dob: '2004-04-16', classGroupName: 'DHKTPM17B' },
  { studentId: 'SV2025017', name: 'Trịnh Cẩm Tú', email: 'tu.trinh2025@student.iuh.edu.vn', gender: 'Nữ', phone: '0903123017', dob: '2004-05-21', classGroupName: 'DHKTPM17B' },
  { studentId: 'SV2025018', name: 'Lâm Phương Uyên', email: 'uyen.lam2025@student.iuh.edu.vn', gender: 'Nữ', phone: '0903123018', dob: '2004-06-08', classGroupName: 'DHKTPM17B' },
  { studentId: 'SV2025019', name: 'Phan Quang Vinh', email: 'vinh.phan2025@student.iuh.edu.vn', gender: 'Nam', phone: '0903123019', dob: '2004-07-19', classGroupName: 'DHKTPM17B' },
  { studentId: 'SV2025020', name: 'Đoàn Thanh Xuân', email: 'xuan.doan2025@student.iuh.edu.vn', gender: 'Nữ', phone: '0903123020', dob: '2004-08-23', classGroupName: 'DHKTPM17B' },
  { studentId: 'SV2025021', name: 'Châu Gia Bảo', email: 'bao.chau2025@student.iuh.edu.vn', gender: 'Nam', phone: '0903123021', dob: '2004-09-02', classGroupName: 'DHKTPM17B' },
  { studentId: 'SV2025022', name: 'Lương Diệu Châu', email: 'chau.luong2025@student.iuh.edu.vn', gender: 'Nữ', phone: '0903123022', dob: '2004-10-15', classGroupName: 'DHKTPM17B' },
  { studentId: 'SV2025023', name: 'Hà Tiến Đạt', email: 'dat.ha2025@student.iuh.edu.vn', gender: 'Nam', phone: '0903123023', dob: '2004-11-20', classGroupName: 'DHKTPM17B' },
  { studentId: 'SV2025024', name: 'Tạ Mỹ Duyên', email: 'duyen.ta2025@student.iuh.edu.vn', gender: 'Nữ', phone: '0903123024', dob: '2004-12-14', classGroupName: 'DHKTPM17B' },
  { studentId: 'SV2025025', name: 'Cao Trọng Hiếu', email: 'hieu.cao2025@student.iuh.edu.vn', gender: 'Nam', phone: '0903123025', dob: '2004-01-08', classGroupName: 'DHKTPM17C' },
  { studentId: 'SV2025026', name: 'Trương Thu Hà', email: 'ha.truong2025@student.iuh.edu.vn', gender: 'Nữ', phone: '0903123026', dob: '2004-02-24', classGroupName: 'DHKTPM17C' },
  { studentId: 'SV2025027', name: 'Quách Tuấn Kiệt', email: 'kiet.quach2025@student.iuh.edu.vn', gender: 'Nam', phone: '0903123027', dob: '2004-03-31', classGroupName: 'DHKTPM17C' },
  { studentId: 'SV2025028', name: 'Thái Trúc Linh', email: 'linh.thai2025@student.iuh.edu.vn', gender: 'Nữ', phone: '0903123028', dob: '2004-04-11', classGroupName: 'DHKTPM17C' },
  { studentId: 'SV2025029', name: 'Nghiêm Đức Long', email: 'long.nghiem2025@student.iuh.edu.vn', gender: 'Nam', phone: '0903123029', dob: '2004-05-06', classGroupName: 'DHKTPM17C' },
  { studentId: 'SV2025030', name: 'Liêu Tuyết Mai', email: 'mai.lieu2025@student.iuh.edu.vn', gender: 'Nữ', phone: '0903123030', dob: '2004-06-17', classGroupName: 'DHKTPM17C' },
  { studentId: 'SV2025031', name: 'Hứa Đại Nghĩa', email: 'nghia.hua2025@student.iuh.edu.vn', gender: 'Nam', phone: '0903123031', dob: '2004-07-28', classGroupName: 'DHKTPM17C' },
  { studentId: 'SV2025032', name: 'Tôn Thảo Nguyên', email: 'nguyen.ton2025@student.iuh.edu.vn', gender: 'Nữ', phone: '0903123032', dob: '2004-08-09', classGroupName: 'DHKTPM17C' },
  { studentId: 'SV2025033', name: 'Diệp Vĩnh Phát', email: 'phat.diep2025@student.iuh.edu.vn', gender: 'Nam', phone: '0903123033', dob: '2004-09-18', classGroupName: 'DHKTPM17C' },
  { studentId: 'SV2025034', name: 'Ôn Như Quỳnh', email: 'quynh.on2025@student.iuh.edu.vn', gender: 'Nữ', phone: '0903123034', dob: '2004-10-27', classGroupName: 'DHKTPM17C' },
  { studentId: 'SV2025035', name: 'Triệu Hữu Tài', email: 'tai.trieu2025@student.iuh.edu.vn', gender: 'Nam', phone: '0903123035', dob: '2004-11-03', classGroupName: 'DHKTPM17C' },
  { studentId: 'SV2025036', name: 'Doãn Phương Thảo', email: 'thao.doan2025@student.iuh.edu.vn', gender: 'Nữ', phone: '0903123036', dob: '2004-12-22', classGroupName: 'DHKTPM17C' },
  { studentId: 'SV2025037', name: 'Bạch Thanh Thịnh', email: 'thinh.bach2025@student.iuh.edu.vn', gender: 'Nam', phone: '0903123037', dob: '2004-01-19', classGroupName: 'DHKTPM17D' },
  { studentId: 'SV2025038', name: 'Văn Thủy Tiên', email: 'tien.van2025@student.iuh.edu.vn', gender: 'Nữ', phone: '0903123038', dob: '2004-02-13', classGroupName: 'DHKTPM17D' },
  { studentId: 'SV2025039', name: 'Khổng Minh Toàn', email: 'toan.khong2025@student.iuh.edu.vn', gender: 'Nam', phone: '0903123039', dob: '2004-03-07', classGroupName: 'DHKTPM17D' },
  { studentId: 'SV2025040', name: 'Ân Bảo Trân', email: 'tran.an2025@student.iuh.edu.vn', gender: 'Nữ', phone: '0903123040', dob: '2004-04-26', classGroupName: 'DHKTPM17D' },
  { studentId: 'SV2025041', name: 'Lưu Quốc Trung', email: 'trung.luu2025@student.iuh.edu.vn', gender: 'Nam', phone: '0903123041', dob: '2004-05-14', classGroupName: 'DHKTPM17D' },
  { studentId: 'SV2025042', name: 'Cù Thúy Vy', email: 'vy.cu2025@student.iuh.edu.vn', gender: 'Nữ', phone: '0903123042', dob: '2004-06-30', classGroupName: 'DHKTPM17D' },
  { studentId: 'SV2025043', name: 'Thạch Hoàng Vũ', email: 'vu.thach2025@student.iuh.edu.vn', gender: 'Nam', phone: '0903123043', dob: '2004-07-12', classGroupName: 'DHKTPM17D' },
  { studentId: 'SV2025044', name: 'Nông Hải Đăng', email: 'dang.nong2025@student.iuh.edu.vn', gender: 'Nam', phone: '0903123044', dob: '2004-08-21', classGroupName: 'DHKTPM17D' },
  { studentId: 'SV2025045', name: 'Trần Thục Đoan', email: 'doan.tran2025@student.iuh.edu.vn', gender: 'Nữ', phone: '0903123045', dob: '2004-09-05', classGroupName: 'DHKTPM17D' },
];

/**
 * Tạo và tải xuống tệp CSV mẫu nhập danh sách sinh viên có sẵn 45 sinh viên minh họa.
 * Cách hoạt động: Khởi tạo dòng tiêu đề cột tiếng Việt và chuyển đổi mảng `SAMPLE_45_STUDENTS` thành các dòng CSV,
 * gắn ký tự BOM UTF-8 (`\uFEFF`) ở đầu để Excel hiển thị đúng dấu tiếng Việt, đóng gói vào `Blob` và kích hoạt
 * thẻ `<a>` ẩn để trình duyệt tự động tải tệp `mau_danh_sach_sinh_vien.csv`, sau đó thu hồi URL tạm.
 * @author baodang96
 */
export function downloadStudentTemplate() {
  // Mảng tên các cột tiêu đề chuẩn của tệp CSV mẫu nhập sinh viên
  const headers = ['STT', 'Mã Sinh Viên', 'Họ và Tên', 'Email', 'Giới Tính', 'Số Điện Thoại', 'Ngày Sinh', 'Lớp Danh Nghĩa'];
  // Mảng hai chiều chứa dữ liệu từng dòng sinh viên được ánh xạ từ danh sách mẫu SAMPLE_45_STUDENTS
  const sampleRows = SAMPLE_45_STUDENTS.map((s, idx) => [
    String(idx + 1),
    s.studentId,
    s.name,
    s.email,
    s.gender || 'Nam',
    s.phone || '',
    s.dob || '',
    s.classGroupName,
  ]);

  // Chuỗi nội dung CSV hoàn chỉnh có tiền tố BOM UTF-8 giúp phần mềm bảng tính đọc đúng tiếng Việt
  const csvContent = '\uFEFF' + [headers, ...sampleRows].map((row) => row.join(',')).join('\n');
  // Đối tượng nhị phân Blob chứa dữ liệu văn bản CSV theo bảng mã UTF-8
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  // Đường dẫn URL tạm thời trỏ tới đối tượng Blob trong bộ nhớ trình duyệt
  const url = URL.createObjectURL(blob);
  // Phần tử thẻ liên kết HTML tạm thời dùng để kích hoạt hành động tải tệp xuống máy
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', 'mau_danh_sach_sinh_vien.csv');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function normalizeStudentDob(raw: string): string {
  const str = raw.trim();
  if (!str) return '';
  if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(str)) {
    const [y, m, d] = str.split('-').map(Number);
    return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(str)) {
    const [d, m, y] = str.split('/').map(Number);
    return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }
  if (/^\d{1,2}-\d{1,2}-\d{4}$/.test(str)) {
    const [d, m, y] = str.split('-').map(Number);
    return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }
  return str;
}

/**
 * Chuyển đổi mảng 2 chiều thô (dòng đầu là tiêu đề cột) thành danh sách `ParsedStudent[]`.
 */
function parseStudentTableRows(rawRows: unknown[][]): ParsedStudent[] {
  if (rawRows.length <= 1) return [];

  const headers = rawRows[0].map((h) => String(h ?? '').replace(/^\uFEFF/, '').trim().toLowerCase());

  let studentIdIdx = headers.findIndex((h) => h.includes('mã sinh viên') || h.includes('mssv') || h.includes('student id') || h.includes('mã sv'));
  let nameIdx = headers.findIndex((h) => h.includes('họ và tên') || h.includes('họ tên') || h.includes('name'));
  let emailIdx = headers.findIndex((h) => h.includes('email'));
  let genderIdx = headers.findIndex((h) => h.includes('giới tính') || h.includes('gender'));
  let phoneIdx = headers.findIndex((h) => h.includes('số điện thoại') || h.includes('sđt') || h.includes('phone') || h.includes('điện thoại'));
  let dobIdx = headers.findIndex((h) => h.includes('ngày sinh') || h.includes('dob') || h.includes('birth'));
  let classIdx = headers.findIndex((h) => h.includes('lớp danh nghĩa') || h.includes('lớp học phần') || h.includes('lớp') || h.includes('class'));

  if (studentIdIdx === -1) studentIdIdx = 1;
  if (nameIdx === -1) nameIdx = 2;
  if (emailIdx === -1) emailIdx = 3;
  if (genderIdx === -1) genderIdx = 4;
  if (phoneIdx === -1) phoneIdx = 5;
  if (dobIdx === -1) dobIdx = 6;
  if (classIdx === -1) classIdx = 7;

  const results: ParsedStudent[] = [];

  for (let i = 1; i < rawRows.length; i++) {
    const row = rawRows[i];
    if (!row) continue;
    const cols = row.map((c) => String(c ?? '').trim().replace(/^["']|["']$/g, ''));
    if (cols.length < 3 || cols.every((c) => c === '')) continue;

    const studentId = cols[studentIdIdx] || `SV${i}`;
    const name = cols[nameIdx] || `Sinh Viên ${i}`;
    const email = cols[emailIdx] || (cols[studentIdIdx] ? `${cols[studentIdIdx].toLowerCase()}@student.iuh.edu.vn` : '');
    if (!email) continue;

    const rawGender = cols[genderIdx] || 'Nam';
    const gender = (rawGender.toLowerCase().includes('nữ') || rawGender.toLowerCase() === 'female' || rawGender.toLowerCase() === 'nu') ? 'Nữ' : 'Nam';
    const phone = cols[phoneIdx] || '';
    const dob = normalizeStudentDob(cols[dobIdx] || '');
    const classGroupName = cols[classIdx] || '';

    results.push({
      studentId,
      name,
      email,
      gender,
      phone,
      dob,
      classGroupName,
    });
  }

  return results;
}

/**
 * Phân tích nội dung văn bản CSV danh sách sinh viên thành mảng đối tượng `ParsedStudent` chuẩn hóa.
 * @author baodang96
 */
export function parseStudentCSV(csvText: string): ParsedStudent[] {
  const cleaned = csvText.replace(/^\uFEFF/, '');
  if (!cleaned.trim()) return [];
  const workbook = XLSX.read(cleaned, { type: 'string' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];
  const sheet = workbook.Sheets[firstSheetName];
  const rawRows: unknown[][] = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    raw: false,
    dateNF: 'yyyy-mm-dd',
    defval: '',
  });
  return parseStudentTableRows(rawRows);
}

/**
 * Đọc và phân tích tệp danh sách sinh viên (.csv, .xlsx, .xls) thành mảng `ParsedStudent[]`.
 */
export async function parseStudentFile(file: File): Promise<ParsedStudent[]> {
  if (file.size > MAX_STUDENT_FILE_SIZE_BYTES) {
    throw new Error('Dung lượng tệp vượt quá giới hạn cho phép (tối đa 5MB).');
  }
  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith('.xlsx') || lowerName.endsWith('.xls')) {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array' });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) return [];
    const sheet = workbook.Sheets[firstSheetName];
    const rawRows: unknown[][] = XLSX.utils.sheet_to_json(sheet, {
      header: 1,
      raw: false,
      dateNF: 'yyyy-mm-dd',
      defval: '',
    });
    return parseStudentTableRows(rawRows);
  }
  const text = await file.text();
  return parseStudentCSV(text);
}

/**
 * Xuất báo cáo thống kê chuyên cần tổng hợp của một lớp học phần ra tệp CSV tải về máy người dùng.
 * Cách hoạt động: Nhận đối tượng thống kê `report`, tạo phần thông tin chung của lớp học phần ở đầu tệp,
 * sắp xếp danh sách các buổi điểm danh `report.sessions` tăng dần theo thời gian bắt đầu, tính nhãn trạng thái
 * từng buổi (đạt >= 80% hay có vắng mặt), nối thành chuỗi CSV UTF-8 có BOM và kích hoạt tải xuống trình duyệt.
 * @author baodang96
 */
export function exportReportToCSV(report: {
  classGroupName: string;
  courseCode: string;
  courseName: string;
  totalEnrolled: number;
  averageAttendancePercent: number;
  warningStudentCount: number;
  sessions: Array<{
    startedAt: string;
    attendedCount: number;
    enrolledCount: number;
    attendancePercent: number;
  }>;
}) {
  // Mảng các dòng văn bản cấu thành nội dung tệp báo cáo CSV, khởi tạo sẵn phần thông tin tổng quan của lớp
  const content: string[] = [
    '\uFEFFTHỐNG KÊ BÁO CÁO ĐIỂM DANH LỚP HỌC PHẦN IUH',
    `Tên Lớp:,${report.classGroupName}`,
    `Mã Môn Học:,${report.courseCode}`,
    `Tên Môn Học:,${report.courseName}`,
    `Tổng Số Sinh Viên:,${report.totalEnrolled}`,
    `Tỷ Lệ Chuyên Cần TBC:,${report.averageAttendancePercent}%`,
    `Số SV Nguy Cơ Cấm Thi:,${report.warningStudentCount}`,
    '',
    'CHI TIẾT CÁC BUỔI ĐIỂM DANH',
    'Buổi #,Thời Gian Bắt Đầu,Số SV Có Mặt,Sĩ Số,Tỷ Lệ (%),Trạng Thái',
  ];

  // Bản sao danh sách các phiên điểm danh đã được sắp xếp theo thứ tự thời gian diễn ra từ cũ đến mới
  const sortedSessions = [...(report.sessions || [])].sort(
    (a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime()
  );

  sortedSessions.forEach((s, idx) => {
    // Chuỗi ngày diễn ra buổi học định dạng theo chuẩn Việt Nam (dd/mm/yyyy)
    const dateStr = s.startedAt ? new Date(s.startedAt).toLocaleDateString('vi-VN') : '—';
    // Nhãn đánh giá tình hình chuyên cần của buổi học dựa trên ngưỡng tỷ lệ có mặt 80%
    const status = s.attendancePercent >= 80 ? 'ĐẠT ĐẦY ĐỦ' : 'CÓ VẮNG MẶT';
    content.push(`Buổi ${idx + 1},${dateStr},${s.attendedCount},${s.enrolledCount},${s.attendancePercent}%,${status}`);
  });

  // Chuỗi nội dung CSV hoàn chỉnh được ghép từ các dòng dữ liệu
  const csvContent = content.join('\n');
  // Đối tượng Blob đóng gói nội dung CSV với định dạng UTF-8
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  // Đường dẫn URL tạm thời đại diện cho tệp báo cáo trong bộ nhớ trình duyệt
  const url = URL.createObjectURL(blob);
  // Thẻ liên kết HTML ẩn dùng để kích hoạt tải tệp báo cáo về máy
  const link = document.createElement('a');
  link.href = url;
  // Tên tệp CSV tải về được đặt động theo mã môn học và tên lớp học phần
  const fileName = `Bao_Cao_Chuyen_Can_${report.courseCode || 'IUH'}_${report.classGroupName || 'Lop'}.csv`;
  link.setAttribute('download', fileName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Xuất danh sách kết quả điểm danh chi tiết của một phiên học cụ thể thành tệp CSV tải xuống máy.
 * Cách hoạt động: Nhận tên phiên `sessionName` và mảng kết quả điểm danh `attendanceList`, tạo phần tiêu đề
 * kèm thời điểm xuất tệp, duyệt từng sinh viên để định dạng giờ quét QR, ánh xạ trạng thái xác thực sang tiếng Việt
 * (`CÓ MẶT`, `VẮNG MẶT`, `NGHI VẤN`), loại bỏ dấu phẩy trong ghi chú để tránh lệch cột CSV rồi tải tệp về.
 * @author baodang96
 */
export function exportSessionAttendanceToCSV(
  sessionName: string,
  attendanceList: Array<{
    studentId: string;
    studentName: string;
    studentEmail: string;
    scannedAt?: string | null;
    verificationStatus: string;
    note?: string | null;
  }>
) {
  // Mảng lưu các dòng dữ liệu của tệp CSV chi tiết phiên điểm danh, bắt đầu bằng thông tin chung và tiêu đề cột
  const content: string[] = [
    '\uFEFFCHI TIẾT ĐIỂM DANH PHIÊN HỌC - IUH',
    `Thông Tin Lớp / Phiên:,${sessionName}`,
    `Ngày Xuất File:,${new Date().toLocaleString('vi-VN')}`,
    '',
    'STT,Mã Sinh Viên,Họ và Tên,Email,Thời Gian Quét QR,Trạng Thái,Ghi Chú',
  ];

  attendanceList.forEach((item, idx) => {
    // Chuỗi thời gian sinh viên quét mã QR theo định dạng giờ Việt Nam (hoặc 'Chưa quét' nếu vắng)
    const timeStr = item.scannedAt ? new Date(item.scannedAt).toLocaleTimeString('vi-VN') : 'Chưa quét';
    // Nhãn trạng thái điểm danh bằng tiếng Việt tương ứng với mã verificationStatus từ hệ thống
    const statusStr =
      item.verificationStatus === 'VERIFIED'
        ? 'CÓ MẶT'
        : item.verificationStatus === 'REJECTED'
        ? 'VẮNG MẶT'
        : 'NGHI VẤN';
    // Chuỗi ghi chú đã thay thế dấu phẩy bằng khoảng trắng để không làm hỏng cấu trúc cột CSV
    const noteStr = (item.note || '').replace(/,/g, ' ');
    content.push(`${idx + 1},${item.studentId},${item.studentName},${item.studentEmail},${timeStr},${statusStr},${noteStr}`);
  });

  // Chuỗi văn bản CSV hoàn chỉnh sau khi nối tất cả các dòng
  const csvContent = content.join('\n');
  // Đối tượng Blob chứa nội dung tệp CSV điểm danh phiên học
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  // Đường dẫn URL đối tượng tạm thời để trình duyệt tải xuống
  const url = URL.createObjectURL(blob);
  // Phần tử thẻ <a> tạm dùng để tự động kích hoạt hộp thoại tải tệp
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `Diem_Danh_${sessionName.replace(/\s+/g, '_')}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Xuất bảng thống kê điểm chuyên cần của một lớp học phần ra tệp Excel (.xlsx)
 * gồm đầy đủ thông tin lớp, môn học, học kỳ, giảng viên, ngày xuất báo cáo và chi tiết điểm từng buổi của từng sinh viên.
 */
export function exportScoreReportToExcel(
  report: {
    classGroupName: string;
    courseName: string;
    courseCode: string;
    semester?: string;
    lecturerName?: string;
    totalEnrolled: number;
    totalSessions: number;
    courseTotalSessions?: number;
  },
  studentScores: Array<{
    studentId: string;
    studentName: string;
    studentEmail: string;
    totalScore?: number;
    averageScore?: number;
    sessionScores: Array<{
      sessionId: string;
      sessionNumber?: number;
      sessionStartedAt?: string;
      score: number;
      reason?: string;
      isManuallyAdjusted?: boolean;
    }>;
  }>,
  fallbackLecturerName?: string
) {
  const exportDateStr = new Date().toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const lecturerDisplay = report.lecturerName || fallbackLecturerName || 'Chưa phân công';
  const sessionColumns = studentScores[0]?.sessionScores || [];

  const sessionHeaders = sessionColumns.map((ss, idx) => {
    const num = ss.sessionNumber || idx + 1;
    if (ss.sessionStartedAt) {
      const dateStr = new Date(ss.sessionStartedAt).toLocaleDateString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
      });
      return `Buổi ${num} (${dateStr})`;
    }
    return `Buổi ${num}`;
  });

  const sheetData: Array<Array<string | number>> = [
    ['BẢNG THỐNG KÊ ĐIỂM CHUYÊN CẦN LỚP HỌC PHẦN - IUH'],
    ['Lớp học phần:', report.classGroupName || ''],
    ['Môn học:', report.courseName || ''],
    ['Mã học phần:', report.courseCode || ''],
    ['Học kỳ:', report.semester || 'N/A'],
    ['Giảng viên:', lecturerDisplay],
    ['Sĩ số lớp:', `${report.totalEnrolled} sinh viên`],
    ['Số buổi đã giảng dạy:', `${report.totalSessions} / ${report.courseTotalSessions || 15} buổi`],
    ['Ngày xuất báo cáo:', exportDateStr],
    [],
    ['STT', 'Họ và Tên', 'Email', ...sessionHeaders, 'Điểm Chuyên Cần'],
  ];

  let totalClassScore = 0;
  let scoredStudentCount = 0;

  studentScores.forEach((student, idx) => {
    const finalScore = student.totalScore ?? student.averageScore ?? 0;
    totalClassScore += finalScore;
    scoredStudentCount++;

    const perSessionValues = student.sessionScores.map((ss) => {
      const scoreLabel = ss.score > 0 ? `+${ss.score}` : String(ss.score);
      return ss.isManuallyAdjusted ? `${scoreLabel} (Sửa tay)` : scoreLabel;
    });

    sheetData.push([
      idx + 1,
      student.studentName,
      student.studentEmail,
      ...perSessionValues,
      Number(finalScore.toFixed(2)),
    ]);
  });

  if (scoredStudentCount > 0) {
    const avgClassScore = Number((totalClassScore / scoredStudentCount).toFixed(2));
    sheetData.push([]);
    sheetData.push([
      '',
      'Điểm chuyên cần trung bình lớp',
      '',
      ...sessionHeaders.map(() => ''),
      avgClassScore,
    ]);
  }

  const worksheet = XLSX.utils.aoa_to_sheet(sheetData);
  worksheet['!cols'] = [
    { wch: 22 },
    { wch: 28 },
    { wch: 30 },
    ...sessionHeaders.map(() => ({ wch: 15 })),
    { wch: 18 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'DiemChuyenCan');

  const safeCode = (report.courseCode || 'IUH').replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeClass = (report.classGroupName || 'Lop').replace(/[^a-zA-Z0-9_-]/g, '_');
  const dateTag = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(workbook, `Thong_Ke_Diem_Chuyen_Can_${safeCode}_${safeClass}_${dateTag}.xlsx`);
}

/**
 * Sinh tự động danh sách giả lập gồm 48 sinh viên với họ tên tiếng Việt và dữ liệu chuyên cần thực tế.
 * Cách hoạt động: Kết hợp xoay vòng các mảng họ, tên đệm và tên chính để tạo 48 bản ghi sinh viên có mã số,
 * email, giới tính, trạng thái cấm thi mẫu (ở một số vị trí cố định) và số buổi có mặt trên tổng 5 buổi học,
 * phục vụ hiển thị dự phòng hoặc kiểm thử giao diện khi chưa có dữ liệu thật.
 * @author baodang96
 */
export function generateMock48Students() {
  // Mảng các họ phổ biến của người Việt dùng để ghép tên sinh viên giả lập
  const ho = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Vũ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ', 'Ngô', 'Dương'];
  // Mảng các tên đệm phổ biến dùng để ghép tên sinh viên giả lập
  const dem = ['Văn', 'Thị', 'Hoàng', 'Minh', 'Thanh', 'Gia', 'Bích', 'Quốc', 'Phương', 'Anh', 'Đức', 'Tấn'];
  // Mảng các tên chính dùng để ghép tên sinh viên giả lập
  const ten = ['An', 'Bình', 'Cường', 'Đức', 'Em', 'Phúc', 'Giang', 'Hùng', 'Yến', 'Khoa', 'Lâm', 'Nam', 'Oanh', 'Phong', 'Quân', 'Sơn', 'Tú', 'Uyên', 'Vinh', 'Xuân'];

  // Mảng lưu danh sách 48 đối tượng sinh viên giả lập được tạo ra
  const students = [];
  // Tổng số buổi học mặc định dùng để tính tỷ lệ chuyên cần mẫu
  const totalSessions = 5;
  // Vòng lặp khởi tạo tuần tự 48 sinh viên (biến đếm i chạy từ 1 đến 48)
  for (let i = 1; i <= 48; i++) {
    // Họ và tên đầy đủ được ghép từ họ, đệm và tên theo phép chia lấy dư
    const name = `${ho[i % ho.length]} ${dem[i % dem.length]} ${ten[i % ten.length]}`;
    // Mã số sinh viên định dạng năm 2025 kèm 4 chữ số thứ tự có đệm số 0
    const studentId = `2025${i.toString().padStart(4, '0')}`;
    // Địa chỉ email giả lập theo số thứ tự của sinh viên
    const email = `student${i}@attendance.com`;
    // Cờ đánh dấu sinh viên thuộc diện bị cấm thi mẫu (áp dụng cho sinh viên thứ 3, 15 và 28)
    const examBanned = i === 3 || i === 15 || i === 28;
    // Giới tính xen kẽ Nam/Nữ dựa theo tính chẵn lẻ của số thứ tự
    const gender = i % 2 === 0 ? 'Nữ' : 'Nam';
    // Số buổi đã tham gia học (sinh viên bị cấm thi có số buổi đi học thấp hơn)
    const attendedCount = examBanned ? (i % 3 + 1) : (4 + (i % 2));
    students.push({
      id: `st-${i}`,
      studentId: studentId,
      name: name,
      email: email,
      gender: gender,
      examBanned: examBanned,
      enrolledAt: '2026-01-15',
      attendedCount: attendedCount,
      totalSessions: totalSessions,
    });
  }
  return students;
}



