package com.athleet.academy.lessonplan.service;

import com.athleet.academy.center.domain.ActiveStatus;
import com.athleet.academy.center.domain.Batch;
import com.athleet.academy.center.domain.Center;
import com.athleet.academy.center.repository.BatchRepository;
import com.athleet.academy.center.repository.CenterRepository;
import com.athleet.academy.common.Text;
import com.athleet.academy.drill.domain.CoachingDrill;
import com.athleet.academy.drill.domain.DrillStatus;
import com.athleet.academy.drill.repository.ActivityCategoryRepository;
import com.athleet.academy.drill.repository.CoachingDrillRepository;
import com.athleet.academy.drill.service.CategoryTree;
import com.athleet.academy.lessonplan.domain.LessonPlan;
import com.athleet.academy.lessonplan.domain.LessonPlanItem;
import com.athleet.academy.lessonplan.domain.LessonPlanStatus;
import com.athleet.academy.lessonplan.dto.LessonPlanDtos.BatchOption;
import com.athleet.academy.lessonplan.dto.LessonPlanDtos.ClassOption;
import com.athleet.academy.lessonplan.dto.LessonPlanDtos.CopyRequest;
import com.athleet.academy.lessonplan.dto.LessonPlanDtos.ItemRequest;
import com.athleet.academy.lessonplan.dto.LessonPlanDtos.PlanDetail;
import com.athleet.academy.lessonplan.dto.LessonPlanDtos.PlanItem;
import com.athleet.academy.lessonplan.dto.LessonPlanDtos.PlanOptions;
import com.athleet.academy.lessonplan.dto.LessonPlanDtos.PlanRequest;
import com.athleet.academy.lessonplan.dto.LessonPlanDtos.PlanSummary;
import com.athleet.academy.lessonplan.repository.LessonPlanRepository;
import com.athleet.core.audit.service.AuditService;
import com.athleet.core.common.error.BusinessRuleException;
import com.athleet.core.common.error.ForbiddenException;
import com.athleet.core.common.error.NotFoundException;
import com.athleet.core.common.paging.PageResponse;
import com.athleet.core.common.paging.Pages;
import com.athleet.core.iam.domain.AccessLevel;
import com.athleet.core.iam.domain.AppModule;
import com.athleet.core.iam.domain.AppUser;
import com.athleet.core.iam.repository.AppUserRepository;
import com.athleet.core.iam.service.AccessService;
import com.athleet.core.iam.service.OrgAccess;
import com.athleet.core.storage.service.FileService;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Lesson plans.
 * <ul>
 *   <li>Head office sees and changes every plan, and writes the academy-wide ones.</li>
 *   <li>Class roles see their own class's plans and published academy-wide ones. With COACHING_DRILLS MANAGE they
 *       write plans for their own class, and may copy an academy-wide plan into it.</li>
 * </ul>
 */
@Service
public class LessonPlanService {

    private static final int MAX_NAME = 120;
    private static final String COPY_SUFFIX = " (copy)";
    /** Where plans without a date sort: after every dated one, newest dates first. */
    private static final LocalDate UNDATED = LocalDate.of(1900, 1, 1);

    private final AccessService access;
    private final LessonPlanRepository plans;
    private final CoachingDrillRepository drills;
    private final ActivityCategoryRepository categories;
    private final CenterRepository centers;
    private final BatchRepository batches;
    private final AppUserRepository users;
    private final FileService files;
    private final AuditService audit;

    public LessonPlanService(AccessService access, LessonPlanRepository plans, CoachingDrillRepository drills,
                             ActivityCategoryRepository categories, CenterRepository centers, BatchRepository batches,
                             AppUserRepository users, FileService files, AuditService audit) {
        this.access = access;
        this.plans = plans;
        this.drills = drills;
        this.categories = categories;
        this.centers = centers;
        this.batches = batches;
        this.users = users;
        this.files = files;
        this.audit = audit;
    }

    // ---------------------------------------------------------------- reads

    /** @param from plans dated on or after; with either date given, undated plans are left out */
    @Transactional(readOnly = true)
    public PageResponse<PlanSummary> list(UUID orgId, UUID centerId, UUID batchId, LocalDate from, LocalDate to,
                                          LessonPlanStatus status, String search, int page, int size) {
        OrgAccess a = requireView(orgId);
        if (centerId != null) {
            a.requireCenter(centerId);
        }
        Page<LessonPlan> found = plans.findAll(
                filter(a, centerId, batchId, from, to, status, Text.likePattern(search)),
                PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), Pages.MAX_SIZE)));
        List<LessonPlan> rows = found.getContent();
        Map<UUID, String> classNames = classNames(orgId, ids(rows, LessonPlan::getCenterId));
        Map<UUID, String> batchNames = batchNames(ids(rows, LessonPlan::getBatchId));
        Map<UUID, String> authors = userNames(ids(rows, LessonPlan::getCreatedByUserId));
        return PageResponse.of(found, p -> new PlanSummary(p.getId(), p.getName(), p.getCenterId(),
                classNames.get(p.getCenterId()), p.getBatchId(), batchNames.get(p.getBatchId()), p.getPlanDate(),
                p.getStatus(), p.getItems().size(), p.totalMinutes(), authors.get(p.getCreatedByUserId()),
                mayChange(a, p)));
    }

    @Transactional(readOnly = true)
    public PlanDetail get(UUID orgId, UUID planId) {
        OrgAccess a = requireView(orgId);
        return detail(a, load(a, planId));
    }

    /** The classes and batches a plan can be filtered by or written for. */
    @Transactional(readOnly = true)
    public PlanOptions options(UUID orgId) {
        OrgAccess a = requireView(orgId);
        List<Center> classes = centers.findByOrganizationIdInOrderByNameAsc(List.of(orgId)).stream()
                .filter(c -> c.getStatus() == ActiveStatus.ACTIVE)
                .filter(c -> a.inScope(c.getId())).toList();
        List<Batch> inScope = classes.isEmpty() ? List.of()
                : batches.findByCenterIdInOrderByNameAsc(classes.stream().map(Center::getId).toList()).stream()
                .filter(b -> b.getStatus() == ActiveStatus.ACTIVE).toList();
        boolean manage = a.can(AppModule.COACHING_DRILLS, AccessLevel.MANAGE);
        return new PlanOptions(classes.stream()
                .map(c -> new ClassOption(c.getId(), c.getName(), inScope.stream()
                        .filter(b -> b.getCenterId().equals(c.getId()))
                        .map(b -> new BatchOption(b.getId(), b.getName())).toList()))
                .toList(), manage, manage && a.allCenters());
    }

    // ---------------------------------------------------------------- changes

    @Transactional
    public PlanDetail create(UUID orgId, PlanRequest r) {
        OrgAccess a = requireManage(orgId);
        LessonPlan p = new LessonPlan(orgId, a.userId());
        apply(a, p, r);
        p = plans.saveAndFlush(p);
        audit.record(orgId, a.userId(), "LESSON_PLAN", p.getId(), "CREATE", "status=" + p.getStatus());
        return detail(a, p);
    }

    @Transactional
    public PlanDetail update(UUID orgId, UUID planId, PlanRequest r) {
        OrgAccess a = requireManage(orgId);
        LessonPlan p = load(a, planId);
        requireOwnClass(a, p);
        apply(a, p, r);
        plans.flush();
        audit.record(orgId, a.userId(), "LESSON_PLAN", planId, "UPDATE", "status=" + p.getStatus());
        return detail(a, p);
    }

    @Transactional
    public PlanDetail reorder(UUID orgId, UUID planId, List<UUID> itemIds) {
        OrgAccess a = requireManage(orgId);
        LessonPlan p = load(a, planId);
        requireOwnClass(a, p);
        Map<UUID, LessonPlanItem> byId = p.getItems().stream()
                .collect(Collectors.toMap(LessonPlanItem::getItemId, Function.identity()));
        if (itemIds.size() != byId.size() || !new HashSet<>(itemIds).equals(byId.keySet())) {
            throw new BusinessRuleException("INVALID_ORDER", "The order must list every drill of the plan once.");
        }
        p.replaceItems(itemIds.stream().map(byId::get).toList());
        plans.flush();
        audit.record(orgId, a.userId(), "LESSON_PLAN", planId, "REORDER", null);
        return detail(a, p);
    }

    /** Makes a new draft with the same drills, objective and notes, for the class, batch and date asked for. */
    @Transactional
    public PlanDetail copy(UUID orgId, UUID planId, CopyRequest r) {
        OrgAccess a = requireManage(orgId);
        LessonPlan source = load(a, planId);
        LessonPlan p = new LessonPlan(orgId, a.userId());
        Target target = target(a, p, r.centerId(), r.batchId());
        String name = Text.clean(r.name());
        if (name == null) {
            String base = source.getName();
            name = base.substring(0, Math.min(base.length(), MAX_NAME - COPY_SUFFIX.length())) + COPY_SUFFIX;
        }
        p.update(target.centerId(), target.batchId(), name, r.planDate(), source.getObjective(), source.getNotes(),
                LessonPlanStatus.DRAFT);
        p.replaceItems(source.getItems().stream().map(LessonPlanItem::duplicate).toList());
        p = plans.saveAndFlush(p);
        audit.record(orgId, a.userId(), "LESSON_PLAN", p.getId(), "COPY", "from=" + planId);
        return detail(a, p);
    }

    @Transactional
    public void delete(UUID orgId, UUID planId) {
        OrgAccess a = requireManage(orgId);
        LessonPlan p = load(a, planId);
        requireOwnClass(a, p);
        plans.delete(p);
        audit.record(orgId, a.userId(), "LESSON_PLAN", planId, "DELETE", null);
    }

    // ---------------------------------------------------------------- rules

    private void apply(OrgAccess a, LessonPlan p, PlanRequest r) {
        if (r.status() == LessonPlanStatus.PUBLISHED && r.items().isEmpty()) {
            throw new BusinessRuleException("PLAN_EMPTY", "Add at least one drill before publishing the plan.");
        }
        Target target = target(a, p, r.centerId(), r.batchId());
        List<LessonPlanItem> items = items(p, r.items());
        p.update(target.centerId(), target.batchId(), Text.clean(r.name()), r.planDate(), Text.clean(r.objective()),
                Text.clean(r.notes()), r.status());
        p.replaceItems(items);
    }

    /**
     * The class and batch a plan is for. A class role always writes for one of its own classes (its only one when it
     * names none). A batch names its class when none is given. A newly chosen class or batch must be active; one the
     * plan already has may stay.
     */
    private Target target(OrgAccess a, LessonPlan p, UUID wantedCenter, UUID batchId) {
        UUID centerId = wantedCenter;
        if (!a.allCenters()) {
            if (wantedCenter != null) {
                a.requireCenter(wantedCenter);
            } else {
                centerId = a.fixedCenter();
            }
        }
        Batch batch = null;
        if (batchId != null) {
            batch = batches.findByIdAndOrganizationId(batchId, a.organizationId())
                    .orElseThrow(() -> new NotFoundException("Batch not found."));
            if (!a.allCenters()) {
                a.requireCenter(batch.getCenterId());
            }
            if (centerId == null) {
                centerId = batch.getCenterId();
            } else if (!batch.getCenterId().equals(centerId)) {
                throw new BusinessRuleException("BATCH_NOT_IN_CLASS", "That batch belongs to another class.");
            }
        }
        if (centerId == null && !a.allCenters()) {
            // Only head office writes academy-wide plans; a cluster role with several classes must pick one.
            throw new BusinessRuleException("CENTER_REQUIRED", "Choose the class for this plan.");
        }
        if (centerId != null) {
            Center center = centers.findByIdAndOrganizationId(centerId, a.organizationId())
                    .orElseThrow(() -> new NotFoundException("Class not found."));
            if (center.getStatus() != ActiveStatus.ACTIVE && !centerId.equals(p.getCenterId())) {
                throw new BusinessRuleException("INACTIVE_CLASS", "That class is inactive.");
            }
        }
        if (batch != null && batch.getStatus() != ActiveStatus.ACTIVE && !batchId.equals(p.getBatchId())) {
            throw new BusinessRuleException("INACTIVE_BATCH", "That batch is inactive.");
        }
        return new Target(centerId, batchId);
    }

    /** An inactive drill cannot be added, but a plan that already uses it keeps it. */
    private List<LessonPlanItem> items(LessonPlan p, List<ItemRequest> requested) {
        if (requested.isEmpty()) {
            return List.of();
        }
        Map<UUID, CoachingDrill> found = drillsById(p.getOrganizationId(),
                requested.stream().map(ItemRequest::drillId).collect(Collectors.toSet()));
        Set<UUID> already = p.getItems().stream().map(LessonPlanItem::getDrillId).collect(Collectors.toSet());
        Set<UUID> keepable = p.getItems().stream().map(LessonPlanItem::getItemId).collect(Collectors.toSet());
        List<LessonPlanItem> items = new ArrayList<>(requested.size());
        for (ItemRequest r : requested) {
            CoachingDrill d = found.get(r.drillId());
            if (d == null) {
                throw new NotFoundException("Drill not found.");
            }
            if (d.getStatus() != DrillStatus.ACTIVE && !already.contains(d.getId())) {
                throw new BusinessRuleException("INACTIVE_DRILL", "An inactive drill cannot be added to a plan.");
            }
            // An id is kept once, and only if it is this plan's own.
            UUID itemId = r.id() != null && keepable.remove(r.id()) ? r.id() : UUID.randomUUID();
            items.add(new LessonPlanItem(itemId, d.getId(), r.minutes(), Text.clean(r.notes())));
        }
        return items;
    }

    private static boolean visible(OrgAccess a, LessonPlan p) {
        if (a.allCenters()) {
            return true;
        }
        return p.getCenterId() == null ? p.getStatus() == LessonPlanStatus.PUBLISHED
                : a.inScope(p.getCenterId());
    }

    private static boolean mayChange(OrgAccess a, LessonPlan p) {
        return a.can(AppModule.COACHING_DRILLS, AccessLevel.MANAGE)
                && (a.allCenters() || (p.getCenterId() != null && a.inScope(p.getCenterId())));
    }

    /** Only academy-wide plans can be visible to a class role without being theirs. */
    private static void requireOwnClass(OrgAccess a, LessonPlan p) {
        if (!mayChange(a, p)) {
            throw new ForbiddenException("Only head office can change academy-wide plans.");
        }
    }

    private OrgAccess requireView(UUID orgId) {
        return access.require(orgId, AppModule.COACHING_DRILLS, AccessLevel.VIEW);
    }

    private OrgAccess requireManage(UUID orgId) {
        return access.require(orgId, AppModule.COACHING_DRILLS, AccessLevel.MANAGE);
    }

    private LessonPlan load(OrgAccess a, UUID planId) {
        return plans.findByIdAndOrganizationId(planId, a.organizationId())
                .filter(p -> visible(a, p))
                .orElseThrow(() -> new NotFoundException("Lesson plan not found."));
    }

    private static Specification<LessonPlan> filter(OrgAccess a, UUID centerId, UUID batchId, LocalDate from,
                                                    LocalDate to, LessonPlanStatus status, String like) {
        return (root, query, cb) -> {
            List<Predicate> where = new ArrayList<>();
            where.add(cb.equal(root.get("organizationId"), a.organizationId()));
            if (!a.allCenters()) {
                where.add(cb.or(
                        root.get("centerId").in(a.scope().ids()),
                        cb.and(cb.isNull(root.get("centerId")),
                                cb.equal(root.get("status"), LessonPlanStatus.PUBLISHED))));
            }
            if (centerId != null) {
                where.add(cb.equal(root.get("centerId"), centerId));
            }
            if (batchId != null) {
                where.add(cb.equal(root.get("batchId"), batchId));
            }
            if (from != null) {
                where.add(cb.greaterThanOrEqualTo(root.<LocalDate>get("planDate"), from));
            }
            if (to != null) {
                where.add(cb.lessThanOrEqualTo(root.<LocalDate>get("planDate"), to));
            }
            if (status != null) {
                where.add(cb.equal(root.get("status"), status));
            }
            if (like != null) {
                where.add(cb.or(
                        cb.like(cb.lower(root.get("name")), like, '\\'),
                        cb.like(cb.lower(root.get("objective")), like, '\\')));
            }
            // The count query that pagination runs must stay unordered.
            if (!Long.class.equals(query.getResultType()) && !long.class.equals(query.getResultType())) {
                query.orderBy(cb.desc(cb.coalesce(root.<LocalDate>get("planDate"), UNDATED)),
                        cb.desc(root.get("createdAt")), cb.asc(root.get("id")));
            }
            return cb.and(where.toArray(Predicate[]::new));
        };
    }

    // ---------------------------------------------------------------- mapping

    private PlanDetail detail(OrgAccess a, LessonPlan p) {
        UUID orgId = p.getOrganizationId();
        Map<UUID, CoachingDrill> used = drillsById(orgId,
                p.getItems().stream().map(LessonPlanItem::getDrillId).collect(Collectors.toSet()));
        CategoryTree tree = new CategoryTree(categories.findByOrganizationIdOrderByNameAsc(orgId));
        List<PlanItem> items = p.getItems().stream().map(i -> {
            CoachingDrill d = used.get(i.getDrillId());
            List<UUID> media = d.getMediaFileIds();
            return new PlanItem(i.getItemId(), d.getId(), d.getName(), tree.path(d.getCategoryId()), d.getStatus(),
                    media.isEmpty() ? null : files.downloadUrl(media.get(0)), d.getObjective(), d.getSetup(),
                    d.getInstructions(), d.getCoachingPoints(), i.getDurationMinutes(), i.getNotes());
        }).toList();
        return new PlanDetail(p.getId(), p.getName(), p.getCenterId(),
                classNames(orgId, only(p.getCenterId())).get(p.getCenterId()), p.getBatchId(),
                batchNames(only(p.getBatchId())).get(p.getBatchId()), p.getPlanDate(), p.getObjective(), p.getNotes(),
                p.getStatus(), p.totalMinutes(),
                userNames(only(p.getCreatedByUserId())).get(p.getCreatedByUserId()), items, mayChange(a, p),
                a.can(AppModule.COACHING_DRILLS, AccessLevel.MANAGE), p.getUpdatedAt());
    }

    private Map<UUID, CoachingDrill> drillsById(UUID orgId, Set<UUID> ids) {
        return ids.isEmpty() ? Map.of() : drills.findByOrganizationIdAndIdIn(orgId, ids).stream()
                .collect(Collectors.toMap(CoachingDrill::getId, Function.identity()));
    }

    private static Set<UUID> only(UUID id) {
        return id == null ? Set.of() : Set.of(id);
    }

    private static Set<UUID> ids(Collection<LessonPlan> rows, Function<LessonPlan, UUID> get) {
        return rows.stream().map(get).filter(Objects::nonNull).collect(Collectors.toSet());
    }

    // The maps allow a null key lookup, so an academy-wide plan simply has no class name.

    private Map<UUID, String> classNames(UUID orgId, Set<UUID> ids) {
        Map<UUID, String> names = new HashMap<>();
        if (!ids.isEmpty()) {
            centers.findAllById(ids).stream().filter(c -> orgId.equals(c.getOrganizationId()))
                    .forEach(c -> names.put(c.getId(), c.getName()));
        }
        return names;
    }

    private Map<UUID, String> batchNames(Set<UUID> ids) {
        Map<UUID, String> names = new HashMap<>();
        if (!ids.isEmpty()) {
            batches.findByIdIn(ids).forEach(b -> names.put(b.getId(), b.getName()));
        }
        return names;
    }

    private Map<UUID, String> userNames(Set<UUID> ids) {
        Map<UUID, String> names = new HashMap<>();
        if (!ids.isEmpty()) {
            for (AppUser u : users.findAllById(ids)) {
                names.put(u.getId(), u.fullName());
            }
        }
        return names;
    }

    private record Target(UUID centerId, UUID batchId) {
    }
}
