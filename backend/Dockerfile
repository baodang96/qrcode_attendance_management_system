# ==============================================================================
# File cấu hình đóng gói container Docker nhiều giai đoạn (Multi-stage build) cho Backend
# Tác giả: Quoc-Hi
# ==============================================================================

# ---- Build stage ----
# Sử dụng base image Maven 3.9 kèm JDK Eclipse Temurin 17 làm môi trường biên dịch (đặt bí danh là build)
FROM maven:3.9-eclipse-temurin-17 AS build
# Thiết lập thư mục làm việc mặc định bên trong container ở giai đoạn build là /app
WORKDIR /app
# Cache dependencies: copy pom trước, tải deps, rồi mới copy source
# Sao chép file cấu hình Maven pom.xml vào thư mục làm việc hiện tại để tận dụng Docker layer cache
COPY pom.xml .
# Tải trước toàn bộ thư viện phụ thuộc về máy cục bộ trong image ở chế độ batch (-B) và giảm log (-q)
RUN mvn -B -q dependency:go-offline
# Sao chép toàn bộ mã nguồn ứng dụng từ thư mục src ở máy host vào thư mục ./src trong container
COPY src ./src
# Biên dịch mã nguồn và đóng gói ứng dụng thành file .jar, bỏ qua bước chạy unit test (-DskipTests)
RUN mvn -B -q -DskipTests package

# ---- Runtime stage ----
# Sử dụng image JRE Eclipse Temurin 17 gọn nhẹ chỉ chứa môi trường thực thi Java để giảm dung lượng image cuối
FROM eclipse-temurin:17-jre
# Thiết lập thư mục làm việc mặc định cho container khi vận hành thực tế là /app
WORKDIR /app
# Sao chép file .jar đã đóng gói thành công từ giai đoạn build sang container runtime với tên gọn là app.jar
COPY --from=build /app/target/attendance-api-0.0.1-SNAPSHOT.jar app.jar
# Khai báo cổng mạng 8080 mà ứng dụng Spring Boot sẽ lắng nghe bên trong container
EXPOSE 8080
# Lệnh khởi chạy mặc định khi container bắt đầu hoạt động (hỗ trợ giới hạn RAM qua JAVA_OPTS trên EC2)
ENTRYPOINT ["sh", "-c", "java ${JAVA_OPTS:--Xmx384m} -jar /app/app.jar"]
