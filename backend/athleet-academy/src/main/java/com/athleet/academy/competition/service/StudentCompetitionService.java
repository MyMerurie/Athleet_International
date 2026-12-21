package com.athleet.academy.competition.service;

import com.athleet.academy.attendance.service.AttendanceClock;
import com.athleet.academy.common.Text;
import com.athleet.academy.competition.domain.CompetitionLevel;
import com.athleet.academy.competition.domain.CompetitionRank;
import com.athleet.academy.competition.domain.StudentCompetition;
import com.athleet.academy.competition.dto.CompetitionDtos.Result;
import com.athleet.academy.competition.dto.CompetitionDtos.ResultRequest;
import com.athleet.academy.competition.dto.CompetitionDtos.StudentResults;
import com.athleet.academy.competition.repository.CompetitionLevelRepository;
import com.athleet.academy.competition.repository.CompetitionRankRepository;
import com.athleet.academy.competition.repository.StudentCompetitionRepository;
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

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.StreamSupport;

/** A student's competition results. Reading needs Student view; writing needs Student manage, within the caller's class. */
@Service
public class StudentCompetitionService {

    private final AccessService access;
    private final StudentRepository students;
    private final StudentCompetitionRepository results;
    private final CompetitionLevelRepository levels;
    private final CompetitionRankRepository ranks;
    private final AppUserRepository users;
    private final AttendanceClock clock;
    private final AuditService audit;

    public StudentCompetitionService(AccessService access, StudentRepository students, StudentCompetitionRepository results,
                                     CompetitionLevelRepository levels, CompetitionRankRepository ranks,
                                     AppUserRepository users, AttendanceClock clock, AuditService audit) {
        this.access = access;
        this.students = students;
        this.results = results;
        this.levels = levels;
        this.ranks = ranks;
        this.users = users;
        this.clock = clock;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    public StudentResults list(UUID orgId, UUID studentId) {
        OrgAccess a = access.require(orgId, AppModule.STUDENT, AccessLevel.VIEW);
        loadStudent(a, studentId);
        List<Result> items = toResults(orgId,
                results.findByStudentIdAndOrganizationIdOrderByCompetitionDateDescCreatedAtDesc(studentId, orgId));
        return new StudentResults(items, items.stream().mapToInt(Result::points).sum());
    }

    @Transactional
    public Result create(UUID orgId, UUID studentId, ResultRequest req) {
        OrgAccess a = access.require(orgId, AppModule.STUDENT, AccessLevel.MANAGE);
        requireNotDeregistered(loadStudent(a, studentId));
        StudentCompetition c = new StudentCompetition(orgId, studentId, a.userId());
        apply(orgId, c, req);
        results.save(c);
        audit.record(orgId, a.userId(), "STUDENT_COMPETITION", c.getId(), "CREATE", null);
        return toResults(orgId, List.of(c)).get(0);
    }

    @Transactional
    public Result update(UUID orgId, UUID studentId, UUID resultId, ResultRequest req) {
        OrgAccess a = access.require(orgId, AppModule.STUDENT, AccessLevel.MANAGE);
        requireNotDeregistered(loadStudent(a, studentId));
        StudentCompetition c = load(orgId, studentId, resultId);
        apply(orgId, c, req);
        audit.record(orgId, a.userId(), "STUDENT_COMPETITION", resultId, "UPDATE", null);
        return toResults(orgId, List.of(c)).get(0);
    }

    @Transactional
    public void delete(UUID orgId, UUID studentId, UUID resultId) {
        OrgAccess a = access.require(orgId, AppModule.STUDENT, AccessLevel.MANAGE);
        requireNotDeregistered(loadStudent(a, studentId));
        results.delete(load(orgId, studentId, resultId));
        audit.record(orgId, a.userId(), "STUDENT_COMPETITION", resultId, "DELETE", null);
    }

    private void apply(UUID orgId, StudentCompetition c, ResultRequest r) {
        CompetitionLevel level = levels.findByIdAndOrganizationId(r.levelId(), orgId)
                .orElseThrow(() -> new NotFoundException("Level not found."));
        CompetitionRank rank = ranks.findByIdAndOrganizationId(r.rankId(), orgId)
                .orElseThrow(() -> new NotFoundException("Rank not found."));
        if (!level.getSport().equalsIgnoreCase(rank.getSport())) {
            throw new BusinessRuleException("SPORT_MISMATCH", "The level and the rank belong to different sports.");
        }
        if (r.date().isAfter(clock.today())) {
            throw new BusinessRuleException("FUTURE_DATE", "A result cannot be dated in the future.");
        }
        c.update(Text.clean(r.name()), level.getId(), rank.getId(), r.date(), Text.clean(r.venue()), Text.clean(r.notes()));
    }

    private List<Result> toResults(UUID orgId, List<StudentCompetition> rows) {
        if (rows.isEmpty()) return List.of();
        Map<UUID, CompetitionLevel> levelById = levels.findByOrganizationIdOrderBySortOrderAscNameAsc(orgId).stream()
                .collect(Collectors.toMap(CompetitionLevel::getId, Function.identity()));
        Map<UUID, CompetitionRank> rankById = ranks.findByOrganizationIdOrderBySortOrderAscLabelAsc(orgId).stream()
                .collect(Collectors.toMap(CompetitionRank::getId, Function.identity()));
        Map<UUID, String> names = StreamSupport.stream(
                        users.findAllById(rows.stream().map(StudentCompetition::getCreatedByUserId).distinct().toList())
                                .spliterator(), false)
                .collect(Collectors.toMap(AppUser::getId, AppUser::fullName));
        return rows.stream().map(c -> {
            CompetitionLevel level = levelById.get(c.getLevelId());
            CompetitionRank rank = rankById.get(c.getRankId());
            return new Result(c.getId(), c.getName(), level.getSport(), level.getId(), level.getName(), rank.getId(),
                    rank.getLabel(), rank.getPoints(), c.getCompetitionDate(), c.getVenue(), c.getNotes(),
                    names.get(c.getCreatedByUserId()));
        }).toList();
    }

    private Student loadStudent(OrgAccess a, UUID studentId) {
        Student s = students.findByIdAndOrganizationId(studentId, a.organizationId())
                .orElseThrow(() -> new NotFoundException("Student not found."));
        a.requireCenter(s.getCenterId());
        return s;
    }

    private StudentCompetition load(UUID orgId, UUID studentId, UUID resultId) {
        return results.findByIdAndStudentIdAndOrganizationId(resultId, studentId, orgId)
                .orElseThrow(() -> new NotFoundException("Result not found."));
    }

    private static void requireNotDeregistered(Student s) {
        if (s.getStatus() == StudentStatus.DEREGISTERED) {
            throw new BusinessRuleException("DEREGISTERED", "This student has been deregistered.");
        }
    }
}
