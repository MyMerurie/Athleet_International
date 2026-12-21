package com.athleet.core.settings.service;

import com.athleet.core.audit.service.AuditService;
import com.athleet.core.iam.domain.AccessLevel;
import com.athleet.core.iam.domain.AppModule;
import com.athleet.core.iam.service.AccessService;
import com.athleet.core.iam.service.OrgAccess;
import com.athleet.core.settings.domain.AppLinks;
import com.athleet.core.settings.domain.OrgSettings;
import com.athleet.core.settings.domain.Theme;
import com.athleet.core.settings.dto.SettingsDtos.AppLinksRequest;
import com.athleet.core.settings.dto.SettingsDtos.AppLinksResponse;
import com.athleet.core.settings.dto.SettingsDtos.DashboardRequest;
import com.athleet.core.settings.dto.SettingsDtos.SettingsView;
import com.athleet.core.settings.repository.AppLinksRepository;
import com.athleet.core.settings.repository.OrgSettingsRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;
import java.util.function.Consumer;

/**
 * Academy-wide switches, look and app links. Changing any of them needs SETTINGS MANAGE and a head-office role.
 */
@Service
public class AcademySettingsService {

    private static final String ENTITY = "ACADEMY_SETTINGS";

    private final AccessService access;
    private final OrgSettingsRepository settings;
    private final AppLinksRepository appLinks;
    private final AuditService audit;

    public AcademySettingsService(AccessService access, OrgSettingsRepository settings, AppLinksRepository appLinks,
                                  AuditService audit) {
        this.access = access;
        this.settings = settings;
        this.appLinks = appLinks;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    public SettingsView view(UUID orgId) {
        access.require(orgId, AppModule.SETTINGS, AccessLevel.VIEW);
        return current(orgId);
    }

    /** The values in force, for other services. Callers must already have checked that the user may open the academy. */
    @Transactional(readOnly = true)
    public SettingsView current(UUID orgId) {
        return SettingsView.of(settings.findByOrganizationId(orgId).orElseGet(() -> new OrgSettings(orgId)));
    }

    @Transactional
    public SettingsView updateSocialMedia(UUID orgId, boolean enabled) {
        return change(orgId, "SOCIAL_MEDIA", s -> s.setSocialMediaHandles(enabled));
    }

    @Transactional
    public SettingsView updateDashboard(UUID orgId, DashboardRequest req) {
        return change(orgId, "DASHBOARD", s -> {
            s.setAcademyWidgets(req.academyWidgets());
            s.setStudentWidgets(req.studentWidgets());
        });
    }

    @Transactional
    public SettingsView updateTheme(UUID orgId, Theme theme) {
        return change(orgId, "THEME", s -> s.setTheme(theme));
    }

    @Transactional
    public SettingsView resetTheme(UUID orgId) {
        return change(orgId, "THEME_RESET", s -> s.setTheme(Theme.DEFAULT));
    }

    /** Everyone who belongs to the academy, apps included, may read where to download them. */
    @Transactional(readOnly = true)
    public AppLinksResponse appLinks(UUID orgId) {
        access.requireMember(orgId);
        return appLinks.findByOrganizationId(orgId).map(AcademySettingsService::response)
                .orElseGet(() -> new AppLinksResponse(null, null));
    }

    @Transactional
    public AppLinksResponse updateAppLinks(UUID orgId, AppLinksRequest req) {
        OrgAccess a = requireChange(access, orgId);
        AppLinks links = appLinks.findByOrganizationId(orgId).orElseGet(() -> new AppLinks(orgId));
        links.update(blankToNull(req.playStoreUrl()), blankToNull(req.appStoreUrl()));
        appLinks.save(links);
        audit.record(orgId, a.userId(), "APP_LINKS", links.getId(), "UPDATE", null);
        return response(links);
    }

    static OrgAccess requireChange(AccessService access, UUID orgId) {
        return access.requireAcademyWide(orgId, AppModule.SETTINGS, AccessLevel.MANAGE,
                "Only head-office staff can change academy settings.");
    }

    private SettingsView change(UUID orgId, String action, Consumer<OrgSettings> edit) {
        OrgAccess a = requireChange(access, orgId);
        OrgSettings row = settings.findByOrganizationId(orgId).orElseGet(() -> new OrgSettings(orgId));
        edit.accept(row);
        settings.save(row);
        audit.record(orgId, a.userId(), ENTITY, row.getId(), action, null);
        return SettingsView.of(row);
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s;
    }

    private static AppLinksResponse response(AppLinks l) {
        return new AppLinksResponse(l.getPlayStoreUrl(), l.getAppStoreUrl());
    }
}
