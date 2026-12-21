package com.athleet.academy.messaging.dto;

import com.athleet.academy.messaging.domain.DeliveryStatus;
import com.athleet.academy.messaging.domain.RecipientScope;
import com.athleet.core.notification.domain.MessageChannel;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class MessagingDtos {

    private MessagingDtos() {
    }

    public record MessageTemplateRequest(
            @NotBlank @Size(max = 120) String name,
            @NotNull MessageChannel channel,
            @Size(max = 200) String subject,
            @NotBlank @Size(max = 5000) String body) {
    }

    public record MessageTemplateResponse(
            UUID id,
            String name,
            MessageChannel channel,
            String subject,
            String body,
            boolean active,
            boolean canDelete) {
    }

    public record SendMessageRequest(
            @NotNull RecipientScope recipientScope,
            UUID targetId,
            @Size(max = 200) List<UUID> studentIds,
            @Size(max = 200) List<UUID> staffUserIds,
            @NotNull MessageChannel channel,
            @Size(max = 200) String subject,
            @NotBlank @Size(max = 5000) String body) {
    }

    public record MessageCampaignResponse(
            UUID id,
            String senderName,
            RecipientScope recipientScope,
            String targetLabel,
            MessageChannel channel,
            String subject,
            String body,
            int recipientCount,
            DeliveryStatus status,
            Instant sentAt) {
    }

    public record InboxMessageResponse(
            UUID id,
            UUID campaignId,
            String senderName,
            MessageChannel channel,
            String subject,
            String body,
            DeliveryStatus deliveryStatus,
            Instant sentAt,
            Instant readAt) {
    }

    public record UnreadCountResponse(long unreadCount) {
    }
}
