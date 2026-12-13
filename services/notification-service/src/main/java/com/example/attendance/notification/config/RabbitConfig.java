package com.example.attendance.notification.config;

import com.example.attendance.common.event.MessagingConstants;
import org.springframework.amqp.core.*;
import org.springframework.amqp.support.converter.Jackson2JsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class RabbitConfig {

    @Bean
    public TopicExchange eventsExchange() {
        return ExchangeBuilder.topicExchange(MessagingConstants.EVENTS_EXCHANGE).durable(true).build();
    }

    @Bean
    public DirectExchange dlxExchange() {
        return ExchangeBuilder.directExchange(MessagingConstants.DLX_EXCHANGE).durable(true).build();
    }

    @Bean
    public Queue notificationSendQueue() {
        return QueueBuilder.durable(MessagingConstants.QUEUE_NOTIFICATION_SEND)
                .withArgument("x-dead-letter-exchange", MessagingConstants.DLX_EXCHANGE)
                .withArgument("x-dead-letter-routing-key", MessagingConstants.QUEUE_NOTIFICATION_SEND_DLQ)
                .build();
    }

    @Bean
    public Queue notificationSendDlq() {
        return QueueBuilder.durable(MessagingConstants.QUEUE_NOTIFICATION_SEND_DLQ).build();
    }

    @Bean
    public Queue coreWsNotificationQueue() {
        return QueueBuilder.durable(MessagingConstants.QUEUE_CORE_WS_NOTIFICATION).build();
    }

    @Bean
    public Binding notificationSendBinding(Queue notificationSendQueue, TopicExchange eventsExchange) {
        return BindingBuilder.bind(notificationSendQueue)
                .to(eventsExchange)
                .with(MessagingConstants.ROUTING_KEY_NOTIFICATION_SEND);
    }

    @Bean
    public Binding notificationSendDlqBinding(Queue notificationSendDlq, DirectExchange dlxExchange) {
        return BindingBuilder.bind(notificationSendDlq)
                .to(dlxExchange)
                .with(MessagingConstants.QUEUE_NOTIFICATION_SEND_DLQ);
    }

    @Bean
    public Binding coreWsNotificationBinding(Queue coreWsNotificationQueue, TopicExchange eventsExchange) {
        return BindingBuilder.bind(coreWsNotificationQueue)
                .to(eventsExchange)
                .with(MessagingConstants.ROUTING_KEY_NOTIFICATION_CREATED);
    }

    @Bean
    public MessageConverter jackson2JsonMessageConverter() {
        return new Jackson2JsonMessageConverter();
    }
}
