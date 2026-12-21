package com.athleet.academy.drill.service;

import com.athleet.academy.common.Text;
import com.athleet.academy.drill.domain.ActivityCategory;
import com.athleet.academy.drill.domain.CoachingDrill;
import com.athleet.academy.drill.domain.DrillStatus;
import com.athleet.academy.drill.dto.DrillDtos.DrillDetail;
import com.athleet.academy.drill.dto.DrillDtos.DrillMedia;
import com.athleet.academy.drill.dto.DrillDtos.DrillRequest;
import com.athleet.academy.drill.dto.DrillDtos.DrillSummary;
import com.athleet.academy.drill.repository.ActivityCategoryRepository;
import com.athleet.academy.drill.repository.CoachingDrillRepository;
import com.athleet.academy.lessonplan.repository.LessonPlanRepository;
import com.athleet.core.audit.service.AuditService;
import com.athleet.core.common.error.BusinessRuleException;
import com.athleet.core.common.error.ConflictException;
import com.athleet.core.common.error.ForbiddenException;
import com.athleet.core.common.error.NotFoundException;
import com.athleet.core.common.paging.PageResponse;
import com.athleet.core.common.paging.Pages;
import com.athleet.core.iam.domain.AccessLevel;
import com.athleet.core.iam.domain.AppModule;
import com.athleet.core.iam.service.AccessService;
import com.athleet.core.iam.service.OrgAccess;
import com.athleet.core.storage.domain.FilePurpose;
import com.athleet.core.storage.service.FileService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

/**
 * The academy's drill library. Drills are academy-wide, so anyone with COACHING_DRILLS access can read them but only
 * head office can change them.
 */
@Service
public class DrillService {

    private static final List<UUID> NO_CATEGORY = List.of(new UUID(0, 0));

    private final AccessService access;
    private final CoachingDrillRepository drills;
    private final ActivityCategoryRepository categories;
    private final LessonPlanRepository lessonPlans;
    private final FileService files;
    private final AuditService audit;

    public DrillService(AccessService access, CoachingDrillRepository drills, ActivityCategoryRepository categories,
                        LessonPlanRepository lessonPlans, FileService files, AuditService audit) {
        this.access = access;
        this.drills = drills;
        this.categories = categories;
        this.lessonPlans = lessonPlans;
        this.files = files;
        this.audit = audit;
    }

    /** @param categoryId also matches drills filed under its sub-categories */
    @Transactional(readOnly = true)
    public PageResponse<DrillSummary> list(UUID orgId, DrillStatus status, UUID categoryId, String search,
                                           int page, int size) {
        requireView(orgId);
        CategoryTree tree = tree(orgId);
        List<UUID> within = NO_CATEGORY;
        if (categoryId != null) {
            tree.find(categoryId).orElseThrow(() -> new NotFoundException("Category not found."));
            within = tree.withDescendants(categoryId);
        }
        Page<CoachingDrill> found = drills.search(orgId, status, categoryId == null, within, Text.likePattern(search),
                Pages.of(page, size, null, Map.of(), Sort.unsorted()));
        return PageResponse.of(found, d -> summary(d, tree));
    }

    @Transactional(readOnly = true)
    public DrillDetail get(UUID orgId, UUID drillId) {
        requireView(orgId);
        return detail(load(orgId, drillId), tree(orgId));
    }

    @Transactional
    public DrillDetail create(UUID orgId, DrillRequest r) {
        OrgAccess a = requireChange(orgId);
        String name = Text.clean(r.name());
        if (drills.existsByOrganizationIdAndNameIgnoreCase(orgId, name)) {
            throw duplicate();
        }
        CoachingDrill d = new CoachingDrill(orgId, a.userId());
        CategoryTree tree = tree(orgId);
        apply(d, r, name, tree, a.userId());
        d = drills.saveAndFlush(d);
        audit.record(orgId, a.userId(), "COACHING_DRILL", d.getId(), "CREATE", null);
        return detail(d, tree);
    }

    @Transactional
    public DrillDetail update(UUID orgId, UUID drillId, DrillRequest r) {
        OrgAccess a = requireChange(orgId);
        CoachingDrill d = load(orgId, drillId);
        String name = Text.clean(r.name());
        if (drills.existsByOrganizationIdAndNameIgnoreCaseAndIdNot(orgId, name, drillId)) {
            throw duplicate();
        }
        CategoryTree tree = tree(orgId);
        apply(d, r, name, tree, a.userId());
        drills.flush();
        audit.record(orgId, a.userId(), "COACHING_DRILL", drillId, "UPDATE", "status=" + r.status());
        return detail(d, tree);
    }

    @Transactional
    public void delete(UUID orgId, UUID drillId) {
        OrgAccess a = requireChange(orgId);
        CoachingDrill d = load(orgId, drillId);
        if (lessonPlans.usesDrill(drillId)) {
            throw new BusinessRuleException("DRILL_IN_USE",
                    "This drill is used in a lesson plan. Set it to Inactive instead.");
        }
        drills.delete(d);
        audit.record(orgId, a.userId(), "COACHING_DRILL", drillId, "DELETE", null);
    }

    private void apply(CoachingDrill d, DrillRequest r, String name, CategoryTree tree, UUID userId) {
        checkCategory(d, r.categoryId(), tree);
        List<UUID> media = r.mediaFileIds() == null ? List.of() : r.mediaFileIds();
        if (new HashSet<>(media).size() != media.size()) {
            throw new BusinessRuleException("INVALID_FILE", "The same picture was added twice.");
        }
        // Pictures the drill already has stay; new ones must be fresh uploads by this user.
        media.stream().filter(id -> !d.getMediaFileIds().contains(id))
                .forEach(id -> files.attach(d.getOrganizationId(), id, userId, FilePurpose.DRILL_MEDIA));
        d.update(r.categoryId(), name, Text.clean(r.objective()), Text.clean(r.setup()), Text.clean(r.instructions()),
                Text.clean(r.coachingPoints()), videoUrl(r.videoUrl()), r.status());
        d.replaceMedia(media);
    }

    /** An inactive category takes no new drills; a drill already in it can still be edited. */
    private static void checkCategory(CoachingDrill d, UUID categoryId, CategoryTree tree) {
        if (categoryId == null || Objects.equals(categoryId, d.getCategoryId())) {
            return;
        }
        ActivityCategory c = tree.find(categoryId)
                .orElseThrow(() -> new NotFoundException("Category not found."));
        if (tree.lineage(c).stream().anyMatch(x -> !x.isActive())) {
            throw new BusinessRuleException("INACTIVE_CATEGORY", "That category is inactive.");
        }
    }

    /** Videos are links, not uploads, and only secure web addresses are accepted. */
    private static String videoUrl(String raw) {
        String url = Text.clean(raw);
        if (url == null) {
            return null;
        }
        try {
            URI uri = new URI(url);
            if ("https".equalsIgnoreCase(uri.getScheme()) && uri.getHost() != null && uri.getUserInfo() == null) {
                return url;
            }
        } catch (URISyntaxException e) {
            // reported below
        }
        throw new BusinessRuleException("INVALID_VIDEO_URL", "Enter a video link that starts with https://");
    }

    private DrillSummary summary(CoachingDrill d, CategoryTree tree) {
        List<UUID> media = d.getMediaFileIds();
        return new DrillSummary(d.getId(), d.getName(), d.getObjective(), d.getCategoryId(),
                tree.path(d.getCategoryId()), d.getStatus(),
                media.isEmpty() ? null : files.downloadUrl(media.get(0)), media.size(), d.getVideoUrl() != null);
    }

    private DrillDetail detail(CoachingDrill d, CategoryTree tree) {
        return new DrillDetail(d.getId(), d.getName(), d.getObjective(), d.getSetup(), d.getInstructions(),
                d.getCoachingPoints(), d.getCategoryId(), tree.path(d.getCategoryId()), d.getVideoUrl(), d.getStatus(),
                d.getMediaFileIds().stream().map(id -> new DrillMedia(id, files.downloadUrl(id))).toList(),
                d.getUpdatedAt());
    }

    private CategoryTree tree(UUID orgId) {
        return new CategoryTree(categories.findByOrganizationIdOrderByNameAsc(orgId));
    }

    private void requireView(UUID orgId) {
        access.require(orgId, AppModule.COACHING_DRILLS, AccessLevel.VIEW);
    }

    private OrgAccess requireChange(UUID orgId) {
        OrgAccess a = access.require(orgId, AppModule.COACHING_DRILLS, AccessLevel.MANAGE);
        if (!a.allCenters()) {
            throw new ForbiddenException("Only head office can change coaching drills.");
        }
        return a;
    }

    private CoachingDrill load(UUID orgId, UUID drillId) {
        return drills.findByIdAndOrganizationId(drillId, orgId)
                .orElseThrow(() -> new NotFoundException("Drill not found."));
    }

    private static ConflictException duplicate() {
        return new ConflictException("A drill with this name already exists.");
    }
}
