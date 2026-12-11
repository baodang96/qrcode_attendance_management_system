package com.example.attendance.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.google.firebase.FirebaseApp;
import com.google.firebase.messaging.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.*;

/**
 * Dịch vụ xử lý gửi thông báo đẩy (Push Notification) đến thiết bị người dùng
 * thông qua Firebase Cloud Messaging (FCM) và Expo Push Notification Service.
 *
 * @author baodang96
 */
@Service
public class FCMService {

    // Đối tượng ghi log cho lớp FCMService để theo dõi trạng thái gửi thông báo và lỗi phát sinh
    private static final Logger log = LoggerFactory.getLogger(FCMService.class);

    // Đối tượng cấu hình ứng dụng Firebase dùng để kết nối và gửi thông báo qua FCM (có thể null nếu chưa cấu hình)
    private final FirebaseApp firebaseApp;

    // Đối tượng chuyển đổi dữ liệu Java sang chuỗi JSON để tạo payload gửi đến Expo Push API
    private final ObjectMapper objectMapper;

    // Đối tượng HTTP Client dùng để thực hiện các yêu cầu HTTP POST đến máy chủ Expo Push Service
    private final HttpClient httpClient;

    // Dịch vụ quản lý DeviceToken để tự động vô hiệu hóa các token không còn hợp lệ (tùy chọn)
    private final DeviceTokenService deviceTokenService;

    /**
     * Khởi tạo dịch vụ FCMService tương thích ngược với 2 tham số.
     */
    public FCMService(FirebaseApp firebaseApp, ObjectMapper objectMapper) {
        this(firebaseApp, objectMapper, null);
    }

    /**
     * Khởi tạo dịch vụ FCMService với cấu hình FirebaseApp (tùy chọn), ObjectMapper và DeviceTokenService (tùy chọn).
     * Đồng thời thiết lập HttpClient với thời gian chờ kết nối tối đa là 10 giây để gọi Expo Push API.
     * Tác giả: baodang96
     *
     * @param firebaseApp        đối tượng FirebaseApp được Spring inject nếu hệ thống có cấu hình Firebase
     * @param objectMapper       đối tượng ObjectMapper dùng để tuần tự hóa dữ liệu JSON
     * @param deviceTokenService dịch vụ vô hiệu hóa các push token đã hết hạn hoặc bị gỡ cài đặt
     * @author baodang96
     */
    @Autowired
    public FCMService(@Autowired(required = false) FirebaseApp firebaseApp,
                      ObjectMapper objectMapper,
                      @Autowired(required = false) DeviceTokenService deviceTokenService) {
        this.firebaseApp = firebaseApp;
        this.objectMapper = objectMapper;
        this.deviceTokenService = deviceTokenService;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(10))
                .build();
    }

    /**
     * Kiểm tra xem tích hợp Firebase Cloud Messaging có đang được kích hoạt trong hệ thống hay không.
     * Hàm kiểm tra đối tượng firebaseApp khác null thì trả về true, ngược lại trả về false.
     * Tác giả: baodang96
     *
     * @return true nếu Firebase đã được khởi tạo và sẵn sàng sử dụng, false nếu chưa được cấu hình
     * @author baodang96
     */
    public boolean isFirebaseEnabled() {
        return firebaseApp != null;
    }

    /**
     * Gửi thông báo đẩy đến một thiết bị đơn lẻ dựa trên FCM token hoặc Expo Push token.
     * Cách hoạt động:
     * 1. Kiểm tra tính hợp lệ của token (bỏ qua nếu null, rỗng hoặc là token giả lập mock).
     * 2. Nếu token có định dạng của Expo (bắt đầu bằng ExponentPushToken hoặc ExpoPushToken), chuyển tiếp sang hàm gửi qua Expo Push API.
     * 3. Nếu là Native FCM token, kiểm tra trạng thái kích hoạt của Firebase (ghi log giả lập nếu chưa bật Firebase).
     * 4. Xây dựng đối tượng Notification, đính kèm dữ liệu bổ sung (data) và cấu hình ưu tiên cao, âm thanh, kênh thông báo cho Android.
     * 5. Gọi FirebaseMessaging để gửi bản tin và trả về kết quả thành công hay thất bại.
     * Tác giả: baodang96
     *
     * @param token mã định danh thiết bị nhận thông báo (FCM token hoặc Expo Push token)
     * @param title tiêu đề của thông báo hiển thị trên thiết bị
     * @param body  nội dung chi tiết của thông báo
     * @param data  bản đồ dữ liệu đính kèm dạng cặp khóa - giá trị để ứng dụng di động xử lý điều hướng
     * @return true nếu gửi thông báo thành công, false nếu bị bỏ qua hoặc gặp lỗi khi gửi
     * @author baodang96
     */
    public boolean sendNotification(String token, String title, String body, Map<String, String> data) {
        if (token == null || token.isBlank() || token.contains("mock")) {
            log.info("[SKIP PUSH] Token is empty or mock: {}", token);
            return false;
        }

        // Nếu là Expo Push Token (ExponentPushToken[...] hoặc ExpoPushToken[...])
        if (token.startsWith("ExponentPushToken") || token.startsWith("ExpoPushToken")) {
            return sendExpoPushNotifications(List.of(token), title, body, data) > 0;
        }

        if (!isFirebaseEnabled()) {
            log.info("[MOCK PUSH] To: {}, Title: {}, Body: {}", token, title, body);
            return false;
        }

        try {
            // Đối tượng chứa nội dung hiển thị cơ bản của thông báo gồm tiêu đề và nội dung văn bản
            Notification notification = Notification.builder()
                    .setTitle(title)
                    .setBody(body)
                    .build();

            // Bộ dựng bản tin FCM gắn với token của thiết bị nhận và thông tin hiển thị
            Message.Builder messageBuilder = Message.builder()
                    .setToken(token)
                    .setNotification(notification);

            if (data != null && !data.isEmpty()) {
                messageBuilder.putAllData(data);
            }

            String channelId = resolveChannelId(data);

            // Android specific config for sound, high priority, and lockscreen visibility
            messageBuilder.setAndroidConfig(AndroidConfig.builder()
                    .setPriority(AndroidConfig.Priority.HIGH)
                    .setNotification(AndroidNotification.builder()
                            .setChannelId(channelId)
                            .setSound("default")
                            .setDefaultVibrateTimings(true)
                            .setVisibility(AndroidNotification.Visibility.PUBLIC)
                            .build())
                    .build());

            messageBuilder.setApnsConfig(buildApnsConfig());

            // Chuỗi mã phản hồi (message ID) trả về từ máy chủ Firebase sau khi gửi thông báo thành công
            String response = FirebaseMessaging.getInstance(firebaseApp).send(messageBuilder.build());
            log.info("Sent FCM notification successfully: {}", response);
            return true;
        } catch (FirebaseMessagingException e) {
            log.error("Failed to send FCM notification to token {} (errorCode={}): {}",
                    maskToken(token), e.getMessagingErrorCode(), e.getMessage());
            if (isTerminalTokenError(e.getMessagingErrorCode())) {
                deactivateInvalidTokens(List.of(token));
            }
            return false;
        }
    }

    /**
     * Gửi thông báo đẩy đồng loạt (multicast) đến danh sách nhiều thiết bị cùng lúc,
     * hỗ trợ tự động phân loại và gửi cho cả Native FCM token lẫn Expo Push token.
     * Cách hoạt động:
     * 1. Kiểm tra danh sách đầu vào; trả về 0 ngay nếu danh sách null hoặc rỗng.
     * 2. Duyệt qua từng token để lọc bỏ các token rỗng/mock và tách thành hai nhóm: Expo Push tokens và Native FCM tokens.
     * 3. Gửi nhóm Expo tokens qua Expo Push Service và cộng dồn số lượng thành công.
     * 4. Gửi nhóm Native tokens qua Google Firebase Cloud Messaging multicast và cộng dồn số lượng thành công.
     * 5. Trả về tổng số thiết bị đã được gửi thông báo thành công.
     * Tác giả: baodang96
     *
     * @param tokens danh sách các mã token thiết bị cần nhận thông báo
     * @param title  tiêu đề của thông báo đẩy
     * @param body   nội dung văn bản của thông báo đẩy
     * @param data   dữ liệu bổ sung đính kèm theo thông báo cho phía client xử lý
     * @return tổng số lượng thông báo đã gửi thành công trên cả hai nền tảng Expo và FCM
     * @author baodang96
     */
    public int sendMulticastNotification(List<String> tokens, String title, String body, Map<String, String> data) {
        if (tokens == null || tokens.isEmpty()) {
            return 0;
        }

        // Danh sách lưu trữ các mã token thuộc hệ sinh thái Expo Push Notification
        List<String> expoTokens = new ArrayList<>();
        // Danh sách lưu trữ các mã token gốc thuộc Firebase Cloud Messaging (Native FCM)
        List<String> nativeTokens = new ArrayList<>();

        // Duyệt qua từng chuỗi token t trong danh sách đầu vào để kiểm tra hợp lệ và phân loại
        for (String t : tokens) {
            if (t == null || t.isBlank() || t.contains("mock")) continue;
            if (t.startsWith("ExponentPushToken") || t.startsWith("ExpoPushToken")) {
                expoTokens.add(t);
            } else {
                nativeTokens.add(t);
            }
        }

        // Biến đếm tổng số lượng thiết bị nhận được thông báo thành công từ tất cả kênh gửi
        int totalSuccess = 0;

        // 1. Gửi qua Expo Push Service cho các Expo tokens
        if (!expoTokens.isEmpty()) {
            totalSuccess += sendExpoPushNotifications(expoTokens, title, body, data);
        }

        // 2. Gửi qua Google Firebase Cloud Messaging cho các Native tokens
        if (!nativeTokens.isEmpty()) {
            totalSuccess += sendNativeFcmMulticast(nativeTokens, title, body, data);
        }

        return totalSuccess;
    }

    /**
     * Gửi thông báo đồng loạt (multicast) đến danh sách các Native FCM token hợp lệ thông qua Firebase SDK.
     * Cách hoạt động:
     * 1. Nếu Firebase chưa được kích hoạt, ghi log chế độ giả lập (mock) và trả về kích thước danh sách token.
     * 2. Tạo đối tượng Notification và MulticastMessage chứa toàn bộ danh sách token, dữ liệu đính kèm cùng cấu hình Android (ưu tiên cao, âm thanh, rung, hiển thị màn hình khóa).
     * 3. Gọi phương thức sendEachForMulticast của FirebaseMessaging để gửi hàng loạt và nhận BatchResponse.
     * 4. Ghi log thống kê số lượng thành công/thất bại và trả về số lượng gửi thành công (trả về 0 nếu xảy ra ngoại lệ).
     * Tác giả: baodang96
     *
     * @param validNativeTokens danh sách các Native FCM token hợp lệ đã được lọc
     * @param title             tiêu đề hiển thị của thông báo
     * @param body              nội dung chi tiết của thông báo
     * @param data              bản đồ dữ liệu tùy chỉnh gửi kèm thông báo
     * @return số lượng thiết bị gửi thành công qua FCM
     * @author baodang96
     */
    private int sendNativeFcmMulticast(List<String> validNativeTokens, String title, String body, Map<String, String> data) {
        if (!isFirebaseEnabled()) {
            log.info("[MOCK MULTICAST PUSH] To {} native tokens, Title: {}, Body: {}", validNativeTokens.size(), title, body);
            return validNativeTokens.size();
        }

        try {
            // Đối tượng thông báo hiển thị gồm tiêu đề và nội dung dùng chung cho toàn bộ người nhận
            Notification notification = Notification.builder()
                    .setTitle(title)
                    .setBody(body)
                    .build();

            // Bộ dựng bản tin đa hướng (MulticastMessage) chứa danh sách các Native FCM token và nội dung thông báo
            MulticastMessage.Builder builder = MulticastMessage.builder()
                    .addAllTokens(validNativeTokens)
                    .setNotification(notification);

            if (data != null && !data.isEmpty()) {
                builder.putAllData(data);
            }

            String channelId = resolveChannelId(data);

            builder.setAndroidConfig(AndroidConfig.builder()
                    .setPriority(AndroidConfig.Priority.HIGH)
                    .setNotification(AndroidNotification.builder()
                            .setChannelId(channelId)
                            .setSound("default")
                            .setDefaultVibrateTimings(true)
                            .setVisibility(AndroidNotification.Visibility.PUBLIC)
                            .build())
                    .build());

            builder.setApnsConfig(buildApnsConfig());

            // Kết quả phản hồi theo lô từ Firebase chứa số lượng bản tin gửi thành công và thất bại
            BatchResponse response = FirebaseMessaging.getInstance(firebaseApp).sendEachForMulticast(builder.build());
            log.info("Sent FCM multicast: {} success, {} failures across {} native tokens",
                    response.getSuccessCount(), response.getFailureCount(), validNativeTokens.size());

            if (response.getFailureCount() > 0) {
                List<SendResponse> responses = response.getResponses();
                List<String> invalidTokens = new ArrayList<>();
                for (int i = 0; i < responses.size() && i < validNativeTokens.size(); i++) {
                    SendResponse sr = responses.get(i);
                    if (!sr.isSuccessful()) {
                        FirebaseMessagingException ex = sr.getException();
                        MessagingErrorCode errorCode = ex != null ? ex.getMessagingErrorCode() : null;
                        String token = validNativeTokens.get(i);
                        log.warn("FCM delivery failed for token {} (errorCode={}): {}",
                                maskToken(token), errorCode, ex != null ? ex.getMessage() : "unknown");
                        if (isTerminalTokenError(errorCode)) {
                            invalidTokens.add(token);
                        }
                    }
                }
                deactivateInvalidTokens(invalidTokens);
            }

            return response.getSuccessCount();
        } catch (FirebaseMessagingException e) {
            log.error("Failed to send FCM multicast (errorCode={}): {}", e.getMessagingErrorCode(), e.getMessage());
            return 0;
        }
    }

    /**
     * Gửi thông báo đẩy qua dịch vụ Expo Push API dành riêng cho các thiết bị sử dụng ExponentPushToken / ExpoPushToken.
     * Cách hoạt động:
     * 1. Duyệt danh sách expoTokens để khởi tạo danh sách các bản đồ dữ liệu bản tin theo chuẩn định dạng của Expo (to, title, body, sound, priority, channelId, data).
     * 2. Chuyển đổi danh sách bản tin thành chuỗi JSON bằng ObjectMapper.
     * 3. Tạo HttpRequest POST gửi tới endpoint chính thức của Expo (https://exp.host/--/api/v2/push/send) với timeout 15 giây.
     * 4. Thực thi yêu cầu HTTP đồng bộ, ghi log mã trạng thái phản hồi và trả về số lượng token nếu HTTP status thuộc dải 2xx, ngược lại trả về 0.
     * Tác giả: baodang96
     *
     * @param expoTokens danh sách các Expo Push token cần gửi thông báo
     * @param title      tiêu đề của thông báo
     * @param body       nội dung chi tiết của thông báo
     * @param data       bản đồ dữ liệu đính kèm gửi cho ứng dụng Expo xử lý
     * @return số lượng token được gửi thành công nếu phản hồi HTTP thành công (2xx), hoặc 0 nếu thất bại
     * @author baodang96
     */
    private int sendExpoPushNotifications(List<String> expoTokens, String title, String body, Map<String, String> data) {
        try {
            String channelId = resolveChannelId(data);

            // Danh sách các đối tượng bản tin chuẩn bị chuyển đổi sang mảng JSON để gửi lên Expo Push API
            List<Map<String, Object>> messages = new ArrayList<>();
            // Duyệt qua từng mã expoToken để đóng gói cấu trúc thông báo tương ứng cho mỗi thiết bị
            for (String expoToken : expoTokens) {
                // Bản đồ lưu các trường thông tin cấu hình của một thông báo Expo đơn lẻ
                Map<String, Object> msg = new HashMap<>();
                msg.put("to", expoToken);
                msg.put("title", title);
                msg.put("body", body);
                msg.put("sound", "default");
                msg.put("priority", "high");
                msg.put("channelId", channelId);
                if (data != null && !data.isEmpty()) {
                    msg.put("data", data);
                }
                messages.add(msg);
            }

            // Chuỗi JSON biểu diễn toàn bộ danh sách thông báo sẽ đặt trong phần thân (body) của HTTP POST
            String jsonPayload = objectMapper.writeValueAsString(messages);
            // Đối tượng yêu cầu HTTP POST cấu hình header JSON, thời gian chờ 15 giây và payload gửi tới máy chủ Expo
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create("https://exp.host/--/api/v2/push/send"))
                    .header("Content-Type", "application/json")
                    .header("Accept", "application/json")
                    .timeout(Duration.ofSeconds(15))
                    .POST(HttpRequest.BodyPublishers.ofString(jsonPayload))
                    .build();

            // Đối tượng phản hồi HTTP nhận về từ máy chủ Expo Push Service dưới dạng chuỗi văn bản
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            log.info("Sent Expo Push to {} tokens. HTTP {}: {}", expoTokens.size(), response.statusCode(), response.body());
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                return 0;
            }
            return handleExpoPushResponse(expoTokens, response.body());
        } catch (Exception e) {
            log.error("Failed to send Expo Push notifications: {}", e.getMessage());
            return 0;
        }
    }

    private String resolveChannelId(Map<String, String> data) {
        if (data != null) {
            String customChannel = data.get("channelId");
            if (customChannel != null && !customChannel.isBlank()) {
                return customChannel;
            }
            if ("MESSAGE".equals(data.get("type"))) {
                return "iuh-messages-channel";
            }
        }
        return "iuh-attendance-channel";
    }

    private ApnsConfig buildApnsConfig() {
        return ApnsConfig.builder()
                .putHeader("apns-priority", "10")
                .setAps(Aps.builder()
                        .setSound("default")
                        .setContentAvailable(true)
                        .build())
                .build();
    }

    private boolean isTerminalTokenError(MessagingErrorCode errorCode) {
        return errorCode == MessagingErrorCode.UNREGISTERED || errorCode == MessagingErrorCode.INVALID_ARGUMENT;
    }

    private void deactivateInvalidTokens(List<String> tokens) {
        if (deviceTokenService != null && tokens != null && !tokens.isEmpty()) {
            deviceTokenService.deactivateTokens(tokens);
        }
    }

    private int handleExpoPushResponse(List<String> expoTokens, String responseBody) {
        if (responseBody == null || responseBody.isBlank()) {
            return expoTokens.size();
        }
        try {
            JsonNode root = objectMapper.readTree(responseBody);
            JsonNode tickets = root.path("data");
            if (!tickets.isArray()) {
                return expoTokens.size();
            }
            int okCount = 0;
            List<String> invalidTokens = new ArrayList<>();
            for (int i = 0; i < tickets.size() && i < expoTokens.size(); i++) {
                JsonNode ticket = tickets.get(i);
                String status = ticket.path("status").asText();
                if ("ok".equals(status)) {
                    okCount++;
                } else {
                    String err = ticket.path("details").path("error").asText();
                    String msg = ticket.path("message").asText();
                    String token = expoTokens.get(i);
                    log.warn("Expo Push ticket error for token {} (error={}): {}", maskToken(token), err, msg);
                    if ("DeviceNotRegistered".equals(err)) {
                        invalidTokens.add(token);
                    }
                }
            }
            deactivateInvalidTokens(invalidTokens);
            return okCount;
        } catch (Exception e) {
            log.debug("Could not parse Expo Push response tickets: {}", e.getMessage());
            return expoTokens.size();
        }
    }

    private String maskToken(String token) {
        if (token == null) {
            return "null";
        }
        return token.substring(0, Math.min(18, token.length())) + "...";
    }
}
