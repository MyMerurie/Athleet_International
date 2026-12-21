package com.athleet.core.settings.domain;

import com.athleet.core.common.persistence.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.util.Arrays;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

/** One row per academy that has changed something; an academy without a row has the defaults. */
@Entity
@Table(name = "org_settings")
public class OrgSettings extends BaseEntity {

    @Column(name = "organization_id", nullable = false, updatable = false)
    private UUID organizationId;

    @Column(name = "social_media_handles", nullable = false)
    private boolean socialMediaHandles;

    /** Comma-separated {@link AcademyWidget} names. */
    @Column(name = "academy_widgets", nullable = false)
    private String academyWidgets;

    /** Comma-separated {@link StudentWidget} names. */
    @Column(name = "student_widgets", nullable = false)
    private String studentWidgets;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false)
    private Theme theme = Theme.DEFAULT;

    protected OrgSettings() {
    }

    public OrgSettings(UUID organizationId) {
        this.organizationId = organizationId;
        setAcademyWidgets(Arrays.asList(AcademyWidget.values()));
        setStudentWidgets(Arrays.asList(StudentWidget.values()));
    }

    public UUID getOrganizationId() { return organizationId; }
    public boolean isSocialMediaHandles() { return socialMediaHandles; }
    public void setSocialMediaHandles(boolean socialMediaHandles) { this.socialMediaHandles = socialMediaHandles; }
    public Theme getTheme() { return theme; }
    public void setTheme(Theme theme) { this.theme = theme; }

    public List<AcademyWidget> getAcademyWidgets() {
        return Arrays.stream(academyWidgets.split(",")).filter(s -> !s.isEmpty()).map(AcademyWidget::valueOf).toList();
    }

    public List<StudentWidget> getStudentWidgets() {
        return Arrays.stream(studentWidgets.split(",")).filter(s -> !s.isEmpty()).map(StudentWidget::valueOf).toList();
    }

    /** Stored once each, in the dashboard's own order. */
    public void setAcademyWidgets(Collection<AcademyWidget> widgets) {
        this.academyWidgets = join(widgets);
    }

    public void setStudentWidgets(Collection<StudentWidget> widgets) {
        this.studentWidgets = join(widgets);
    }

    private static <E extends Enum<E>> String join(Collection<E> values) {
        return values.stream().distinct().sorted().map(Enum::name).collect(Collectors.joining(","));
    }
}
