package com.athleet.core.settings.service;

import com.athleet.core.audit.service.AuditService;
import com.athleet.core.common.error.BusinessRuleException;
import com.athleet.core.common.error.ConflictException;
import com.athleet.core.common.error.NotFoundException;
import com.athleet.core.common.paging.PageResponse;
import com.athleet.core.common.paging.Pages;
import com.athleet.core.iam.domain.AccessLevel;
import com.athleet.core.iam.domain.AppModule;
import com.athleet.core.iam.domain.AppUser;
import com.athleet.core.iam.repository.AppUserRepository;
import com.athleet.core.iam.service.AccessService;
import com.athleet.core.iam.service.OrgAccess;
import com.athleet.core.settings.domain.TermsAcceptance;
import com.athleet.core.settings.domain.TermsStatus;
import com.athleet.core.settings.domain.TermsVersion;
import com.athleet.core.settings.dto.TermsDtos.Acceptance;
import com.athleet.core.settings.dto.TermsDtos.Current;
import com.athleet.core.settings.dto.TermsDtos.Draft;
import com.athleet.core.settings.dto.TermsDtos.DraftRequest;
import com.athleet.core.settings.dto.TermsDtos.Overview;
import com.athleet.core.settings.dto.TermsDtos.Version;
import com.athleet.core.settings.dto.TermsDtos.VersionSummary;
import com.athleet.core.settings.repository.TermsAcceptanceRepository;
import com.athleet.core.settings.repository.TermsVersionRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Terms &amp; Conditions: one draft, then numbered published versions that never change. The highest number is in
 * force, and each person accepts it for themself.
 */
@Service
public class TermsService {

    private static final String ENTITY = "TERMS";
    private static final String CHANGED = "The draft was changed by someone else. Reload and try again.";

    private final AccessService access;
    private final TermsVersionRepository versions;
    private final TermsAcceptanceRepository acceptances;
    private final AppUserRepository users;
    private final AuditService audit;

    public TermsService(AccessService access, TermsVersionRepository versions, TermsAcceptanceRepository acceptances,
                        AppUserRepository users, AuditService audit) {
        this.access = access;
        this.versions = versions;
        this.acceptances = acceptances;
        this.users = users;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    public Overview overview(UUID orgId) {
        access.require(orgId, AppModule.SETTINGS, AccessLevel.VIEW);
        List<TermsVersion> published = versions.findByOrganizationIdAndStatusOrderByVersionNoDesc(orgId, TermsStatus.PUBLISHED);
        Map<UUID, String> publishers = users
                .findByIdIn(published.stream().map(TermsVersion::getPublishedBy).filter(Objects::nonNull).distinct().toList())
                .stream().collect(Collectors.toMap(AppUser::getId, AppUser::fullName));
        Map<UUID, Long> accepted = acceptances.countByVersion(orgId).stream().collect(Collectors.toMap(
                TermsAcceptanceRepository.VersionCount::getVersionId, TermsAcceptanceRepository.VersionCount::getTotal));
        Draft draft = versions.findByOrganizationIdAndStatus(orgId, TermsStatus.DRAFT).map(TermsService::draft).orElse(null);
        return new Overview(draft, published.stream()
                .map(v -> new VersionSummary(v.getId(), v.getVersionNo(), v.getPublishedAt(),
                        publishers.get(v.getPublishedBy()), accepted.getOrDefault(v.getId(), 0L)))
                .toList());
    }

    @Transactional(readOnly = true)
    public Version version(UUID orgId, UUID versionId) {
        access.require(orgId, AppModule.SETTINGS, AccessLevel.VIEW);
        TermsVersion v = published(orgId, versionId);
        return new Version(v.getId(), v.getVersionNo(), v.getBody(), v.getPublishedAt());
    }

    /** Names people across the whole academy, so class-level roles are refused. */
    @Transactional(readOnly = true)
    public PageResponse<Acceptance> acceptances(UUID orgId, UUID versionId, int page, int size) {
        access.requireAcademyWide(orgId, AppModule.SETTINGS, AccessLevel.VIEW,
                "Only head-office staff can see who accepted the terms.");
        TermsVersion v = published(orgId, versionId);
        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), Pages.MAX_SIZE));
        return PageResponse.of(acceptances.findAcceptances(v.getId(), pageable), row -> new Acceptance(
                row.getLastName() == null || row.getLastName().isBlank()
                        ? row.getFirstName() : row.getFirstName() + " " + row.getLastName(),
                row.getEmail(), row.getAcceptedAt()));
    }

    @Transactional
    public Draft saveDraft(UUID orgId, DraftRequest req) {
        OrgAccess a = AcademySettingsService.requireChange(access, orgId);
        TermsVersion draft = versions.findByOrganizationIdAndStatus(orgId, TermsStatus.DRAFT).orElse(null);
        if (!Objects.equals(draft == null ? null : draft.getVersion(), req.version())) {
            throw new ConflictException(CHANGED);
        }
        if (draft == null) {
            draft = new TermsVersion(orgId, req.body().strip());
        } else {
            draft.edit(req.body().strip());
        }
        draft = versions.saveAndFlush(draft);
        audit.record(orgId, a.userId(), ENTITY, draft.getId(), "DRAFT_SAVE", null);
        return draft(draft);
    }

    @Transactional
    public void deleteDraft(UUID orgId) {
        OrgAccess a = AcademySettingsService.requireChange(access, orgId);
        TermsVersion draft = draftOf(orgId);
        versions.delete(draft);
        audit.record(orgId, a.userId(), ENTITY, draft.getId(), "DRAFT_DELETE", null);
    }

    @Transactional
    public Version publish(UUID orgId, long draftVersion) {
        OrgAccess a = AcademySettingsService.requireChange(access, orgId);
        TermsVersion draft = draftOf(orgId);
        if (draft.getVersion() != draftVersion) {
            throw new ConflictException(CHANGED);
        }
        int number = versions.findFirstByOrganizationIdAndStatusOrderByVersionNoDesc(orgId, TermsStatus.PUBLISHED)
                .map(v -> v.getVersionNo() + 1).orElse(1);
        draft.publish(number, a.userId(), Instant.now());
        versions.saveAndFlush(draft);
        audit.record(orgId, a.userId(), ENTITY, draft.getId(), "PUBLISH", "version " + number);
        return new Version(draft.getId(), number, draft.getBody(), draft.getPublishedAt());
    }

    @Transactional(readOnly = true)
    public Current current(UUID orgId) {
        UUID userId = access.requireMember(orgId);
        TermsVersion v = inForce(orgId);
        return current(v, acceptances.findByTermsVersionIdAndUserId(v.getId(), userId)
                .map(TermsAcceptance::getAcceptedAt).orElse(null));
    }

    /** Idempotent: accepting again keeps the first date. */
    @Transactional
    public Current accept(UUID orgId, UUID versionId) {
        UUID userId = access.requireMember(orgId);
        TermsVersion v = inForce(orgId);
        if (!v.getId().equals(versionId)) {
            throw new BusinessRuleException("NOT_CURRENT", "These terms are no longer current. Read the latest version.");
        }
        TermsAcceptance acceptance = acceptances.findByTermsVersionIdAndUserId(v.getId(), userId).orElse(null);
        if (acceptance == null) {
            acceptance = acceptances.save(new TermsAcceptance(orgId, v.getId(), userId, Instant.now()));
            audit.record(orgId, userId, ENTITY, v.getId(), "ACCEPT", "version " + v.getVersionNo());
        }
        return current(v, acceptance.getAcceptedAt());
    }

    private TermsVersion draftOf(UUID orgId) {
        return versions.findByOrganizationIdAndStatus(orgId, TermsStatus.DRAFT)
                .orElseThrow(() -> new NotFoundException("There is no draft."));
    }

    private TermsVersion published(UUID orgId, UUID versionId) {
        return versions.findByIdAndOrganizationIdAndStatus(versionId, orgId, TermsStatus.PUBLISHED)
                .orElseThrow(() -> new NotFoundException("Version not found."));
    }

    private TermsVersion inForce(UUID orgId) {
        return versions.findFirstByOrganizationIdAndStatusOrderByVersionNoDesc(orgId, TermsStatus.PUBLISHED)
                .orElseThrow(() -> new NotFoundException("No terms have been published."));
    }

    private static Draft draft(TermsVersion v) {
        return new Draft(v.getBody(), v.getVersion(), v.getUpdatedAt());
    }

    private static Current current(TermsVersion v, Instant acceptedAt) {
        return new Current(v.getId(), v.getVersionNo(), v.getBody(), v.getPublishedAt(), acceptedAt);
    }
}
