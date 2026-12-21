package com.athleet.core.settings.domain;

import com.athleet.core.common.persistence.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

/** A person accepted one published version. */
@Entity
@Table(name = "terms_acceptance")
public class TermsAcceptance extends BaseEntity {

    @Column(name = "organization_id", nullable = false, updatable = false)
    private UUID organizationId;

    @Column(name = "terms_version_id", nullable = false, updatable = false)
    private UUID termsVersionId;

    @Column(name = "user_id", nullable = false, updatable = false)
    private UUID userId;

    @Column(name = "accepted_at", nullable = false, updatable = false)
    private Instant acceptedAt;

    protected TermsAcceptance() {
    }

    public TermsAcceptance(UUID organizationId, UUID termsVersionId, UUID userId, Instant acceptedAt) {
        this.organizationId = organizationId;
        this.termsVersionId = termsVersionId;
        this.userId = userId;
        this.acceptedAt = acceptedAt;
    }

    public Instant getAcceptedAt() { return acceptedAt; }
}
