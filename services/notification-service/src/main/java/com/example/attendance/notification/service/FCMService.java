package com.example.attendance.notification.service;

import com.google.firebase.FirebaseApp;
import com.google.firebase.messaging.BatchResponse;
import com.google.firebase.messaging.FirebaseMessaging;
import com.google.firebase.messaging.MulticastMessage;
import com.google.firebase.messaging.Notification;
import com.google.firebase.messaging.SendResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Service
public class FCMService {

    private static final Logger log = LoggerFactory.getLogger(FCMService.class);

    private final FirebaseApp firebaseApp;
    private final DeviceTokenService deviceTokenService;

    public FCMService(
            @Autowired(required = false) FirebaseApp firebaseApp,
            DeviceTokenService deviceTokenService) {
        this.firebaseApp = firebaseApp;
        this.deviceTokenService = deviceTokenService;
    }

    public boolean isFirebaseEnabled() {
        return firebaseApp != null;
    }

    public int sendMulticastNotification(List<String> tokens, String title, String body, Map<String, String> data) {
        if (tokens == null || tokens.isEmpty()) {
            return 0;
        }
        if (firebaseApp == null) {
            log.info("[FCM MOCK] Would send '{}' to {} device(s)", title, tokens.size());
            return 0;
        }
        try {
            MulticastMessage.Builder builder = MulticastMessage.builder()
                    .addAllTokens(tokens)
                    .setNotification(Notification.builder().setTitle(title).setBody(body).build());
            if (data != null && !data.isEmpty()) {
                builder.putAllData(data);
            }
            BatchResponse response = FirebaseMessaging.getInstance(firebaseApp).sendEachForMulticast(builder.build());
            List<String> invalidTokens = new ArrayList<>();
            List<SendResponse> responses = response.getResponses();
            for (int i = 0; i < responses.size(); i++) {
                if (!responses.get(i).isSuccessful()) {
                    invalidTokens.add(tokens.get(i));
                }
            }
            if (!invalidTokens.isEmpty()) {
                deviceTokenService.deactivateTokens(invalidTokens);
            }
            return response.getSuccessCount();
        } catch (Exception ex) {
            log.error("Failed to send FCM multicast notification: {}", ex.getMessage());
            return 0;
        }
    }
}
