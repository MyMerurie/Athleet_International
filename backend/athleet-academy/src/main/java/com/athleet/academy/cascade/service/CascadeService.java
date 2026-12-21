package com.athleet.academy.cascade.service;

import com.athleet.academy.assessment.domain.AssessmentNorm;
import com.athleet.academy.assessment.domain.AssessmentParameter;
import com.athleet.academy.assessment.domain.AssessmentTest;
import com.athleet.academy.assessment.repository.AssessmentNormRepository;
import com.athleet.academy.assessment.repository.AssessmentParameterRepository;
import com.athleet.academy.assessment.repository.AssessmentTestRepository;
import com.athleet.academy.cascade.dto.CascadeDtos.AcademyResult;
import com.athleet.academy.cascade.dto.CascadeDtos.CascadeOptions;
import com.athleet.academy.cascade.dto.CascadeDtos.CascadeRequest;
import com.athleet.academy.cascade.dto.CascadeDtos.CascadeResult;
import com.athleet.academy.cascade.dto.CascadeDtos.CascadeType;
import com.athleet.academy.cascade.dto.CascadeDtos.Choice;
import com.athleet.academy.drill.domain.ActivityCategory;
import com.athleet.academy.drill.domain.CoachingDrill;
import com.athleet.academy.drill.repository.ActivityCategoryRepository;
import com.athleet.academy.drill.repository.CoachingDrillRepository;
import com.athleet.academy.drill.service.CategoryTree;
import com.athleet.core.audit.service.AuditService;
import com.athleet.core.common.error.BusinessRuleException;
import com.athleet.core.common.error.ForbiddenException;
import com.athleet.core.common.error.NotFoundException;
import com.athleet.core.iam.domain.AccessLevel;
import com.athleet.core.iam.domain.AppModule;
import com.athleet.core.iam.service.AccessService;
import com.athleet.core.iam.service.OrgAccess;
import com.athleet.core.organization.domain.Organization;
import com.athleet.core.organization.repository.OrganizationRepository;
import com.athleet.core.storage.service.FileService;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Copies a primary academy's drills, activity categories or assessment tests into its affiliated academies. The copies
 * belong to the affiliate and change independently afterwards. Anything the affiliate already has under the same name is
 * left alone, so repeating a cascade adds nothing twice. The whole request succeeds or nothing is copied.
 */
@Service
public class CascadeService {

    private static final int MAX_OPTIONS = 500;
    private static final int MAX_PICTURE_COPIES = 300;

    private final AccessService access;
    private final OrganizationRepository organizations;
    private final ActivityCategoryRepository categories;
    private final CoachingDrillRepository drills;
    private final AssessmentTestRepository tests;
    private final AssessmentParameterRepository parameters;
    private final AssessmentNormRepository norms;
    private final FileService files;
    private final AuditService audit;

    public CascadeService(AccessService access, OrganizationRepository organizations,
                          ActivityCategoryRepository categories, CoachingDrillRepository drills,
                          AssessmentTestRepository tests, AssessmentParameterRepository parameters,
                          AssessmentNormRepository norms, FileService files, AuditService audit) {
        this.access = access;
        this.organizations = organizations;
        this.categories = categories;
        this.drills = drills;
        this.tests = tests;
        this.parameters = parameters;
        this.norms = norms;
        this.files = files;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    public CascadeOptions options(UUID orgId, CascadeType type) {
        OrgAccess a = requirePrimaryHeadOffice(orgId, type, AccessLevel.VIEW);
        // Someone who may only look sees the academies they can view; someone who may copy, those they can copy into.
        AccessLevel level = a.can(AppModule.SETTINGS, AccessLevel.MANAGE) ? AccessLevel.MANAGE : AccessLevel.VIEW;
        PageRequest limit = PageRequest.of(0, MAX_OPTIONS);
        List<Choice> items = switch (type) {
            case DRILLS -> choices(drills.names(orgId, limit));
            case TESTS -> choices(tests.names(orgId, limit));
            case CATEGORIES -> {
                CategoryTree tree = tree(orgId);
                yield tree.inOrder().stream().map(c -> new Choice(c.getId(), tree.path(c.getId()))).toList();
            }
        };
        List<Choice> academies = organizations.findByParentIdOrderByNameAsc(orgId).stream()
                .filter(o -> access.canAcrossCenters(o.getId(), module(type), level))
                .map(o -> new Choice(o.getId(), o.getName()))
                .toList();
        return new CascadeOptions(items, academies);
    }

    @Transactional
    public CascadeResult cascade(UUID orgId, CascadeRequest r) {
        OrgAccess a = requirePrimaryHeadOffice(orgId, r.type(), AccessLevel.MANAGE);
        List<Organization> targets = targets(orgId, r);
        Set<UUID> items = new LinkedHashSet<>(r.itemIds());
        List<AcademyResult> results = switch (r.type()) {
            case CATEGORIES -> copyCategories(orgId, items, targets);
            case DRILLS -> copyDrills(orgId, items, targets, a.userId());
            case TESTS -> copyTests(orgId, items, targets, a.userId());
        };
        results.forEach(x -> audit.record(x.academyId(), a.userId(), "CASCADE", orgId, "COPY",
                "type=" + r.type() + " copied=" + x.copied().size() + " skipped=" + x.skipped().size()));
        return new CascadeResult(results);
    }

    /* ---------- what is copied ---------- */

    /** A chosen category brings its sub-categories, and whatever sits above it is created if the affiliate lacks it. */
    private List<AcademyResult> copyCategories(UUID orgId, Set<UUID> chosen, List<Organization> targets) {
        CategoryTree source = tree(orgId);
        Set<UUID> wanted = new HashSet<>();
        for (UUID id : chosen) {
            ActivityCategory c = source.find(id).orElseThrow(() -> new NotFoundException("Category not found."));
            source.lineage(c).forEach(x -> wanted.add(x.getId()));
            wanted.addAll(source.withDescendants(id));
        }
        List<ActivityCategory> parentsFirst = source.inOrder().stream().filter(c -> wanted.contains(c.getId())).toList();
        List<AcademyResult> results = new ArrayList<>();
        for (Organization target : targets) {
            CategoryTree theirs = tree(target.getId());
            Map<UUID, UUID> mapped = new HashMap<>();
            List<String> copied = new ArrayList<>();
            List<String> skipped = new ArrayList<>();
            for (ActivityCategory c : parentsFirst) {
                UUID parent = c.getParentId() == null ? null : mapped.get(c.getParentId());
                ActivityCategory existing = theirs.child(parent, c.getName()).orElse(null);
                if (existing == null) {
                    existing = createCategory(target.getId(), parent, c, theirs);
                    copied.add(source.path(c.getId()));
                } else if (chosen.contains(c.getId())) {
                    skipped.add(source.path(c.getId()));
                }
                mapped.put(c.getId(), existing.getId());
            }
            results.add(new AcademyResult(target.getId(), target.getName(), copied, skipped));
        }
        return results;
    }

    /** A drill brings its pictures (copied as new files) and its category. */
    private List<AcademyResult> copyDrills(UUID orgId, Set<UUID> chosen, List<Organization> targets, UUID userId) {
        List<CoachingDrill> sources = drills.findByOrganizationIdAndIdIn(orgId, chosen).stream()
                .sorted(Comparator.comparing(CoachingDrill::getName, String.CASE_INSENSITIVE_ORDER))
                .toList();
        if (sources.size() != chosen.size()) {
            throw new NotFoundException("Drill not found.");
        }
        int pictures = sources.stream().mapToInt(d -> d.getMediaFileIds().size()).sum() * targets.size();
        if (pictures > MAX_PICTURE_COPIES) {
            throw new BusinessRuleException("TOO_MANY_PICTURES",
                    "That is too many pictures to copy at once. Choose fewer drills or academies.");
        }
        CategoryTree source = tree(orgId);
        List<AcademyResult> results = new ArrayList<>();
        for (Organization target : targets) {
            CategoryTree theirs = tree(target.getId());
            Set<String> taken = new HashSet<>(drills.lowerNames(target.getId()));
            List<String> copied = new ArrayList<>();
            List<String> skipped = new ArrayList<>();
            for (CoachingDrill d : sources) {
                if (!taken.add(d.getName().toLowerCase(Locale.ROOT))) {
                    skipped.add(d.getName());
                    continue;
                }
                CoachingDrill copy = new CoachingDrill(target.getId(), userId);
                copy.update(matchCategory(target.getId(), d.getCategoryId(), source, theirs), d.getName(),
                        d.getObjective(), d.getSetup(), d.getInstructions(), d.getCoachingPoints(), d.getVideoUrl(),
                        d.getStatus());
                copy.replaceMedia(d.getMediaFileIds().stream()
                        .map(file -> files.copy(orgId, file, target.getId(), userId))
                        .toList());
                drills.save(copy);
                copied.add(d.getName());
            }
            results.add(new AcademyResult(target.getId(), target.getName(), copied, skipped));
        }
        return results;
    }

    /** A test brings its parameters, their options and their norms. */
    private List<AcademyResult> copyTests(UUID orgId, Set<UUID> chosen, List<Organization> targets, UUID userId) {
        List<AssessmentTest> sources = tests.findByOrganizationIdAndIdIn(orgId, chosen).stream()
                .sorted(Comparator.comparing(AssessmentTest::getName, String.CASE_INSENSITIVE_ORDER))
                .toList();
        if (sources.size() != chosen.size()) {
            throw new NotFoundException("Test not found.");
        }
        Map<UUID, List<AssessmentParameter>> measured = sources.stream().collect(Collectors.toMap(
                AssessmentTest::getId, t -> parameters.findForTest(orgId, t.getId()).stream().distinct().toList()));
        List<UUID> parameterIds = measured.values().stream().flatMap(List::stream).map(AssessmentParameter::getId).toList();
        Map<UUID, List<AssessmentNorm>> bands = parameterIds.isEmpty() ? Map.of()
                : norms.findByParameterIdIn(parameterIds).stream()
                        .collect(Collectors.groupingBy(AssessmentNorm::getParameterId));
        List<AcademyResult> results = new ArrayList<>();
        for (Organization target : targets) {
            Set<String> taken = new HashSet<>(tests.lowerNames(target.getId()));
            List<String> copied = new ArrayList<>();
            List<String> skipped = new ArrayList<>();
            for (AssessmentTest t : sources) {
                if (!taken.add(t.getName().toLowerCase(Locale.ROOT))) {
                    skipped.add(t.getName());
                    continue;
                }
                AssessmentTest copy = tests.saveAndFlush(
                        new AssessmentTest(target.getId(), userId, t.getName(), t.getDescription(), t.getStatus()));
                for (AssessmentParameter p : measured.get(t.getId())) {
                    copyParameter(p, copy, bands.getOrDefault(p.getId(), List.of()));
                }
                copied.add(t.getName());
            }
            results.add(new AcademyResult(target.getId(), target.getName(), copied, skipped));
        }
        return results;
    }

    private void copyParameter(AssessmentParameter p, AssessmentTest into, List<AssessmentNorm> bands) {
        UUID orgId = into.getOrganizationId();
        AssessmentParameter copy = new AssessmentParameter(orgId, into.getId(), p.getDisplayOrder());
        String area = parameters.spellingsOfArea(orgId, p.getArea(), copy.getId(), PageRequest.of(0, 1))
                .stream().findFirst().orElse(p.getArea());
        copy.update(p.getName(), area, p.getDescription(), p.getUnit(), p.getScoreType(), p.getCommentRule(),
                p.getBetterWhen(), new ArrayList<>(p.getOptions()));
        parameters.saveAndFlush(copy);
        norms.saveAll(bands.stream()
                .map(n -> new AssessmentNorm(orgId, copy.getId(), n.getGender(), n.getAgeFrom(), n.getAgeTo(),
                        n.getGrade2(), n.getGrade3(), n.getGrade4(), n.getGrade5()))
                .toList());
    }

    /** The affiliate's category with the same path as the source one, created level by level where missing. */
    private UUID matchCategory(UUID targetId, UUID sourceCategoryId, CategoryTree source, CategoryTree theirs) {
        if (sourceCategoryId == null) {
            return null;
        }
        UUID parent = null;
        for (ActivityCategory c : source.find(sourceCategoryId).map(source::lineage).orElse(List.of())) {
            UUID under = parent;
            parent = theirs.child(under, c.getName())
                    .orElseGet(() -> createCategory(targetId, under, c, theirs))
                    .getId();
        }
        return parent;
    }

    private ActivityCategory createCategory(UUID targetId, UUID parentId, ActivityCategory like, CategoryTree theirs) {
        if (theirs.size() >= CategoryTree.MAX_CATEGORIES) {
            throw new BusinessRuleException("TOO_MANY_CATEGORIES",
                    "An academy can have at most " + CategoryTree.MAX_CATEGORIES + " categories.");
        }
        // Flushed at once: drills and sub-categories saved next refer to it by id.
        ActivityCategory created = categories.saveAndFlush(
                new ActivityCategory(targetId, parentId, like.getName(), like.getScope(), like.isActive()));
        theirs.add(created);
        return created;
    }

    /* ---------- access ---------- */

    private static AppModule module(CascadeType type) {
        return switch (type) {
            case DRILLS -> AppModule.COACHING_DRILLS;
            case CATEGORIES -> AppModule.SETTINGS;
            case TESTS -> AppModule.ASSESSMENT;
        };
    }

    /**
     * Head office of a primary academy holding {@code level} on both Settings and what is being copied:
     * view to see the lists, manage to copy.
     */
    private OrgAccess requirePrimaryHeadOffice(UUID orgId, CascadeType type, AccessLevel level) {
        OrgAccess a = access.require(orgId, AppModule.SETTINGS, level);
        if (!a.allCenters() || !a.can(module(type), level)) {
            throw new ForbiddenException("Only head office can cascade these.");
        }
        if (!organizations.findById(orgId).map(Organization::isPrimary).orElse(false)) {
            throw new BusinessRuleException("NOT_PRIMARY", "Only a primary academy can cascade to its affiliates.");
        }
        return a;
    }

    private boolean mayChange(UUID academyId, CascadeType type) {
        return access.canAcrossCenters(academyId, module(type), AccessLevel.MANAGE);
    }

    private List<Organization> targets(UUID orgId, CascadeRequest r) {
        Map<UUID, Organization> affiliates = organizations.findByParentIdOrderByNameAsc(orgId).stream()
                .collect(Collectors.toMap(Organization::getId, Function.identity(), (x, y) -> x, LinkedHashMap::new));
        return r.academyIds().stream().distinct().map(id -> {
            Organization target = affiliates.get(id);
            if (target == null) {
                throw new NotFoundException("Academy not found.");
            }
            if (!mayChange(id, r.type())) {
                throw new ForbiddenException("You cannot change this in " + target.getName() + ".");
            }
            return target;
        }).toList();
    }

    private CategoryTree tree(UUID orgId) {
        return new CategoryTree(categories.findByOrganizationIdOrderByNameAsc(orgId));
    }

    private static List<Choice> choices(List<Object[]> rows) {
        return rows.stream().map(row -> new Choice((UUID) row[0], (String) row[1])).toList();
    }
}
