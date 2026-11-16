export interface ParsedStudent {
  studentId: string;
  name: string;
  email: string;
  gender?: string;
  phone?: string;
  dob?: string;
  classGroupName: string;
}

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
 * Downloads the official student import CSV template file with 45 new students.
 */
export function downloadStudentTemplate() {
  const headers = ['STT', 'Mã Sinh Viên', 'Họ và Tên', 'Email', 'Giới Tính', 'Số Điện Thoại', 'Ngày Sinh', 'Lớp Danh Nghĩa'];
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

  const csvContent = '\uFEFF' + [headers, ...sampleRows].map((row) => row.join(',')).join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', 'mau_danh_sach_sinh_vien.csv');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Parses a student CSV/Excel text file into structured objects matching the users table schema.
 */
export function parseStudentCSV(csvText: string): ParsedStudent[] {
  const lines = csvText.split(/\r?\n/).filter((line) => line.trim() !== '');
  if (lines.length <= 1) return [];

  const headerLine = lines[0].replace(/^\uFEFF/, '').trim();
  const headers = headerLine.split(',').map((h) => h.trim().toLowerCase());

  let studentIdIdx = headers.findIndex((h) => h.includes('mã sinh viên') || h.includes('mssv') || h.includes('student id') || h.includes('mã sv'));
  let nameIdx = headers.findIndex((h) => h.includes('họ và tên') || h.includes('họ tên') || h.includes('name'));
  let emailIdx = headers.findIndex((h) => h.includes('email'));
  let genderIdx = headers.findIndex((h) => h.includes('giới tính') || h.includes('gender'));
  let phoneIdx = headers.findIndex((h) => h.includes('số điện thoại') || h.includes('sđt') || h.includes('phone') || h.includes('điện thoại'));
  let dobIdx = headers.findIndex((h) => h.includes('ngày sinh') || h.includes('dob') || h.includes('birth'));
  let classIdx = headers.findIndex((h) => h.includes('lớp danh nghĩa') || h.includes('lớp học phần') || h.includes('lớp') || h.includes('class'));

  // Fallback indices if header names differ slightly
  if (studentIdIdx === -1) studentIdIdx = 1;
  if (nameIdx === -1) nameIdx = 2;
  if (emailIdx === -1) emailIdx = 3;
  if (genderIdx === -1) genderIdx = 4;
  if (phoneIdx === -1) phoneIdx = 5;
  if (dobIdx === -1) dobIdx = 6;
  if (classIdx === -1) classIdx = 7;

  const results: ParsedStudent[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.trim().replace(/^["']|["']$/g, ''));
    if (cols.length < 3) continue;

    const studentId = cols[studentIdIdx] || `SV${i}`;
    const name = cols[nameIdx] || `Sinh Viên ${i}`;
    const email = cols[emailIdx] || (cols[studentIdIdx] ? `${cols[studentIdIdx].toLowerCase()}@student.iuh.edu.vn` : '');
    if (!email) continue;

    const rawGender = cols[genderIdx] || 'Nam';
    const gender = (rawGender.toLowerCase().includes('nữ') || rawGender.toLowerCase() === 'female' || rawGender.toLowerCase() === 'nu') ? 'Nữ' : 'Nam';
    const phone = cols[phoneIdx] || '';
    const dob = cols[dobIdx] || '';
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
 * Downloads a detailed attendance report CSV file to the user's computer.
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

  const sortedSessions = [...(report.sessions || [])].sort(
    (a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime()
  );

  sortedSessions.forEach((s, idx) => {
    const dateStr = s.startedAt ? new Date(s.startedAt).toLocaleDateString('vi-VN') : '—';
    const status = s.attendancePercent >= 80 ? 'ĐẠT ĐẦY ĐỦ' : 'CÓ VẮNG MẶT';
    content.push(`Buổi ${idx + 1},${dateStr},${s.attendedCount},${s.enrolledCount},${s.attendancePercent}%,${status}`);
  });

  const csvContent = content.join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const fileName = `Bao_Cao_Chuyen_Can_${report.courseCode || 'IUH'}_${report.classGroupName || 'Lop'}.csv`;
  link.setAttribute('download', fileName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Downloads attendance list for a specific session as CSV file.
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
  const content: string[] = [
    '\uFEFFCHI TIẾT ĐIỂM DANH PHIÊN HỌC - IUH',
    `Thông Tin Lớp / Phiên:,${sessionName}`,
    `Ngày Xuất File:,${new Date().toLocaleString('vi-VN')}`,
    '',
    'STT,Mã Sinh Viên,Họ và Tên,Email,Thời Gian Quét QR,Trạng Thái,Ghi Chú',
  ];

  attendanceList.forEach((item, idx) => {
    const timeStr = item.scannedAt ? new Date(item.scannedAt).toLocaleTimeString('vi-VN') : 'Chưa quét';
    const statusStr =
      item.verificationStatus === 'VERIFIED'
        ? 'CÓ MẶT'
        : item.verificationStatus === 'REJECTED'
        ? 'VẮNG MẶT'
        : 'NGHI VẤN';
    const noteStr = (item.note || '').replace(/,/g, ' ');
    content.push(`${idx + 1},${item.studentId},${item.studentName},${item.studentEmail},${timeStr},${statusStr},${noteStr}`);
  });

  const csvContent = content.join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `Diem_Danh_${sessionName.replace(/\s+/g, '_')}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Generates a full roster of 48 realistic students.
 */
export function generateMock48Students() {
  const ho = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Vũ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ', 'Ngô', 'Dương'];
  const dem = ['Văn', 'Thị', 'Hoàng', 'Minh', 'Thanh', 'Gia', 'Bích', 'Quốc', 'Phương', 'Anh', 'Đức', 'Tấn'];
  const ten = ['An', 'Bình', 'Cường', 'Đức', 'Em', 'Phúc', 'Giang', 'Hùng', 'Yến', 'Khoa', 'Lâm', 'Nam', 'Oanh', 'Phong', 'Quân', 'Sơn', 'Tú', 'Uyên', 'Vinh', 'Xuân'];

  const students = [];
  const totalSessions = 5;
  for (let i = 1; i <= 48; i++) {
    const name = `${ho[i % ho.length]} ${dem[i % dem.length]} ${ten[i % ten.length]}`;
    const studentId = `2025${i.toString().padStart(4, '0')}`;
    const email = `student${i}@attendance.com`;
    const examBanned = i === 3 || i === 15 || i === 28;
    const gender = i % 2 === 0 ? 'Nữ' : 'Nam';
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


