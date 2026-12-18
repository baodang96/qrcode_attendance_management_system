package com.example.attendance.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import org.springframework.amqp.core.*;
import org.springframework.amqp.rabbit.config.RetryInterceptorBuilder;
import org.springframework.amqp.rabbit.config.SimpleRabbitListenerContainerFactory;
import org.springframework.amqp.rabbit.connection.ConnectionFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.amqp.rabbit.retry.RejectAndDontRequeueRecoverer;
import org.springframework.amqp.support.converter.Jackson2JsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.retry.interceptor.RetryOperationsInterceptor;

/**
 * Cấu hình topology RabbitMQ cho hệ thống điểm danh QR:
 * - Main Topic Exchange: {@code attendance.events.exchange}
 * - Dead Letter Exchange (DLX): {@code attendance.dlx.exchange}
 * - Queue 1: {@code attendance.recorded.queue} -> xử lý bất đồng bộ AI chấm gian lận + tính lại điểm chuyên cần + xóa cache báo cáo
 * - Queue 2: {@code notification.push.queue} -> gửi FCM/Expo Push Notification hàng loạt kèm cơ chế Retry (exponential backoff) & DLQ
 */
@Configuration
@ConditionalOnProperty(name = "app.rabbitmq.enabled", havingValue = "true", matchIfMissing = true)
public class RabbitMqConfig {

    public static final String EVENTS_EXCHANGE = "attendance.events.exchange";
    public static final String DLX_EXCHANGE = "attendance.dlx.exchange";

    public static final String ATTENDANCE_RECORDED_QUEUE = "attendance.recorded.queue";
    public static final String ATTENDANCE_RECORDED_ROUTING_KEY = "attendance.recorded";
    public static final String ATTENDANCE_RECORDED_DLQ = "attendance.recorded.dlq";
    public static final String ATTENDANCE_RECORDED_DLQ_ROUTING_KEY = "attendance.recorded.dlq";

    public static final String NOTIFICATION_PUSH_QUEUE = "notification.push.queue";
    public static final String NOTIFICATION_PUSH_ROUTING_KEY = "notification.push";
    public static final String NOTIFICATION_PUSH_DLQ = "notification.push.dlq";
    public static final String NOTIFICATION_PUSH_DLQ_ROUTING_KEY = "notification.push.dlq";

    @Bean
    public TopicExchange attendanceEventsExchange() {
        return ExchangeBuilder.topicExchange(EVENTS_EXCHANGE).durable(true).build();
    }

    @Bean
    public DirectExchange attendanceDlxExchange() {
        return ExchangeBuilder.directExchange(DLX_EXCHANGE).durable(true).build();
    }

    // --- Attendance Recorded Queue + DLQ ---

    @Bean
    public Queue attendanceRecordedQueue() {
        return QueueBuilder.durable(ATTENDANCE_RECORDED_QUEUE)
                .withArgument("x-dead-letter-exchange", DLX_EXCHANGE)
                .withArgument("x-dead-letter-routing-key", ATTENDANCE_RECORDED_DLQ_ROUTING_KEY)
                .build();
    }

    @Bean
    public Queue attendanceRecordedDlq() {
        return QueueBuilder.durable(ATTENDANCE_RECORDED_DLQ).build();
    }

    @Bean
    public Binding attendanceRecordedBinding(Queue attendanceRecordedQueue, TopicExchange attendanceEventsExchange) {
        return BindingBuilder.bind(attendanceRecordedQueue)
                .to(attendanceEventsExchange)
                .with(ATTENDANCE_RECORDED_ROUTING_KEY);
    }

    @Bean
    public Binding attendanceRecordedDlqBinding(Queue attendanceRecordedDlq, DirectExchange attendanceDlxExchange) {
        return BindingBuilder.bind(attendanceRecordedDlq)
                .to(attendanceDlxExchange)
                .with(ATTENDANCE_RECORDED_DLQ_ROUTING_KEY);
    }

    // --- Notification Push Queue + DLQ ---

    @Bean
    public Queue notificationPushQueue() {
        return QueueBuilder.durable(NOTIFICATION_PUSH_QUEUE)
                .withArgument("x-dead-letter-exchange", DLX_EXCHANGE)
                .withArgument("x-dead-letter-routing-key", NOTIFICATION_PUSH_DLQ_ROUTING_KEY)
                .build();
    }

    @Bean
    public Queue notificationPushDlq() {
        return QueueBuilder.durable(NOTIFICATION_PUSH_DLQ).build();
    }

    @Bean
    public Binding notificationPushBinding(Queue notificationPushQueue, TopicExchange attendanceEventsExchange) {
        return BindingBuilder.bind(notificationPushQueue)
                .to(attendanceEventsExchange)
                .with(NOTIFICATION_PUSH_ROUTING_KEY);
    }

    @Bean
    public Binding notificationPushDlqBinding(Queue notificationPushDlq, DirectExchange attendanceDlxExchange) {
        return BindingBuilder.bind(notificationPushDlq)
                .to(attendanceDlxExchange)
                .with(NOTIFICATION_PUSH_DLQ_ROUTING_KEY);
    }

    // --- JSON Converter & Retry Interceptor (Route to DLQ after max attempts) ---

    @Bean
    public MessageConverter rabbitJsonMessageConverter() {
        ObjectMapper mapper = new ObjectMapper();
        mapper.registerModule(new JavaTimeModule());
        mapper.disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);
        return new Jackson2JsonMessageConverter(mapper);
    }

    @Bean
    public RabbitTemplate rabbitTemplate(ConnectionFactory connectionFactory, MessageConverter rabbitJsonMessageConverter) {
        RabbitTemplate template = new RabbitTemplate(connectionFactory);
        template.setMessageConverter(rabbitJsonMessageConverter);
        return template;
    }

    @Bean
    public RetryOperationsInterceptor rabbitRetryInterceptor(
            @Value("${app.rabbitmq.retry.max-attempts:3}") int maxAttempts,
            @Value("${app.rabbitmq.retry.initial-interval-ms:2000}") long initialIntervalMs,
            @Value("${app.rabbitmq.retry.multiplier:2.0}") double multiplier,
            @Value("${app.rabbitmq.retry.max-interval-ms:10000}") long maxIntervalMs) {
        return RetryInterceptorBuilder.stateless()
                .maxAttempts(Math.max(1, maxAttempts))
                .backOffOptions(initialIntervalMs, multiplier, maxIntervalMs)
                .recoverer(new RejectAndDontRequeueRecoverer())
                .build();
    }

    @Bean
    public SimpleRabbitListenerContainerFactory rabbitListenerContainerFactory(
            ConnectionFactory connectionFactory,
            MessageConverter rabbitJsonMessageConverter,
            RetryOperationsInterceptor rabbitRetryInterceptor) {
        SimpleRabbitListenerContainerFactory factory = new SimpleRabbitListenerContainerFactory();
        factory.setConnectionFactory(connectionFactory);
        factory.setMessageConverter(rabbitJsonMessageConverter);
        factory.setDefaultRequeueRejected(false);
        factory.setAdviceChain(rabbitRetryInterceptor);
        return factory;
    }
}
