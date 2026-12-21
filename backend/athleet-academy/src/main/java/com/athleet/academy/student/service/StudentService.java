package com.athleet.academy.student.service;

import com.athleet.academy.center.domain.Batch;
import com.athleet.academy.center.domain.Center;
import com.athleet.academy.center.repository.BatchRepository;
import com.athleet.academy.center.repository.CenterRepository;
import com.athleet.academy.common.Text;
import com.athleet.academy.student.domain.Student;
import com.athleet.academy.student.domain.StudentConfig;
import com.athleet.academy.student.domain.StudentContact;
import com.athleet.academy.student.domain.StudentHistoryEvent;
import com.athleet.academy.student.domain.StudentStatus;
import com.athleet.academy.student.dto.StudentDtos.ChangeBatchesRequest;
import com.athleet.academy.student.dto.StudentDtos.ContactRequest;
import com.athleet.academy.student.dto.StudentDtos.ContactResponse;
import com.athleet.academy.student.dto.StudentDtos.HistoryEventResponse;
import com.athleet.academy.student.dto.StudentDtos.NamedRef;
import com.athleet.academy.student.dto.StudentDtos.StudentProfile;
import com.athleet.academy.student.dto.StudentDtos.StudentRequest;
import com.athleet.academy.student.dto.StudentDtos.StudentResponse;
import com.athleet.academy.student.dto.StudentDtos.StudentSummary;
import com.athleet.academy.student.dto.StudentDtos.TagsRequest;
import com.athleet.academy.student.dto.StudentDtos.TrainingDay;
import com.athleet.academy.student.repository.StudentRepository;
import com.athleet.core.audit.service.AuditService;
import com.athleet.core.common.error.BusinessRuleException;
import com.athleet.core.common.error.ConflictException;
import com.athleet.core.common.error.NotFoundException;
import com.athleet.core.common.paging.PageResponse;
import com.athleet.core.common.paging.Pages;
import com.athleet.core.iam.domain.AccessLevel;
import com.athleet.core.iam.domain.AppModule;
import com.athleet.core.iam.service.AccessService;
import com.athleet.core.iam.service.OrgAccess;
import com.athleet.core.settings.service.AcademySettingsService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.Period;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class StudentService {

    private static final Map<String, String> SORTS = Map.of(
            "name", "firstName", "studentNo", "studentNo", "dateOfBirth", "dateOfBirth", "grade", "grade");

    private final AccessService access;
    private final StudentRepository students;
    private final CenterRepository centers;
    private final BatchRepository batches;
    private final AuditService audit;
    private final StudentHistoryService history;
    private final StudentConfigService config;
    private final AcademySettingsService settings;

    public StudentService(AccessService access, StudentRepository students, CenterRepository centers,
                          BatchRepository batches, AuditService audit, StudentHistoryService history,
                          StudentConfigService config, AcademySettingsService settings) {
        this.access = access;
        this.students = students;
        this.centers = centers;
        this.batches = batches;
        this.audit = audit;
        this.history = history;
        this.config = config;
        this.settings = settings;
    }

    @Transactional(readOnly = true)
    public PageResponse<StudentSummary> list(UUID orgId, StudentStatus status, UUID centerId, UUID batchId,
                                             String search, int page, int size, String sort) {
        OrgAccess a = access.require(orgId, AppModule.STUDENT, AccessLevel.VIEW);
        Page<Student> result = students.search(orgId, status == null ? StudentStatus.ACTIVE : status, a.scope(centerId),
                batchId, Text.likePattern(search),
                Pages.of(page, size, sort, SORTS, Sort.by("firstName").and(Sort.by("id"))));
        Names names = names(result.getContent());
        return PageResponse.of(result, s -> new StudentSummary(s.getId(), s.getStudentNo(), s.getFirstName(),
                s.getLastName(), names.center(s.getCenterId()), names.batches(s.getBatchIds()), age(s.getDateOfBirth()),
                s.getGrade(), s.getEmail(), s.getStatus()));
    }

    @Transactional(readOnly = true)
    public StudentResponse get(UUID orgId, UUID studentId) {
        OrgAccess a = access.require(orgId, AppModule.STUDENT, AccessLevel.VIEW);
        return toResponse(load(a, studentId));
    }

    /** The student plus the weekly training slots of their batches. Same access rules as {@link #get}. */
    @Transactional(readOnly = true)
    public StudentProfile profile(UUID orgId, UUID studentId) {
        OrgAccess a = access.require(orgId, AppModule.STUDENT, AccessLevel.VIEW);
        Student s = load(a, studentId);
        List<TrainingDay> days = s.getBatchIds().isEmpty() ? List.of() : batches.findAllByIdIn(s.getBatchIds()).stream()
                .flatMap(b -> b.getSlots().stream()
                        .map(sl -> new TrainingDay(new NamedRef(b.getId(), b.getName()), sl.getDayOfWeek(), sl.getStartTime(), sl.getEndTime())))
                .sorted(Comparator.comparing(TrainingDay::day).thenComparing(TrainingDay::startTime)
                        .thenComparing(d -> d.batch().name()))
                .toList();
        return new StudentProfile(toResponse(s), days);
    }

    @Transactional
    public StudentResponse create(UUID orgId, StudentRequest req) {
        OrgAccess a = access.require(orgId, AppModule.STUDENT, AccessLevel.MANAGE);
        validatePlacement(a, req.centerId(), req.batchIds());
        String email = normalizeEmail(req.email());
        if (email != null && students.existsByOrganizationIdAndEmailIgnoreCaseAndStatusNot(orgId, email, StudentStatus.DEREGISTERED)) {
            throw new ConflictException("A student with this email already exists.");
        }
        StudentConfig cfg = config.forOrganization(orgId);
        if (!cfg.isUniqueIdAuto()) requireUniqueIdFree(orgId, Text.clean(req.uniqueId()), null);
        return toResponse(register(a, req, cfg));
    }

    /**
     * Creates and saves one Active student with its audit and history rows. The caller has already checked access, that
     * the placement belongs to the academy, and that the e-mail and a typed Unique ID are free; the bulk import checks
     * those for a whole file at once instead of once per student.
     */
    Student register(OrgAccess a, StudentRequest req, StudentConfig cfg) {
        UUID orgId = a.organizationId();
        long studentNo = students.nextStudentNo();
        Student s = new Student(orgId, studentNo, req.centerId(), Text.clean(req.firstName()), StudentStatus.ACTIVE);
        apply(s, req);
        // The bulk import never carries handles, so it does not pay for this look-up.
        if (hasHandles(req.instagram(), req.facebook(), req.linkedin()) && collectsHandles(orgId)) applyHandles(s, req);
        if (cfg.isUniqueIdAuto()) {
            // A generated value can only clash with a hand-typed one that used the same text.
            s.setUniqueId(StudentConfigService.generated(cfg, studentNo));
            requireUniqueIdFree(orgId, s.getUniqueId(), null);
        }
        s.replaceBatches(req.batchIds());
        students.save(s);
        audit.record(orgId, a.userId(), "STUDENT", s.getId(), "CREATE", null);
        history.record(orgId, s.getId(), a.userId(), StudentHistoryEvent.REGISTERED);
        return s;
    }

    /** The student's history, newest first. Same access rules as {@link #get}. */
    @Transactional(readOnly = true)
    public List<HistoryEventResponse> history(UUID orgId, UUID studentId) {
        OrgAccess a = access.require(orgId, AppModule.STUDENT, AccessLevel.VIEW);
        load(a, studentId);
        return history.list(studentId);
    }

    /** Replaces the tags of a student; returns them sorted. */
    @Transactional
    public List<String> replaceTags(UUID orgId, UUID studentId, TagsRequest req) {
        OrgAccess a = access.require(orgId, AppModule.STUDENT, AccessLevel.MANAGE);
        Student s = load(a, studentId);
        requireNotDeregistered(s);
        s.replaceTags(normalizeTags(req.tags()));
        audit.record(orgId, a.userId(), "STUDENT", s.getId(), "TAGS", null);
        return sortedTags(s);
    }

    /** Trims, collapses spaces and drops case-insensitive duplicates, keeping the first spelling. */
    private static List<String> normalizeTags(List<String> raw) {
        Map<String, String> unique = new LinkedHashMap<>();
        for (String t : raw) {
            String tag = t.trim().replaceAll("\\s+", " ");
            if (!tag.isEmpty()) unique.putIfAbsent(tag.toLowerCase(Locale.ROOT), tag);
        }
        return List.copyOf(unique.values());
    }

    private static List<String> sortedTags(Student s) {
        return s.getTags().stream().sorted(String.CASE_INSENSITIVE_ORDER).toList();
    }

    /** Where a student is placed, as ids (to detect a change) and names (for the history). */
    record Placement(UUID centerId, Set<UUID> batchIds, String center, String batches) {
    }

    Placement placement(Student s) {
        return placement(s, names(List.of(s)));
    }

    private static Placement placement(Student s, Names n) {
        return new Placement(s.getCenterId(), new HashSet<>(s.getBatchIds()), n.center(s.getCenterId()).name(),
                n.batches(s.getBatchIds()).stream().map(NamedRef::name).collect(Collectors.joining(", ")));
    }

    private void recordPlacementIfChanged(UUID orgId, UUID actorUserId, Student s, Placement before, Names now) {
        Placement after = placement(s, now);
        if (before.centerId().equals(after.centerId()) && before.batchIds().equals(after.batchIds())) return;
        history.recordPlacementChange(orgId, s.getId(), actorUserId, before.center(), before.batches(), after.center(), after.batches());
    }

    @Transactional
    public StudentResponse update(UUID orgId, UUID studentId, StudentRequest req) {
        OrgAccess a = access.require(orgId, AppModule.STUDENT, AccessLevel.MANAGE);
        Student s = load(a, studentId);
        validatePlacement(a, req.centerId(), req.batchIds());
        String email = normalizeEmail(req.email());
        if (email != null && !email.equalsIgnoreCase(s.getEmail())
                && students.existsByOrganizationIdAndEmailIgnoreCaseAndStatusNot(orgId, email, StudentStatus.DEREGISTERED)) {
            throw new ConflictException("A student with this email already exists.");
        }
        // With auto-generation on, the stored Unique ID is kept; otherwise the typed one must be free.
        boolean autoUniqueId = config.forOrganization(orgId).isUniqueIdAuto();
        String keptUniqueId = s.getUniqueId();
        if (!autoUniqueId) requireUniqueIdFree(orgId, Text.clean(req.uniqueId()), keptUniqueId);
        Placement before = placement(s);
        s.setFirstName(Text.clean(req.firstName()));
        s.setCenterId(req.centerId());
        s.replaceBatches(req.batchIds());
        apply(s, req);
        // While the switch is off the form does not show the handles, so whatever is stored is left alone.
        if (collectsHandles(orgId)) applyHandles(s, req);
        if (autoUniqueId) s.setUniqueId(keptUniqueId);
        audit.record(orgId, a.userId(), "STUDENT", s.getId(), "UPDATE", null);
        Names now = names(List.of(s));
        recordPlacementIfChanged(orgId, a.userId(), s, before, now);
        return toResponse(s, now);
    }

    /** Acadware "Batches" / "Transfer Student": move the student to other batches, possibly in another class. */
    @Transactional
    public StudentResponse changeBatches(UUID orgId, UUID studentId, ChangeBatchesRequest req) {
        OrgAccess a = access.require(orgId, AppModule.STUDENT, AccessLevel.MANAGE);
        Student s = load(a, studentId);
        requireNotDeregistered(s);
        validatePlacement(a, req.centerId(), req.batchIds());
        Placement before = placement(s);
        s.setCenterId(req.centerId());
        s.replaceBatches(req.batchIds());
        audit.record(orgId, a.userId(), "STUDENT", s.getId(), "CHANGE_BATCHES", null);
        Names now = names(List.of(s));
        recordPlacementIfChanged(orgId, a.userId(), s, before, now);
        return toResponse(s, now);
    }

    /** Approves a self-registered (Submitted) student. */
    @Transactional
    public StudentResponse approve(UUID orgId, UUID studentId) {
        OrgAccess a = access.require(orgId, AppModule.STUDENT, AccessLevel.MANAGE);
        Student s = load(a, studentId);
        if (s.getStatus() != StudentStatus.SUBMITTED) {
            throw new BusinessRuleException("NOT_SUBMITTED", "Only submitted registrations can be approved.");
        }
        s.setStatus(StudentStatus.ACTIVE);
        audit.record(orgId, a.userId(), "STUDENT", s.getId(), "APPROVE", null);
        history.record(orgId, s.getId(), a.userId(), StudentHistoryEvent.APPROVED);
        return toResponse(s);
    }

    @Transactional
    public void deregister(UUID orgId, UUID studentId, String reason) {
        OrgAccess a = access.require(orgId, AppModule.STUDENT, AccessLevel.MANAGE);
        Student s = load(a, studentId);
        requireNotDeregistered(s);
        s.deregister(Text.clean(reason));
        // The reason may contain personal details, so it is not copied into the audit log.
        audit.record(orgId, a.userId(), "STUDENT", s.getId(), "DEREGISTER", null);
        history.record(orgId, s.getId(), a.userId(), StudentHistoryEvent.DEREGISTERED);
    }

    Student load(OrgAccess a, UUID studentId) {
        Student s = students.findByIdAndOrganizationId(studentId, a.organizationId())
                .orElseThrow(() -> new NotFoundException("Student not found."));
        a.requireCenter(s.getCenterId());
        return s;
    }

    /** A Unique ID may be used by one non-deregistered student per academy (case-insensitive). */
    private void requireUniqueIdFree(UUID orgId, String uniqueId, String currentUniqueId) {
        if (uniqueId == null || uniqueId.equalsIgnoreCase(currentUniqueId)) return;
        if (students.existsByOrganizationIdAndUniqueIdIgnoreCaseAndStatusNot(orgId, uniqueId, StudentStatus.DEREGISTERED)) {
            throw new ConflictException("A student with this Unique ID already exists.");
        }
    }

    private static void requireNotDeregistered(Student s) {
        if (s.getStatus() == StudentStatus.DEREGISTERED) {
            throw new BusinessRuleException("DEREGISTERED", "This student has been deregistered.");
        }
    }

    /** The class must belong to this organization (and the caller's center); every batch must belong to that class. */
    void validatePlacement(OrgAccess a, UUID centerId, Set<UUID> batchIds) {
        a.requireCenter(centerId);
        if (!centers.existsByIdAndOrganizationId(centerId, a.organizationId())) {
            throw new NotFoundException("Class not found.");
        }
        List<Batch> found = batches.findByIdIn(batchIds);
        if (found.size() != batchIds.size()
                || found.stream().anyMatch(b -> !b.getCenterId().equals(centerId) || !b.getOrganizationId().equals(a.organizationId()))) {
            throw new BusinessRuleException("INVALID_BATCH", "Choose batches that belong to the selected class.");
        }
    }

    private static void apply(Student s, StudentRequest r) {
        s.setLastName(Text.clean(r.lastName()));
        s.setEmail(normalizeEmail(r.email()));
        s.setGender(r.gender());
        s.setDateOfBirth(r.dateOfBirth());
        s.setCountryCode(Text.clean(r.countryCode()));
        s.setMobile(Text.clean(r.mobile()));
        s.setUniqueId(Text.clean(r.uniqueId()));
        s.setBloodGroup(Text.clean(r.bloodGroup()));
        s.setCountry(Text.clean(r.country()));
        s.setState(Text.clean(r.state()));
        s.setCity(Text.clean(r.city()));
        s.setAddress(Text.clean(r.address()));
        s.setPinCode(Text.clean(r.pinCode()));
        s.setSchoolName(Text.clean(r.schoolName()));
        s.setSchoolAddress(Text.clean(r.schoolAddress()));
        s.setGrade(Text.clean(r.grade()));
        s.setDominantSide(r.dominantSide());
        s.setMedicalCondition(Text.clean(r.medicalCondition()));
        s.setKitSize(Text.clean(r.kitSize()));
        if (r.contacts() != null) {
            List<StudentContact> next = new ArrayList<>();
            for (ContactRequest c : r.contacts()) {
                next.add(new StudentContact(s.getOrganizationId(), Text.clean(c.name()), Text.clean(c.relationship()),
                        Text.clean(c.countryCode()), Text.clean(c.mobile()), normalizeEmail(c.email()), next.size()));
            }
            s.replaceContacts(next);
        }
    }

    private boolean collectsHandles(UUID orgId) {
        return settings.current(orgId).socialMediaHandles();
    }

    private static boolean hasHandles(String instagram, String facebook, String linkedin) {
        return Text.clean(instagram) != null || Text.clean(facebook) != null || Text.clean(linkedin) != null;
    }

    private static void applyHandles(Student s, StudentRequest r) {
        s.setSocialHandles(Text.clean(r.instagram()), Text.clean(r.facebook()), Text.clean(r.linkedin()));
    }

    private static String normalizeEmail(String email) {
        String e = Text.clean(email);
        return e == null ? null : e.toLowerCase(Locale.ROOT);
    }

    static Integer age(LocalDate dob) {
        return dob == null ? null : Period.between(dob, LocalDate.now(ZoneOffset.UTC)).getYears();
    }

    private StudentResponse toResponse(Student s) {
        return toResponse(s, names(List.of(s)));
    }

    private StudentResponse toResponse(Student s, Names n) {
        boolean handles = hasHandles(s.getInstagram(), s.getFacebook(), s.getLinkedin())
                && collectsHandles(s.getOrganizationId());
        return new StudentResponse(s.getId(), s.getStudentNo(), n.center(s.getCenterId()), n.batches(s.getBatchIds()),
                s.getFirstName(), s.getLastName(), s.getEmail(), s.getGender(), s.getDateOfBirth(), age(s.getDateOfBirth()),
                s.getCountryCode(), s.getMobile(), s.getUniqueId(), s.getBloodGroup(), s.getCountry(), s.getState(),
                s.getCity(), s.getAddress(), s.getPinCode(), s.getSchoolName(), s.getSchoolAddress(), s.getGrade(),
                s.getDominantSide(), s.getMedicalCondition(), s.getKitSize(),
                handles ? s.getInstagram() : null, handles ? s.getFacebook() : null, handles ? s.getLinkedin() : null,
                s.getContacts().stream().map(c -> new ContactResponse(c.getName(), c.getRelationship(), c.getCountryCode(),
                        c.getMobile(), c.getEmail())).toList(),
                sortedTags(s), s.getStatus());
    }

    /** Resolves class and batch names for a page of students with two queries. */
    private Names names(Collection<Student> list) {
        Set<UUID> centerIds = list.stream().map(Student::getCenterId).collect(Collectors.toSet());
        Set<UUID> batchIds = new HashSet<>();
        list.forEach(s -> batchIds.addAll(s.getBatchIds()));
        Map<UUID, String> c = centerIds.isEmpty() ? Map.of() : centers.findByIdIn(centerIds).stream()
                .collect(Collectors.toMap(Center::getId, Center::getName));
        Map<UUID, String> b = batchIds.isEmpty() ? Map.of() : batches.findByIdIn(batchIds).stream()
                .collect(Collectors.toMap(Batch::getId, Batch::getName));
        return new Names(c, b);
    }

    private record Names(Map<UUID, String> centers, Map<UUID, String> batches) {
        NamedRef center(UUID id) {
            return new NamedRef(id, centers.getOrDefault(id, ""));
        }

        List<NamedRef> batches(Set<UUID> ids) {
            return ids.stream().map(id -> new NamedRef(id, batches.getOrDefault(id, "")))
                    .sorted(Comparator.comparing(NamedRef::name)).toList();
        }
    }
}
