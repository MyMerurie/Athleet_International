package com.athleet.core.settings.domain;

import com.athleet.core.common.persistence.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

/** An academy's Terms &amp; Conditions: at most one draft being written, and the published versions, which never change. */
@Entity
@Table(name = "terms_version")
public class TermsVersion extends BaseEntity {

    @Column(name = "organization_id", nullable = false, updatable = false)
    private UUID organizationId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private TermsStatus status = TermsStatus.DRAFT;

    @Column(name = "version_no")
    private Integer versionNo;

    @Column(nullable = false)
    private String body;

    @Column(name = "published_at")
    private Instant publishedAt;

    @Column(name = "published_by")
    private UUID publishedBy;

    protected TermsVersion() {
    }

    public TermsVersion(UUID organizationId, String body) {
        this.organizationId = organizationId;
        this.body = body;
    }

    public void edit(String text) {
        requireDraft();
        this.body = text;
    }

    public void publish(int number, UUID by, Instant at) {
        requireDraft();
        this.status = TermsStatus.PUBLISHED;
        this.versionNo = number;
        this.publishedBy = by;
        this.publishedAt = at;
    }

    private void requireDraft() {
        if (status != TermsStatus.DRAFT) {
            throw new IllegalStateException("A published version never changes.");
        }
    }

    public UUID getOrganizationId() { return organizationId; }
    public TermsStatus getStatus() { return status; }
    public Integer getVersionNo() { return versionNo; }
    public String getBody() { return body; }
    public Instant getPublishedAt() { return publishedAt; }
    public UUID getPublishedBy() { return publishedBy; }
}
