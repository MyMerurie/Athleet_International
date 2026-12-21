package com.athleet.core.settings.web;

import com.athleet.core.settings.domain.Theme;
import com.athleet.core.settings.dto.SettingsDtos.AppLinksRequest;
import com.athleet.core.settings.dto.SettingsDtos.AppLinksResponse;
import com.athleet.core.settings.dto.SettingsDtos.DashboardRequest;
import com.athleet.core.settings.dto.SettingsDtos.SettingsView;
import com.athleet.core.settings.dto.SettingsDtos.SocialMediaRequest;
import com.athleet.core.settings.service.AcademySettingsService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/orgs/{orgId}")
@Tag(name = "Academy Settings")
public class AcademySettingsController {

    private final AcademySettingsService service;

    public AcademySettingsController(AcademySettingsService service) {
        this.service = service;
    }

    @Operation(summary = "Switches, dashboard widgets and branding colours")
    @GetMapping("/settings")
    public SettingsView view(@PathVariable UUID orgId) {
        return service.view(orgId);
    }

    @Operation(summary = "Turn collection of athletes' social media handles on or off")
    @PutMapping("/settings/social-media")
    public SettingsView socialMedia(@PathVariable UUID orgId, @Valid @RequestBody SocialMediaRequest req) {
        return service.updateSocialMedia(orgId, req.enabled());
    }

    @Operation(summary = "Choose the widgets on the academy and student dashboards")
    @PutMapping("/settings/dashboard")
    public SettingsView dashboard(@PathVariable UUID orgId, @Valid @RequestBody DashboardRequest req) {
        return service.updateDashboard(orgId, req);
    }

    @Operation(summary = "Save branding colours and font; a missing value means as designed")
    @PutMapping("/settings/theme")
    public SettingsView theme(@PathVariable UUID orgId, @Valid @RequestBody Theme theme) {
        return service.updateTheme(orgId, theme);
    }

    @Operation(summary = "Return to the designed colours and font")
    @DeleteMapping("/settings/theme")
    public SettingsView resetTheme(@PathVariable UUID orgId) {
        return service.resetTheme(orgId);
    }

    @Operation(summary = "Where the mobile apps are downloaded")
    @GetMapping("/app-links")
    public AppLinksResponse appLinks(@PathVariable UUID orgId) {
        return service.appLinks(orgId);
    }

    @Operation(summary = "Save the Play Store and App Store links")
    @PutMapping("/app-links")
    public AppLinksResponse updateAppLinks(@PathVariable UUID orgId, @Valid @RequestBody AppLinksRequest req) {
        return service.updateAppLinks(orgId, req);
    }
}
