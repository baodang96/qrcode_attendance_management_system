package com.example.attendance.service;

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

@Service
public class FCMService {

    private static final Logger log = LoggerFactory.getLogger(FCMService.class);

    private final FirebaseApp firebaseApp;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    public FCMService(@Autowired(required = false) FirebaseApp firebaseApp, ObjectMapper objectMapper) {
        this.firebaseApp = firebaseApp;
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(10))
                .build();
    }

    public boolean isFirebaseEnabled() {
        return firebaseApp != null;
    }

    /**
     * Gửi notification đến 1 FCM token hoặc Expo push token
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
            Notification notification = Notification.builder()
                    .setTitle(title)
                    .setBody(body)
                    .build();

            Message.Builder messageBuilder = Message.builder()
                    .setToken(token)
                    .setNotification(notification);

            if (data != null && !data.isEmpty()) {
                messageBuilder.putAllData(data);
            }

            // Android specific config for sound, high priority, and lockscreen visibility
            messageBuilder.setAndroidConfig(AndroidConfig.builder()
                    .setPriority(AndroidConfig.Priority.HIGH)
                    .setNotification(AndroidNotification.builder()
                            .setChannelId("iuh-attendance-channel")
                            .setSound("default")
                            .setDefaultVibrateTimings(true)
                            .setVisibility(AndroidNotification.Visibility.PUBLIC)
                            .build())
                    .build());

            String response = FirebaseMessaging.getInstance(firebaseApp).send(messageBuilder.build());
            log.info("Sent FCM notification successfully: {}", response);
            return true;
        } catch (FirebaseMessagingException e) {
            log.error("Failed to send FCM notification to token {}: {}", token, e.getMessage());
            return false;
        }
    }

    /**
     * Gửi notification đến danh sách nhiều tokens (hỗ trợ cả Native FCM và Expo Push Token)
     */
    public int sendMulticastNotification(List<String> tokens, String title, String body, Map<String, String> data) {
        if (tokens == null || tokens.isEmpty()) {
            return 0;
        }

        List<String> expoTokens = new ArrayList<>();
        List<String> nativeTokens = new ArrayList<>();

        for (String t : tokens) {
            if (t == null || t.isBlank() || t.contains("mock")) continue;
            if (t.startsWith("ExponentPushToken") || t.startsWith("ExpoPushToken")) {
                expoTokens.add(t);
            } else {
                nativeTokens.add(t);
            }
        }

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

    private int sendNativeFcmMulticast(List<String> validNativeTokens, String title, String body, Map<String, String> data) {
        if (!isFirebaseEnabled()) {
            log.info("[MOCK MULTICAST PUSH] To {} native tokens, Title: {}, Body: {}", validNativeTokens.size(), title, body);
            return validNativeTokens.size();
        }

        try {
            Notification notification = Notification.builder()
                    .setTitle(title)
                    .setBody(body)
                    .build();

            MulticastMessage.Builder builder = MulticastMessage.builder()
                    .addAllTokens(validNativeTokens)
                    .setNotification(notification);

            if (data != null && !data.isEmpty()) {
                builder.putAllData(data);
            }

            builder.setAndroidConfig(AndroidConfig.builder()
                    .setPriority(AndroidConfig.Priority.HIGH)
                    .setNotification(AndroidNotification.builder()
                            .setChannelId("iuh-attendance-channel")
                            .setSound("default")
                            .setDefaultVibrateTimings(true)
                            .setVisibility(AndroidNotification.Visibility.PUBLIC)
                            .build())
                    .build());

            BatchResponse response = FirebaseMessaging.getInstance(firebaseApp).sendEachForMulticast(builder.build());
            log.info("Sent FCM multicast: {} success, {} failures across {} native tokens",
                    response.getSuccessCount(), response.getFailureCount(), validNativeTokens.size());
            return response.getSuccessCount();
        } catch (FirebaseMessagingException e) {
            log.error("Failed to send FCM multicast: {}", e.getMessage());
            return 0;
        }
    }

    /**
     * Gửi notification qua Expo Push API (dành cho ExponentPushToken)
     */
    private int sendExpoPushNotifications(List<String> expoTokens, String title, String body, Map<String, String> data) {
        try {
            List<Map<String, Object>> messages = new ArrayList<>();
            for (String expoToken : expoTokens) {
                Map<String, Object> msg = new HashMap<>();
                msg.put("to", expoToken);
                msg.put("title", title);
                msg.put("body", body);
                msg.put("sound", "default");
                msg.put("priority", "high");
                msg.put("channelId", "iuh-attendance-channel");
                if (data != null && !data.isEmpty()) {
                    msg.put("data", data);
                }
                messages.add(msg);
            }

            String jsonPayload = objectMapper.writeValueAsString(messages);
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create("https://exp.host/--/api/v2/push/send"))
                    .header("Content-Type", "application/json")
                    .header("Accept", "application/json")
                    .timeout(Duration.ofSeconds(15))
                    .POST(HttpRequest.BodyPublishers.ofString(jsonPayload))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            log.info("Sent Expo Push to {} tokens. HTTP {}: {}", expoTokens.size(), response.statusCode(), response.body());
            return (response.statusCode() >= 200 && response.statusCode() < 300) ? expoTokens.size() : 0;
        } catch (Exception e) {
            log.error("Failed to send Expo Push notifications: {}", e.getMessage());
            return 0;
        }
    }
}
