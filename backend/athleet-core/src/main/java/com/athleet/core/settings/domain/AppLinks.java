package com.athleet.core.settings.domain;

import com.athleet.core.common.persistence.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.util.UUID;

/** Where an academy's mobile apps are downloaded (Settings > Mobile Apps). */
@Entity
@Table(name = "org_app_links")
public class AppLinks extends BaseEntity {

    @Column(name = "organization_id", nullable = false, updatable = false)
    private UUID organizationId;

    @Column(name = "play_store_url")
    private String playStoreUrl;

    @Column(name = "app_store_url")
    private String appStoreUrl;

    protected AppLinks() {
    }

    public AppLinks(UUID organizationId) {
        this.organizationId = organizationId;
    }

    public void update(String playStoreUrl, String appStoreUrl) {
        this.playStoreUrl = playStoreUrl;
        this.appStoreUrl = appStoreUrl;
    }

    public String getPlayStoreUrl() { return playStoreUrl; }
    public String getAppStoreUrl() { return appStoreUrl; }
}
