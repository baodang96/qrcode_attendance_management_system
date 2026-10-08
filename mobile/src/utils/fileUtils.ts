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
