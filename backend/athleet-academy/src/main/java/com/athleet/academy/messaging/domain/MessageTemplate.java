package com.athleet.academy.messaging.domain;

import com.athleet.core.common.persistence.BaseEntity;
import com.athleet.core.notification.domain.MessageChannel;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;

import java.util.UUID;

@Entity
@Table(name = "message_template")
public class MessageTemplate extends BaseEntity {

    @Column(name = "organization_id", nullable = false, updatable = false)
    private UUID organizationId;

    @Column(nullable = false)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private MessageChannel channel;

    private String subject;

    @Column(nullable = false)
    private String body;

    @Column(nullable = false)
    private boolean active = true;

    @Column(name = "created_by", updatable = false)
    private UUID createdBy;

    protected MessageTemplate() {
    }

    public MessageTemplate(UUID organizationId, UUID createdBy, String name, MessageChannel channel, String subject,
                           String body) {
        this.organizationId = organizationId;
        this.createdBy = createdBy;
        this.name = name;
        this.channel = channel;
        this.subject = subject;
        this.body = body;
    }

    public void update(String name, MessageChannel channel, String subject, String body, boolean active) {
        this.name = name;
        this.channel = channel;
        this.subject = subject;
        this.body = body;
        this.active = active;
    }

    public UUID getOrganizationId() { return organizationId; }
    public UUID getCreatedBy() { return createdBy; }
    public String getName() { return name; }
    public MessageChannel getChannel() { return channel; }
    public String getSubject() { return subject; }
    public String getBody() { return body; }
    public boolean isActive() { return active; }
}
