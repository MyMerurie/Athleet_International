package com.athleet.academy.rating.service;

import com.athleet.academy.common.Text;
import com.athleet.academy.rating.domain.RatingCategory;
import com.athleet.academy.rating.domain.RatingLabel;
import com.athleet.academy.rating.dto.RatingDtos;
import com.athleet.academy.rating.dto.RatingDtos.Category;
import com.athleet.academy.rating.dto.RatingDtos.CategoryRequest;
import com.athleet.academy.rating.dto.RatingDtos.LabelsRequest;
import com.athleet.academy.rating.dto.RatingDtos.OrderRequest;
import com.athleet.academy.rating.dto.RatingDtos.Setup;
import com.athleet.academy.rating.repository.RatingCategoryRepository;
import com.athleet.academy.rating.repository.RatingLabelRepository;
import com.athleet.academy.rating.repository.StudentRatingRepository;
import com.athleet.core.audit.service.AuditService;
import com.athleet.core.common.error.BusinessRuleException;
import com.athleet.core.common.error.ConflictException;
import com.athleet.core.common.error.ForbiddenException;
import com.athleet.core.common.error.NotFoundException;
import com.athleet.core.iam.domain.AccessLevel;
import com.athleet.core.iam.domain.AppModule;
import com.athleet.core.iam.service.AccessService;
import com.athleet.core.iam.service.OrgAccess;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Student rating categories and the wording of the five stars. Any staff member may read them; changing them is a
 * head-office setting.
 */
@Service
public class RatingSetupService {

    private static final List<String> DEFAULT_LABELS = List.of("Needs work", "Fair", "Good", "Very good", "Excellent");

    private final AccessService access;
    private final RatingCategoryRepository categories;
    private final RatingLabelRepository labels;
    private final StudentRatingRepository ratings;
    private final AuditService audit;

    public RatingSetupService(AccessService access, RatingCategoryRepository categories, RatingLabelRepository labels,
                              StudentRatingRepository ratings, AuditService audit) {
        this.access = access;
        this.categories = categories;
        this.labels = labels;
        this.ratings = ratings;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    public Setup get(UUID orgId) {
        OrgAccess a = access.resolve(orgId);
        Map<UUID, Long> counts = counts(orgId);
        return new Setup(
                all(orgId).stream().map(c -> category(c, counts.getOrDefault(c.getId(), 0L))).toList(),
                labelsOf(orgId),
                a.allCenters() && a.can(AppModule.SETTINGS, AccessLevel.MANAGE));
    }

    @Transactional
    public Category create(UUID orgId, CategoryRequest req) {
        OrgAccess a = requireChange(orgId);
        List<RatingCategory> all = all(orgId);
        if (all.size() >= RatingDtos.MAX_CATEGORIES) {
            throw new BusinessRuleException("TOO_MANY",
                    "An academy can have at most " + RatingDtos.MAX_CATEGORIES + " rating categories.");
        }
        String name = Text.clean(req.name());
        requireFreeName(all, name, null);
        int next = all.stream().mapToInt(RatingCategory::getSortOrder).max().orElse(-1) + 1;
        RatingCategory c = categories.save(new RatingCategory(orgId, name, req.active(), next));
        audit.record(orgId, a.userId(), "RATING_CATEGORY", c.getId(), "CREATE", null);
        return category(c, 0);
    }

    @Transactional
    public Category update(UUID orgId, UUID categoryId, CategoryRequest req) {
        OrgAccess a = requireChange(orgId);
        RatingCategory c = load(orgId, categoryId);
        String name = Text.clean(req.name());
        requireFreeName(all(orgId), name, categoryId);
        c.update(name, req.active());
        audit.record(orgId, a.userId(), "RATING_CATEGORY", categoryId, "UPDATE", "active=" + req.active());
        return category(c, counts(orgId).getOrDefault(categoryId, 0L));
    }

    @Transactional
    public void delete(UUID orgId, UUID categoryId) {
        OrgAccess a = requireChange(orgId);
        RatingCategory c = load(orgId, categoryId);
        if (ratings.existsByCategoryId(categoryId)) {
            throw new BusinessRuleException("IN_USE", "Students have ratings in this category. Make it inactive instead.");
        }
        categories.delete(c);
        audit.record(orgId, a.userId(), "RATING_CATEGORY", categoryId, "DELETE", null);
    }

    @Transactional
    public void order(UUID orgId, OrderRequest req) {
        OrgAccess a = requireChange(orgId);
        Map<UUID, RatingCategory> byId = all(orgId).stream()
                .collect(Collectors.toMap(RatingCategory::getId, Function.identity()));
        if (req.ids().size() != byId.size() || !new HashSet<>(req.ids()).equals(byId.keySet())) {
            throw new BusinessRuleException("INVALID_ORDER", "The list has changed. Reload and try again.");
        }
        for (int i = 0; i < req.ids().size(); i++) {
            byId.get(req.ids().get(i)).moveTo(i);
        }
        audit.record(orgId, a.userId(), "RATING_CATEGORY", orgId, "REORDER", null);
    }

    @Transactional
    public Setup saveLabels(UUID orgId, LabelsRequest req) {
        OrgAccess a = requireChange(orgId);
        Map<Integer, RatingLabel> saved = labels.findByOrganizationId(orgId).stream()
                .collect(Collectors.toMap(RatingLabel::getStars, Function.identity()));
        for (int stars = 1; stars <= RatingDtos.STARS; stars++) {
            String wording = Text.clean(req.labels().get(stars - 1));
            RatingLabel existing = saved.get(stars);
            if (existing == null) {
                labels.save(new RatingLabel(orgId, stars, wording));
            } else {
                existing.reword(wording);
            }
        }
        labels.flush();
        audit.record(orgId, a.userId(), "RATING_LABELS", orgId, "UPDATE", null);
        return get(orgId);
    }

    /** The wording for 1 to 5 stars; the defaults fill whatever the academy has not set. */
    List<String> labelsOf(UUID orgId) {
        Map<Integer, String> saved = labels.findByOrganizationId(orgId).stream()
                .collect(Collectors.toMap(RatingLabel::getStars, RatingLabel::getLabel));
        List<String> result = new ArrayList<>();
        for (int stars = 1; stars <= RatingDtos.STARS; stars++) {
            result.add(saved.getOrDefault(stars, DEFAULT_LABELS.get(stars - 1)));
        }
        return result;
    }

    private OrgAccess requireChange(UUID orgId) {
        OrgAccess a = access.require(orgId, AppModule.SETTINGS, AccessLevel.MANAGE);
        if (!a.allCenters()) {
            throw new ForbiddenException("Only head office can change student rating categories.");
        }
        return a;
    }

    private List<RatingCategory> all(UUID orgId) {
        return categories.findByOrganizationIdOrderBySortOrderAscNameAsc(orgId);
    }

    private RatingCategory load(UUID orgId, UUID id) {
        return categories.findByIdAndOrganizationId(id, orgId)
                .orElseThrow(() -> new NotFoundException("Category not found."));
    }

    private Map<UUID, Long> counts(UUID orgId) {
        return ratings.countByCategory(orgId).stream()
                .collect(Collectors.toMap(row -> (UUID) row[0], row -> (Long) row[1]));
    }

    private static void requireFreeName(List<RatingCategory> all, String name, UUID self) {
        if (all.stream().anyMatch(c -> !c.getId().equals(self) && c.getName().equalsIgnoreCase(name))) {
            throw new ConflictException("There is already a category with this name.");
        }
    }

    private static Category category(RatingCategory c, long ratings) {
        return new Category(c.getId(), c.getName(), c.isActive(), ratings);
    }
}
