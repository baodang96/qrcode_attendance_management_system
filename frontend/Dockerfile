# ---- Build stage ----
FROM node:20-alpine AS build
WORKDIR /app

# Copy toàn bộ source (kể cả node_modules của Windows nếu có).
# npm ci sẽ TỰ XÓA node_modules cũ rồi cài lại sạch cho Linux
# -> nhờ vậy không cần file .dockerignore.
COPY . .
RUN npm ci
RUN npm run build

# ---- Runtime stage ----
FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
