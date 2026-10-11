import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export async function exportCSVMobile(
  fileName: string,
  csvContent: string
): Promise<boolean> {
  try {
    const file = new File(Paths.document, fileName);
    if (!file.exists) {
      file.create();
    }
    file.write(csvContent);

    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(file.uri, {
        mimeType: 'text/csv',
        dialogTitle: 'Xuất báo cáo điểm danh IUH',
        UTI: 'public.comma-separated-values-text',
      });
      return true;
    }
    return false;
  } catch (error) {
    console.error('Error exporting/sharing CSV file:', error);
    return false;
  }
}

export interface ParsedStudent {
  studentId: string;
  name: string;
  email: string;
  gender?: string;
  classGroupName?: string;
}

export const SAMPLE_IMPORT_STUDENTS: ParsedStudent[] = [
  { studentId: 'SV2025001', name: 'Nguyễn Văn An', email: 'an.nguyen@student.iuh.edu.vn', gender: 'Nam', classGroupName: 'DHKTPM16A' },
  { studentId: 'SV2025002', name: 'Trần Thị Bình', email: 'binh.tran@student.iuh.edu.vn', gender: 'Nữ', classGroupName: 'DHKTPM16A' },
  { studentId: 'SV2025003', name: 'Lê Hoàng Cường', email: 'cuong.le@student.iuh.edu.vn', gender: 'Nam', classGroupName: 'DHKTPM16A' },
  { studentId: 'SV2025004', name: 'Phạm Minh Đức', email: 'duc.pham@student.iuh.edu.vn', gender: 'Nam', classGroupName: 'DHKTPM16B' },
  { studentId: 'SV2025005', name: 'Vũ Thanh Em', email: 'em.vu@student.iuh.edu.vn', gender: 'Nữ', classGroupName: 'DHKTPM16B' },
];

export function parseStudentCSV(csvText: string): ParsedStudent[] {
  const lines = csvText.split(/\r?\n/).filter((line) => line.trim() !== '');
  if (lines.length <= 1) return [];

  const headerLine = lines[0].replace(/^\uFEFF/, '').trim();
  const headers = headerLine.split(',').map((h) => h.trim().toLowerCase());

  let studentIdIdx = headers.findIndex((h) => h.includes('mã sinh viên') || h.includes('mssv') || h.includes('student id') || h.includes('mã sv'));
  let nameIdx = headers.findIndex((h) => h.includes('họ và tên') || h.includes('họ tên') || h.includes('name'));
  let emailIdx = headers.findIndex((h) => h.includes('email'));
  let genderIdx = headers.findIndex((h) => h.includes('giới tính') || h.includes('gender'));
  let classIdx = headers.findIndex((h) => h.includes('lớp học phần') || h.includes('lớp') || h.includes('class'));

  if (studentIdIdx === -1) studentIdIdx = 1;
  if (nameIdx === -1) nameIdx = 2;
  if (emailIdx === -1) emailIdx = 3;
  if (genderIdx === -1) genderIdx = 4;
  if (classIdx === -1) classIdx = 5;

  const results: ParsedStudent[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.trim().replace(/^["']|["']$/g, ''));
    if (cols.length < 2) continue;

    const studentId = cols[studentIdIdx] || `SV${i}`;
    const name = cols[nameIdx] || `Sinh Viên ${i}`;
    const email = cols[emailIdx] || `${studentId.toLowerCase()}@student.iuh.edu.vn`;
    const rawGender = cols[genderIdx] || 'Nam';
    const gender = (rawGender.toLowerCase().includes('nữ') || rawGender.toLowerCase() === 'female' || rawGender.toLowerCase() === 'nu') ? 'Nữ' : 'Nam';
    const classGroupName = cols[classIdx] || '';

    results.push({
      studentId,
      name,
      email,
      gender,
      classGroupName,
    });
  }

  return results;
}

export async function shareStudentTemplateMobile(): Promise<boolean> {
  const headers = ['STT', 'Mã Sinh Viên', 'Họ và Tên', 'Email', 'Giới Tính', 'Lớp Học Phần'];
  const sampleRows = [
    ['1', 'SV2025001', 'Nguyễn Văn An', 'an.nguyen@student.iuh.edu.vn', 'Nam', 'DHKTPM16A'],
    ['2', 'SV2025002', 'Trần Thị Bình', 'binh.tran@student.iuh.edu.vn', 'Nữ', 'DHKTPM16A'],
    ['3', 'SV2025003', 'Lê Hoàng Cường', 'cuong.le@student.iuh.edu.vn', 'Nam', 'DHKTPM16A'],
    ['4', 'SV2025004', 'Phạm Minh Đức', 'duc.pham@student.iuh.edu.vn', 'Nam', 'DHKTPM16B'],
    ['5', 'SV2025005', 'Vũ Thanh Em', 'em.vu@student.iuh.edu.vn', 'Nữ', 'DHKTPM16B'],
  ];

  const csvContent = '\uFEFF' + [headers, ...sampleRows].map((row) => row.join(',')).join('\n');
  return exportCSVMobile('mau_danh_sach_sinh_vien.csv', csvContent);
}
