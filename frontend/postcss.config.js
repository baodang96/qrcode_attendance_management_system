/**
 * Cấu hình PostCSS để biên dịch các utility class của Tailwind CSS và tự động thêm tiền tố trình duyệt.
 * Tác giả: baodang96
 */
export default {
  // Danh sách các plugin PostCSS được kích hoạt trong quá trình xử lý CSS
  plugins: {
    // Plugin biên dịch các directive và class tiện ích của Tailwind CSS
    tailwindcss: {},
    // Plugin tự động bổ sung vendor prefixes (-webkit-, -moz-, ...) giúp tương thích đa trình duyệt
    autoprefixer: {},
  },
}
