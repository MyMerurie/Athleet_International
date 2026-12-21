package com.athleet.academy.expense.service;

import com.athleet.core.iam.service.CenterScope;
import com.athleet.academy.attendance.service.AttendanceClock;
import com.athleet.academy.center.domain.Center;
import com.athleet.academy.center.repository.CenterRepository;
import com.athleet.academy.common.Approvals;
import com.athleet.academy.common.Text;
import com.athleet.academy.expense.domain.Expense;
import com.athleet.academy.expense.domain.ExpenseCategories;
import com.athleet.academy.expense.domain.ExpenseStatus;
import com.athleet.academy.expense.dto.ExpenseDtos.ExpenseListResponse;
import com.athleet.academy.expense.dto.ExpenseDtos.ExpenseRequest;
import com.athleet.academy.expense.dto.ExpenseDtos.ExpenseResponse;
import com.athleet.academy.expense.dto.ExpenseDtos.ExpenseSummaryResponse;
import com.athleet.academy.expense.dto.ExpenseDtos.StaffOption;
import com.athleet.academy.expense.repository.ExpenseRepository;
import com.athleet.core.audit.service.AuditService;
import com.athleet.core.common.error.BusinessRuleException;
import com.athleet.core.common.error.NotFoundException;
import com.athleet.core.common.paging.PageResponse;
import com.athleet.core.common.paging.Pages;
import com.athleet.core.iam.domain.AccessLevel;
import com.athleet.core.iam.domain.AppModule;
import com.athleet.core.iam.domain.AppUser;
import com.athleet.core.iam.domain.Membership;
import com.athleet.core.iam.domain.MembershipStatus;
import com.athleet.core.iam.domain.RoleType;
import com.athleet.core.iam.repository.AppUserRepository;
import com.athleet.core.iam.repository.MembershipRepository;
import com.athleet.core.iam.service.AccessService;
import com.athleet.core.iam.service.OrgAccess;
import com.athleet.core.storage.domain.FilePurpose;
import com.athleet.core.storage.service.FileService;
import jakarta.persistence.EntityManager;
import jakarta.persistence.Tuple;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class ExpenseService {

    private static final int MAX_EXPORT_ROWS = 5000;

    private final AccessService access;
    private final ExpenseRepository expenses;
    private final CenterRepository centers;
    private final AppUserRepository users;
    private final MembershipRepository memberships;
    private final FileService files;
    private final AuditService audit;
    private final EntityManager em;
    private final Approvals approvals;

    public ExpenseService(AccessService access, ExpenseRepository expenses, CenterRepository centers,
                          AppUserRepository users, MembershipRepository memberships, FileService files,
                          AuditService audit, EntityManager em, Approvals approvals) {
        this.access = access;
        this.expenses = expenses;
        this.centers = centers;
        this.users = users;
        this.memberships = memberships;
        this.files = files;
        this.audit = audit;
        this.em = em;
        this.approvals = approvals;
    }

    @Transactional(readOnly = true)
    public ExpenseListResponse list(UUID orgId, UUID staffUserId, ExpenseStatus status,
                                    LocalDate fromDate, LocalDate toDate, String search,
                                    int page, int size) {
        OrgAccess a = access.require(orgId, AppModule.EXPENSE, AccessLevel.VIEW);
        return listWithAccess(a, staffUserId, status, fromDate, toDate, search, page, size);
    }

    /** Shared query for both Expense and Request modules after the caller's module permission has been checked. */
    @Transactional(readOnly = true)
    public ExpenseListResponse listWithAccess(OrgAccess a, UUID staffUserId, ExpenseStatus status,
                                              LocalDate fromDate, LocalDate toDate, String search,
                                              int page, int size) {
        UUID orgId = a.organizationId();
        int boundedSize = Math.min(Math.max(size, 1), Pages.MAX_SIZE);
        int boundedPage = Math.max(page, 0);

        Specification<Expense> spec = buildSpec(orgId, a.scope(), staffUserId, status, fromDate, toDate, search);
        Page<Expense> result = expenses.findAll(spec, PageRequest.of(
                boundedPage, boundedSize,
                Sort.by(Sort.Order.desc("expenseDate"), Sort.Order.desc("createdAt"))));

        Map<UUID, String> centerNames = loadCenterNames(orgId, result.getContent());
        boolean selfApprove = approvals.canSelfApprove(a);
        PageResponse<ExpenseResponse> pageDto = PageResponse.of(result, e -> toResponse(a, e, centerNames, selfApprove));
        ExpenseSummaryResponse summary = computeSummary(orgId, a.scope(), staffUserId, fromDate, toDate, search);
        return new ExpenseListResponse(pageDto, summary);
    }

    @Transactional(readOnly = true)
    public ExpenseResponse get(UUID orgId, UUID expenseId) {
        OrgAccess a = access.require(orgId, AppModule.EXPENSE, AccessLevel.VIEW);
        Expense expense = loadScoped(orgId, expenseId, a);
        return toResponse(a, expense);
    }

    /** Response for one expense, with what this caller may do with it. */
    public ExpenseResponse toResponse(OrgAccess a, Expense expense) {
        return toResponse(a, expense, loadCenterNames(a.organizationId(), List.of(expense)), approvals.canSelfApprove(a));
    }

    @Transactional
    public ExpenseResponse create(UUID orgId, ExpenseRequest req) {
        OrgAccess a = access.require(orgId, AppModule.EXPENSE, AccessLevel.MANAGE);
        UUID targetCenterId = resolveCenterId(orgId, a, req.centerId());
        AppUser staffUser = resolveStaffUser(orgId, a, req.staffUserId());

        Expense expense = new Expense();
        expense.setOrganizationId(orgId);
        expense.setCenterId(targetCenterId);
        expense.setStaffUserId(staffUser.getId());
        expense.setStaffName(staffUser.fullName());
        expense.setStatus(ExpenseStatus.PENDING);
        applyFields(orgId, a, expense, req, null);

        Expense saved = expenses.save(expense);
        audit.record(orgId, a.userId(), "EXPENSE", saved.getId(), "CREATED", null);
        return toResponse(a, saved);
    }

    @Transactional
    public ExpenseResponse update(UUID orgId, UUID expenseId, ExpenseRequest req) {
        OrgAccess a = access.require(orgId, AppModule.EXPENSE, AccessLevel.MANAGE);
        Expense expense = loadScoped(orgId, expenseId, a);
        requireOwnOrApprover(a, expense.getStaffUserId());
        if (expense.getStatus() != ExpenseStatus.PENDING) {
            throw new BusinessRuleException("EXPENSE_NOT_PENDING", "Only pending expenses can be edited.");
        }

        UUID targetCenterId = resolveCenterId(orgId, a, req.centerId());
        AppUser staffUser = resolveStaffUser(orgId, a, req.staffUserId());
        UUID previousReceiptId = expense.getReceiptFileId();

        expense.setCenterId(targetCenterId);
        expense.setStaffUserId(staffUser.getId());
        expense.setStaffName(staffUser.fullName());
        applyFields(orgId, a, expense, req, previousReceiptId);

        Expense saved = expenses.save(expense);
        audit.record(orgId, a.userId(), "EXPENSE", saved.getId(), "UPDATED", null);
        return toResponse(a, saved);
    }

    @Transactional
    public void delete(UUID orgId, UUID expenseId) {
        OrgAccess a = access.require(orgId, AppModule.EXPENSE, AccessLevel.MANAGE);
        Expense expense = loadScoped(orgId, expenseId, a);
        requireOwnOrApprover(a, expense.getStaffUserId());
        if (expense.getStatus() != ExpenseStatus.PENDING) {
            throw new BusinessRuleException("EXPENSE_NOT_PENDING", "Only pending expenses can be deleted.");
        }
        expenses.delete(expense);
        audit.record(orgId, a.userId(), "EXPENSE", expenseId, "DELETED", null);
    }

    @Transactional(readOnly = true)
    public List<String> categories(UUID orgId) {
        access.require(orgId, AppModule.EXPENSE, AccessLevel.VIEW);
        return ExpenseCategories.ALL;
    }

    @Transactional(readOnly = true)
    public List<StaffOption> staffOptions(UUID orgId) {
        OrgAccess a = access.require(orgId, AppModule.EXPENSE, AccessLevel.VIEW);
        return staffOptionsWithAccess(a);
    }

    @Transactional(readOnly = true)
    public List<StaffOption> staffOptionsWithAccess(OrgAccess a) {
        UUID orgId = a.organizationId();
        StringBuilder jpql = new StringBuilder("""
                select distinct u.id, u.firstName, u.lastName
                from Membership m, AppUser u, Role r
                where u.id = m.userId
                  and r.id = m.roleId
                  and r.roleType <> :studentType
                  and m.organizationId = :orgId
                  and m.status = :status
                """);
        if (!a.allCenters()) {
            jpql.append(" and m.centerId in :centerIds");
        }
        jpql.append(" order by u.firstName, u.lastName");

        var query = em.createQuery(jpql.toString(), Object[].class)
                .setParameter("orgId", orgId)
                .setParameter("status", MembershipStatus.ACTIVE)
                .setParameter("studentType", RoleType.STUDENT);
        if (!a.allCenters()) {
            query.setParameter("centerIds", a.scope().ids());
        }

        return query.getResultList().stream()
                .map(row -> new StaffOption(
                        (UUID) row[0],
                        formatName((String) row[1], (String) row[2])))
                .toList();
    }

    @Transactional(readOnly = true)
    public byte[] exportCsv(UUID orgId, UUID staffUserId, ExpenseStatus status,
                            LocalDate fromDate, LocalDate toDate, String search) {
        OrgAccess a = access.require(orgId, AppModule.EXPENSE, AccessLevel.VIEW);
        Specification<Expense> spec = buildSpec(orgId, a.scope(), staffUserId, status, fromDate, toDate, search);
        List<Expense> rows = expenses.findAll(spec, PageRequest.of(
                0, MAX_EXPORT_ROWS,
                Sort.by(Sort.Order.desc("expenseDate"), Sort.Order.desc("createdAt")))).getContent();

        Map<UUID, String> centerNames = loadCenterNames(orgId, rows);
        StringBuilder sb = new StringBuilder("\uFEFF");
        sb.append("Date,Expense Title,Category,Staff,Center,Amount,Status,Description\r\n");
        for (Expense e : rows) {
            sb.append(csvCell(e.getExpenseDate().toString())).append(',')
              .append(csvCell(e.getTitle())).append(',')
              .append(csvCell(e.getCategory())).append(',')
              .append(csvCell(e.getStaffName())).append(',')
              .append(csvCell(e.getCenterId() != null ? centerNames.getOrDefault(e.getCenterId(), "") : "")).append(',')
              .append(csvCell(e.getAmount().toPlainString())).append(',')
              .append(csvCell(e.getStatus().name())).append(',')
              .append(csvCell(e.getDescription() != null ? e.getDescription() : ""))
              .append("\r\n");
        }
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    private Expense loadScoped(UUID orgId, UUID expenseId, OrgAccess a) {
        Expense expense = expenses.findByIdAndOrganizationId(expenseId, orgId)
                .orElseThrow(() -> new NotFoundException("Expense not found."));
        a.requireCenter(expense.getCenterId());
        return expense;
    }

    /** Head office may leave the class empty; a class or cluster role uses one of its own (named when it has several). */
    private UUID resolveCenterId(UUID orgId, OrgAccess a, UUID requestedCenterId) {
        UUID resolved = requestedCenterId;
        if (!a.allCenters()) {
            if (resolved != null) {
                a.requireCenter(resolved);
            } else {
                resolved = a.fixedCenter();
                if (resolved == null) {
                    throw new BusinessRuleException("CENTER_REQUIRED", "Choose the class for this expense.");
                }
            }
        }
        if (resolved != null) {
            centers.findByIdAndOrganizationId(resolved, orgId)
                    .orElseThrow(() -> new NotFoundException("Center not found."));
        }
        return resolved;
    }

    private AppUser resolveStaffUser(UUID orgId, OrgAccess a, UUID requestedUserId) {
        UUID targetUserId = requestedUserId != null ? requestedUserId : a.userId();
        requireOwnOrApprover(a, targetUserId);
        if (!targetUserId.equals(a.userId())) {
            Membership membership = memberships
                    .findByUserIdAndOrganizationIdAndStatus(targetUserId, orgId, MembershipStatus.ACTIVE)
                    .orElseThrow(() -> new NotFoundException("Staff member not found."));
            if (!a.inScope(membership.getCenterId())) {
                throw new NotFoundException("Staff member not found.");
            }
        }
        return users.findById(targetUserId)
                .orElseThrow(() -> new NotFoundException("Staff member not found."));
    }

    /** Only people who review requests may file, change or remove another person's claim. */
    private static boolean ownOrApprover(OrgAccess a, UUID staffUserId) {
        return a.userId().equals(staffUserId) || a.can(AppModule.REQUEST, AccessLevel.MANAGE);
    }

    private static void requireOwnOrApprover(OrgAccess a, UUID staffUserId) {
        if (!ownOrApprover(a, staffUserId)) {
            throw new BusinessRuleException("OWN_EXPENSE_ONLY", "You can only file, change or delete your own expenses.");
        }
    }

    private void applyFields(UUID orgId, OrgAccess a, Expense expense, ExpenseRequest req, UUID previousReceiptId) {
        if (req.expenseDate().isAfter(LocalDate.now(AttendanceClock.ZONE))) {
            throw new BusinessRuleException("FUTURE_DATE", "The expense date cannot be in the future.");
        }
        expense.setExpenseDate(req.expenseDate());
        expense.setTitle(req.title().trim());
        expense.setCategory(req.category().trim());
        expense.setAmount(req.amount());
        expense.setDescription(req.description() != null && !req.description().isBlank() ? req.description().trim() : null);

        if (req.receiptFileId() != null && !req.receiptFileId().equals(previousReceiptId)) {
            files.attach(orgId, req.receiptFileId(), a.userId(), FilePurpose.EXPENSE_RECEIPT);
        }
        expense.setReceiptFileId(req.receiptFileId());
    }

    private Specification<Expense> buildSpec(UUID orgId, CenterScope centerId, UUID staffUserId, ExpenseStatus status,
                                             LocalDate fromDate, LocalDate toDate, String search) {
        return (root, query, cb) -> {
            List<Predicate> predicates = commonPredicates(root, cb, orgId, centerId, staffUserId, fromDate, toDate, search);
            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
    }

    private List<Predicate> commonPredicates(Root<Expense> root, CriteriaBuilder cb,
                                             UUID orgId, CenterScope centerId, UUID staffUserId,
                                             LocalDate fromDate, LocalDate toDate, String search) {
        List<Predicate> predicates = new ArrayList<>();
        predicates.add(cb.equal(root.get("organizationId"), orgId));
        if (!centerId.all()) {
            predicates.add(root.get("centerId").in(centerId.ids()));
        }
        if (staffUserId != null) {
            predicates.add(cb.equal(root.get("staffUserId"), staffUserId));
        }
        if (fromDate != null) {
            predicates.add(cb.greaterThanOrEqualTo(root.get("expenseDate"), fromDate));
        }
        if (toDate != null) {
            predicates.add(cb.lessThanOrEqualTo(root.get("expenseDate"), toDate));
        }
        if (search != null && !search.isBlank()) {
            String like = Text.likePattern(search);
            predicates.add(cb.or(
                    cb.like(cb.lower(root.get("title")), like, '\\'),
                    cb.like(cb.lower(root.get("category")), like, '\\'),
                    cb.like(cb.lower(root.get("staffName")), like, '\\')
            ));
        }
        return predicates;
    }

    private ExpenseSummaryResponse computeSummary(UUID orgId, CenterScope centerId, UUID staffUserId,
                                                  LocalDate fromDate, LocalDate toDate, String search) {
        CriteriaBuilder cb = em.getCriteriaBuilder();
        CriteriaQuery<Tuple> cq = cb.createTupleQuery();
        Root<Expense> root = cq.from(Expense.class);

        List<Predicate> predicates = commonPredicates(root, cb, orgId, centerId, staffUserId, fromDate, toDate, search);
        cq.multiselect(
                root.get("status").alias("status"),
                cb.count(root).alias("cnt"),
                cb.coalesce(cb.sum(root.get("amount")), BigDecimal.ZERO).alias("total")
        );
        cq.where(predicates.toArray(Predicate[]::new));
        cq.groupBy(root.get("status"));

        long pendingCount = 0;
        long approvedCount = 0;
        long rejectedCount = 0;
        BigDecimal pendingAmount = BigDecimal.ZERO;
        BigDecimal approvedAmount = BigDecimal.ZERO;
        BigDecimal rejectedAmount = BigDecimal.ZERO;

        for (Tuple t : em.createQuery(cq).getResultList()) {
            ExpenseStatus st = t.get("status", ExpenseStatus.class);
            long cnt = t.get("cnt", Long.class);
            BigDecimal sum = t.get("total", BigDecimal.class);
            switch (st) {
                case PENDING -> { pendingCount = cnt; pendingAmount = sum; }
                case APPROVED -> { approvedCount = cnt; approvedAmount = sum; }
                case REJECTED -> { rejectedCount = cnt; rejectedAmount = sum; }
            }
        }
        return new ExpenseSummaryResponse(
                pendingCount, approvedCount, rejectedCount,
                pendingAmount, approvedAmount, rejectedAmount
        );
    }

    private Map<UUID, String> loadCenterNames(UUID orgId, List<Expense> list) {
        Set<UUID> centerIds = list.stream()
                .map(Expense::getCenterId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        if (centerIds.isEmpty()) {
            return Map.of();
        }
        Map<UUID, String> map = new HashMap<>();
        for (Center c : centers.findAllById(centerIds)) {
            if (orgId.equals(c.getOrganizationId())) {
                map.put(c.getId(), c.getName());
            }
        }
        return map;
    }

    private ExpenseResponse toResponse(OrgAccess a, Expense e, Map<UUID, String> centerNames, boolean selfApprove) {
        boolean pending = e.getStatus() == ExpenseStatus.PENDING;
        boolean canEdit = pending && a.can(AppModule.EXPENSE, AccessLevel.MANAGE) && ownOrApprover(a, e.getStaffUserId());
        boolean canApprove = pending && a.can(AppModule.REQUEST, AccessLevel.MANAGE)
                && Approvals.mayApprove(a, e.getStaffUserId(), selfApprove);
        String receiptUrl = e.getReceiptFileId() != null ? files.downloadUrl(e.getReceiptFileId()) : null;
        String centerName = e.getCenterId() != null ? centerNames.get(e.getCenterId()) : null;
        return new ExpenseResponse(
                e.getId(),
                e.getOrganizationId(),
                e.getCenterId(),
                centerName,
                e.getStaffUserId(),
                e.getStaffName(),
                e.getExpenseDate(),
                e.getTitle(),
                e.getCategory(),
                e.getAmount(),
                e.getDescription(),
                e.getReceiptFileId(),
                receiptUrl,
                e.getStatus(),
                e.getReviewedByUserId(),
                e.getReviewedByName(),
                e.getReviewedAt(),
                e.getRejectionReason(),
                e.getCreatedAt(),
                canEdit,
                canApprove
        );
    }

    private static String formatName(String first, String last) {
        if (last == null || last.isBlank()) return first;
        return first + " " + last;
    }

    private static String csvCell(String raw) {
        String s = raw == null ? "" : raw;
        if (!s.isEmpty()) {
            char c = s.charAt(0);
            if (c == '=' || c == '+' || c == '-' || c == '@' || c == '\t' || c == '\r') {
                s = "'" + s;
            }
        }
        return "\"" + s.replace("\"", "\"\"") + "\"";
    }
}
