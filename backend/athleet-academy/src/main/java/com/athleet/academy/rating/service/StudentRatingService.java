package com.athleet.academy.rating.service;

import com.athleet.academy.attendance.service.AttendanceClock;
import com.athleet.academy.common.Text;
import com.athleet.academy.rating.domain.RatingCategory;
import com.athleet.academy.rating.domain.StudentRating;
import com.athleet.academy.rating.dto.RatingDtos.CategoryRatings;
import com.athleet.academy.rating.dto.RatingDtos.RateRequest;
import com.athleet.academy.rating.dto.RatingDtos.Rating;
import com.athleet.academy.rating.dto.RatingDtos.RatingItem;
import com.athleet.academy.rating.dto.RatingDtos.StudentRatings;
import com.athleet.academy.rating.repository.RatingCategoryRepository;
import com.athleet.academy.rating.repository.StudentRatingRepository;
import com.athleet.academy.student.domain.Student;
import com.athleet.academy.student.domain.StudentStatus;
import com.athleet.academy.student.repository.StudentRepository;
import com.athleet.core.audit.service.AuditService;
import com.athleet.core.common.error.BusinessRuleException;
import com.athleet.core.common.error.NotFoundException;
import com.athleet.core.iam.domain.AccessLevel;
import com.athleet.core.iam.domain.AppModule;
import com.athleet.core.iam.domain.AppUser;
import com.athleet.core.iam.repository.AppUserRepository;
import com.athleet.core.iam.service.AccessService;
import com.athleet.core.iam.service.OrgAccess;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.StreamSupport;

/**
 * A student's ratings. The newest rating of a category is the current one and older ones stay as history. Reading needs
 * Student view; rating needs Student manage, within the caller's class.
 */
@Service
public class StudentRatingService {

    private final AccessService access;
    private final StudentRepository students;
    private final StudentRatingRepository ratings;
    private final RatingCategoryRepository categories;
    private final RatingSetupService setup;
    private final AppUserRepository users;
    private final AttendanceClock clock;
    private final AuditService audit;

    public StudentRatingService(AccessService access, StudentRepository students, StudentRatingRepository ratings,
                                RatingCategoryRepository categories, RatingSetupService setup, AppUserRepository users,
                                AttendanceClock clock, AuditService audit) {
        this.access = access;
        this.students = students;
        this.ratings = ratings;
        this.categories = categories;
        this.setup = setup;
        this.users = users;
        this.clock = clock;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    public StudentRatings get(UUID orgId, UUID studentId) {
        OrgAccess a = access.require(orgId, AppModule.STUDENT, AccessLevel.VIEW);
        loadStudent(a, studentId);
        return view(orgId, studentId);
    }

    @Transactional
    public StudentRatings rate(UUID orgId, UUID studentId, RateRequest req) {
        OrgAccess a = access.require(orgId, AppModule.STUDENT, AccessLevel.MANAGE);
        requireNotDeregistered(loadStudent(a, studentId));
        LocalDate ratedOn = req.ratedOn() != null ? req.ratedOn() : clock.today();
        if (ratedOn.isAfter(clock.today())) {
            throw new BusinessRuleException("FUTURE_DATE", "A rating cannot be dated in the future.");
        }
        Map<UUID, RatingCategory> byId = categories.findByOrganizationIdOrderBySortOrderAscNameAsc(orgId).stream()
                .collect(Collectors.toMap(RatingCategory::getId, Function.identity()));
        Set<UUID> seen = new HashSet<>();
        List<StudentRating> added = new ArrayList<>();
        for (RatingItem item : req.ratings()) {
            RatingCategory c = byId.get(item.categoryId());
            if (c == null) {
                throw new NotFoundException("Category not found.");
            }
            if (!c.isActive()) {
                throw new BusinessRuleException("INACTIVE_CATEGORY", "An inactive category takes no new ratings.");
            }
            if (!seen.add(c.getId())) {
                throw new BusinessRuleException("DUPLICATE_CATEGORY", "Each category can be rated once at a time.");
            }
            added.add(new StudentRating(orgId, studentId, c.getId(), item.stars(), Text.clean(item.comment()), ratedOn,
                    a.userId()));
        }
        ratings.saveAllAndFlush(added);
        audit.record(orgId, a.userId(), "STUDENT_RATING", studentId, "CREATE", "categories=" + added.size());
        return view(orgId, studentId);
    }

    @Transactional
    public void delete(UUID orgId, UUID studentId, UUID ratingId) {
        OrgAccess a = access.require(orgId, AppModule.STUDENT, AccessLevel.MANAGE);
        requireNotDeregistered(loadStudent(a, studentId));
        StudentRating r = ratings.findByIdAndStudentIdAndOrganizationId(ratingId, studentId, orgId)
                .orElseThrow(() -> new NotFoundException("Rating not found."));
        ratings.delete(r);
        audit.record(orgId, a.userId(), "STUDENT_RATING", studentId, "DELETE", null);
    }

    private StudentRatings view(UUID orgId, UUID studentId) {
        List<StudentRating> all = ratings.findByStudentIdAndOrganizationIdOrderByRatedOnDescCreatedAtDesc(studentId, orgId);
        Map<UUID, String> names = StreamSupport.stream(
                        users.findAllById(all.stream().map(StudentRating::getRatedByUserId).distinct().toList())
                                .spliterator(), false)
                .collect(Collectors.toMap(AppUser::getId, AppUser::fullName));
        Map<UUID, List<StudentRating>> byCategory = all.stream().collect(Collectors.groupingBy(StudentRating::getCategoryId));
        List<CategoryRatings> result = new ArrayList<>();
        int sum = 0;
        int rated = 0;
        for (RatingCategory c : categories.findByOrganizationIdOrderBySortOrderAscNameAsc(orgId)) {
            List<Rating> mine = byCategory.getOrDefault(c.getId(), List.of()).stream()
                    .map(r -> new Rating(r.getId(), r.getStars(), r.getComment(), r.getRatedOn(), names.get(r.getRatedByUserId())))
                    .toList();
            // An inactive category is only worth showing to a student who has been rated in it.
            if (!c.isActive() && mine.isEmpty()) continue;
            Rating current = mine.isEmpty() ? null : mine.get(0);
            if (c.isActive() && current != null) {
                sum += current.stars();
                rated++;
            }
            result.add(new CategoryRatings(c.getId(), c.getName(), c.isActive(), current,
                    mine.isEmpty() ? List.of() : mine.subList(1, mine.size())));
        }
        BigDecimal overall = rated == 0 ? null
                : BigDecimal.valueOf(sum).divide(BigDecimal.valueOf(rated), 1, RoundingMode.HALF_UP);
        return new StudentRatings(result, overall, rated, setup.labelsOf(orgId));
    }

    private Student loadStudent(OrgAccess a, UUID studentId) {
        Student s = students.findByIdAndOrganizationId(studentId, a.organizationId())
                .orElseThrow(() -> new NotFoundException("Student not found."));
        a.requireCenter(s.getCenterId());
        return s;
    }

    private static void requireNotDeregistered(Student s) {
        if (s.getStatus() == StudentStatus.DEREGISTERED) {
            throw new BusinessRuleException("DEREGISTERED", "This student has been deregistered.");
        }
    }
}
