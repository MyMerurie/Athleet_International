package com.athleet.core.settings.dto;

import com.athleet.core.settings.domain.AcademyWidget;
import com.athleet.core.settings.domain.OrgSettings;
import com.athleet.core.settings.domain.StudentWidget;
import com.athleet.core.settings.domain.Theme;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

public final class SettingsDtos {

    private SettingsDtos() {
    }

    private static final String PLAY_STORE = "^$|^https://play\\.google\\.com/store/apps/details\\?id=[A-Za-z0-9._]+(&[A-Za-z0-9=&_.-]*)?$";
    private static final String APP_STORE = "^$|^https://apps\\.apple\\.com/[^\\s<>\"']+$";

    /** The academy's switches and look. Any staff member receives it, because it shapes their screens. */
    public record SettingsView(boolean socialMediaHandles, List<AcademyWidget> academyWidgets,
                               List<StudentWidget> studentWidgets, Theme theme) {

        public static SettingsView of(OrgSettings s) {
            return new SettingsView(s.isSocialMediaHandles(), s.getAcademyWidgets(), s.getStudentWidgets(), s.getTheme());
        }
    }

    public record SocialMediaRequest(@NotNull Boolean enabled) {
    }

    public record DashboardRequest(@NotNull @Size(max = 20) List<@NotNull AcademyWidget> academyWidgets,
                                   @NotNull @Size(max = 20) List<@NotNull StudentWidget> studentWidgets) {
    }

    public record AppLinksRequest(
            @Size(max = 500) @Pattern(regexp = PLAY_STORE,
                    message = "must look like https://play.google.com/store/apps/details?id=…") String playStoreUrl,
            @Size(max = 500) @Pattern(regexp = APP_STORE,
                    message = "must look like https://apps.apple.com/…") String appStoreUrl) {
    }

    public record AppLinksResponse(String playStoreUrl, String appStoreUrl) {
    }
}
