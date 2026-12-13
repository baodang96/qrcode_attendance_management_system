package com.example.attendance.messaging;

import org.springframework.amqp.core.*;
import org.springframework.amqp.support.converter.Jackson2JsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
@ConditionalOnProperty(name = "app.microservices.notification-mq.enabled", havingValue = "true")
public class CoreRabbitConfig {

    public static final String EVENTS_EXCHANGE = "attendance.events";
    public static final String ROUTING_KEY_NOTIFICATION_SEND = "notification.send";
    public static final String ROUTING_KEY_NOTIFICATION_CREATED = "notification.created";
    public static final String QUEUE_CORE_WS_NOTIFICATION = "core.ws.notification.queue";

    @Bean
    public TopicExchange attendanceEventsExchange() {
        return ExchangeBuilder.topicExchange(EVENTS_EXCHANGE).durable(true).build();
    }

    @Bean
    public Queue coreWsNotificationQueue() {
        return QueueBuilder.durable(QUEUE_CORE_WS_NOTIFICATION).build();
    }

    @Bean
    public Binding coreWsNotificationBinding(Queue coreWsNotificationQueue, TopicExchange attendanceEventsExchange) {
        return BindingBuilder.bind(coreWsNotificationQueue)
                .to(attendanceEventsExchange)
                .with(ROUTING_KEY_NOTIFICATION_CREATED);
    }

    @Bean
    public MessageConverter coreJackson2JsonMessageConverter() {
        return new Jackson2JsonMessageConverter();
    }
}
