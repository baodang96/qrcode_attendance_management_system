# =============================================================================
# File cấu hình Docker đa giai đoạn (Multi-stage build) cho ứng dụng Frontend
# Tác giả: Quoc-Hi
# =============================================================================

# ---- Build stage ----
# Khởi tạo giai đoạn build sử dụng image Node.js phiên bản 20 trên nền Alpine nhẹ, đặt bí danh là build
FROM node:20-alpine AS build
# Thiết lập thư mục làm việc mặc định bên trong container build là /app
WORKDIR /app

# Copy toàn bộ source (kể cả node_modules của Windows nếu có).
# npm ci sẽ TỰ XÓA node_modules cũ rồi cài lại sạch cho Linux
# -> nhờ vậy không cần file .dockerignore.
COPY . .
# Cài đặt chính xác các thư viện phụ thuộc theo package-lock.json cho môi trường Linux
RUN npm ci
# Biên dịch mã nguồn TypeScript và đóng gói ứng dụng React/Vite thành bản phân phối tĩnh trong /app/dist
RUN npm run build

# ---- Runtime stage ----
# Khởi tạo giai đoạn chạy thực tế sử dụng máy chủ web Nginx trên nền Alpine tối giản
FROM nginx:alpine
# Sao chép file cấu hình Nginx tùy chỉnh vào thư mục cấu hình mặc định của Nginx trong container
COPY nginx.conf /etc/nginx/conf.d/default.conf
# Sao chép toàn bộ tài nguyên tĩnh đã biên dịch từ giai đoạn build sang thư mục phục vụ web của Nginx
COPY --from=build /app/dist /usr/share/nginx/html
# Mở cổng 80 trên container để lắng nghe các kết nối HTTP từ bên ngoài
EXPOSE 80
