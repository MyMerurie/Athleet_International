package com.athleet.academy.request.service;

import com.athleet.academy.center.domain.ActiveStatus;
import com.athleet.academy.center.domain.Batch;
import com.athleet.academy.center.domain.Center;
import com.athleet.academy.center.repository.BatchRepository;
import com.athleet.academy.center.repository.CenterRepository;
import com.athleet.academy.common.Approvals;
import com.athleet.academy.common.Text;
import com.athleet.academy.expense.domain.Expense;
import com.athleet.academy.expense.domain.ExpenseStatus;
import com.athleet.academy.expense.dto.ExpenseDtos.ExpenseListResponse;
import com.athleet.academy.expense.dto.ExpenseDtos.ExpenseResponse;
import com.athleet.academy.expense.dto.ExpenseDtos.StaffOption;
import com.athleet.academy.expense.repository.ExpenseRepository;
import com.athleet.academy.expense.service.ExpenseService;
import com.athleet.academy.request.domain.DeleteRequest;
import com.athleet.academy.request.domain.DeleteTargetType;
import com.athleet.academy.request.domain.ItemRequest;
import com.athleet.academy.request.domain.ItemRequestLine;
import com.athleet.academy.request.domain.ItemRequestTypes;
import com.athleet.academy.request.domain.RequestStatus;
import com.athleet.academy.request.dto.RequestDtos.CreateDeleteRequest;
import com.athleet.academy.request.dto.RequestDtos.CreateItemRequest;
import com.athleet.academy.request.dto.RequestDtos.DeleteRequestResponse;
import com.athleet.academy.request.dto.RequestDtos.ItemLineRequest;
import com.athleet.academy.request.dto.RequestDtos.ItemLineResponse;
import com.athleet.academy.request.dto.RequestDtos.ItemRequestResponse;
import com.athleet.academy.request.dto.RequestDtos.ReviewRequest;
import com.athleet.academy.request.dto.RequestDtos.TargetOption;
import com.athleet.academy.request.repository.DeleteRequestRepository;
import com.athleet.academy.request.repository.ItemRequestLineRepository;
import com.athleet.academy.request.repository.ItemRequestRepository;
import com.athleet.academy.student.domain.Student;
import com.athleet.academy.student.domain.StudentHistoryEvent;
import com.athleet.academy.student.domain.StudentStatus;
import com.athleet.academy.student.repository.StudentRepository;
import com.athleet.academy.student.service.StudentHistoryService;
import com.athleet.core.audit.service.AuditService;
import com.athleet.core.common.error.BusinessRuleException;
import com.athleet.core.common.error.ConflictException;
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
import jakarta.persistence.EntityManager;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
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
public class RequestService {

    private final AccessService access;
    private final ExpenseService expenseService;
    private final ExpenseRepository expenses;
    private final DeleteRequestRepository deleteRequests;
    private final ItemRequestRepository itemRequests;
    private final ItemRequestLineRepository itemRequestLines;
    private final StudentRepository students;
    private final StudentHistoryService studentHistory;
    private final CenterRepository centers;
    private final BatchRepository batches;
    private final AppUserRepository users;
    private final AuditService audit;
    private final EntityManager em;
    private final Approvals approvals;

    public RequestService(AccessService access, ExpenseService expenseService, ExpenseRepository expenses,
                          DeleteRequestRepository deleteRequests, ItemRequestRepository itemRequests,
                          ItemRequestLineRepository itemRequestLines, StudentRepository students,
                          StudentHistoryService studentHistory, CenterRepository centers, BatchRepository batches,
                          AppUserRepository users, AuditService audit, EntityManager em, Approvals approvals) {
        this.access = access;
        this.expenseService = expenseService;
        this.expenses = expenses;
        this.deleteRequests = deleteRequests;
        this.itemRequests = itemRequests;
        this.itemRequestLines = itemRequestLines;
        this.students = students;
        this.studentHistory = studentHistory;
        this.centers = centers;
        this.batches = batches;
        this.users = users;
        this.audit = audit;
        this.em = em;
        this.approvals = approvals;
    }

    @Transactional(readOnly = true)
    public ExpenseListResponse listExpenseRequests(UUID orgId, UUID staffUserId, ExpenseStatus status,
                                                   LocalDate fromDate, LocalDate toDate, String search,
                                                   int page, int size) {
        OrgAccess a = access.require(orgId, AppModule.REQUEST, AccessLevel.VIEW);
        return expenseService.listWithAccess(a, staffUserId, status, fromDate, toDate, search, page, size);
    }

    @Transactional(readOnly = true)
    public List<StaffOption> expenseStaffOptions(UUID orgId) {
        OrgAccess a = access.require(orgId, AppModule.REQUEST, AccessLevel.VIEW);
        return expenseService.staffOptionsWithAccess(a);
    }

    @Transactional
    public ExpenseResponse reviewExpenseRequest(UUID orgId, UUID expenseId, ReviewRequest req) {
        OrgAccess a = access.require(orgId, AppModule.REQUEST, AccessLevel.MANAGE);
        Expense expense = expenses.findByIdAndOrganizationId(expenseId, orgId)
                .orElseThrow(() -> new NotFoundException("Expense request not found."));
        a.requireCenter(expense.getCenterId());

        if (expense.getStatus() != ExpenseStatus.PENDING) {
            throw new BusinessRuleException("EXPENSE_ALREADY_REVIEWED", "This expense has already been reviewed.");
        }

        boolean approved = Boolean.TRUE.equals(req.approved());
        if (!approved && (req.reason() == null || req.reason().trim().length() < 3)) {
            throw new BusinessRuleException("REASON_REQUIRED", "Please provide a reason when rejecting an expense.");
        }
        if (approved) {
            approvals.requireNotOwnRequest(a, expense.getStaffUserId());
        }

        AppUser reviewer = users.findById(a.userId())
                .orElseThrow(() -> new NotFoundException("Reviewer not found."));

        expense.setStatus(approved ? ExpenseStatus.APPROVED : ExpenseStatus.REJECTED);
        expense.setReviewedByUserId(reviewer.getId());
        expense.setReviewedByName(reviewer.fullName());
        expense.setReviewedAt(Instant.now());
        expense.setRejectionReason(approved ? null : req.reason().trim());

        Expense saved = expenses.save(expense);
        audit.record(orgId, a.userId(), "EXPENSE", saved.getId(), approved ? "APPROVED" : "REJECTED", null);

        return expenseService.toResponse(a, saved);
    }

    @Transactional(readOnly = true)
    public PageResponse<DeleteRequestResponse> listDeleteRequests(UUID orgId, DeleteTargetType targetType,
                                                                  RequestStatus status, String search,
                                                                  int page, int size) {
        OrgAccess a = access.require(orgId, AppModule.REQUEST, AccessLevel.VIEW);
        int boundedSize = Math.min(Math.max(size, 1), Pages.MAX_SIZE);
        int boundedPage = Math.max(page, 0);

        Specification<DeleteRequest> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.equal(root.get("organizationId"), orgId));
            if (!a.allCenters()) {
                predicates.add(root.get("centerId").in(a.scope().ids()));
            }
            if (targetType != null) {
                predicates.add(cb.equal(root.get("targetType"), targetType));
            }
            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            if (search != null && !search.isBlank()) {
                String like = Text.likePattern(search);
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("targetLabel")), like, '\\'),
                        cb.like(cb.lower(root.get("requestedByName")), like, '\\'),
                        cb.like(cb.lower(root.get("reason")), like, '\\')
                ));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        Page<DeleteRequest> result = deleteRequests.findAll(
                spec, PageRequest.of(boundedPage, boundedSize, Sort.by(Sort.Order.desc("createdAt"))));
        Map<UUID, String> centerNames = loadCenterNames(orgId, result.getContent());
        boolean selfApprove = approvals.canSelfApprove(a);
        return PageResponse.of(result, dr -> toResponse(a, dr, centerNames, selfApprove));
    }

    @Transactional
    public DeleteRequestResponse createDeleteRequest(UUID orgId, CreateDeleteRequest req) {
        OrgAccess a = access.require(orgId, AppModule.REQUEST, AccessLevel.MANAGE);
        TargetInfo target = resolveTarget(orgId, a, req.targetType(), req.targetId());

        if (deleteRequests.existsByOrganizationIdAndTargetTypeAndTargetIdAndStatus(
                orgId, req.targetType(), req.targetId(), RequestStatus.PENDING)) {
            throw new ConflictException("A pending delete request already exists for this record.");
        }

        AppUser requester = users.findById(a.userId())
                .orElseThrow(() -> new NotFoundException("User not found."));

        DeleteRequest dr = new DeleteRequest();
        dr.setOrganizationId(orgId);
        dr.setCenterId(target.centerId());
        dr.setTargetType(req.targetType());
        dr.setTargetId(req.targetId());
        dr.setTargetLabel(target.label());
        dr.setReason(req.reason().trim());
        dr.setRequestedByUserId(requester.getId());
        dr.setRequestedByName(requester.fullName());
        dr.setStatus(RequestStatus.PENDING);

        DeleteRequest saved = deleteRequests.save(dr);
        audit.record(orgId, a.userId(), "DELETE_REQUEST", saved.getId(), "CREATED", null);
        Map<UUID, String> centerNames = loadCenterNames(orgId, List.of(saved));
        return toResponse(a, saved, centerNames, approvals.canSelfApprove(a));
    }

    @Transactional
    public DeleteRequestResponse reviewDeleteRequest(UUID orgId, UUID requestId, ReviewRequest req) {
        OrgAccess a = access.require(orgId, AppModule.REQUEST, AccessLevel.MANAGE);
        DeleteRequest dr = deleteRequests.findByIdAndOrganizationId(requestId, orgId)
                .orElseThrow(() -> new NotFoundException("Delete request not found."));
        a.requireCenter(dr.getCenterId());

        if (dr.getStatus() != RequestStatus.PENDING) {
            throw new BusinessRuleException("REQUEST_ALREADY_REVIEWED", "This delete request has already been reviewed.");
        }

        boolean approved = Boolean.TRUE.equals(req.approved());
        if (!approved && (req.reason() == null || req.reason().trim().length() < 3)) {
            throw new BusinessRuleException("REASON_REQUIRED", "Please provide a reason when rejecting a request.");
        }

        if (approved) {
            // Raising a request needs no right over the record; approving it carries out the change, so it does.
            if (!a.can(moduleFor(dr.getTargetType()), AccessLevel.MANAGE)) {
                throw new ForbiddenException("Missing permission to approve a " + dr.getTargetType() + " delete request");
            }
            approvals.requireNotOwnRequest(a, dr.getRequestedByUserId());
            executeDelete(orgId, a, dr);
        }

        AppUser reviewer = users.findById(a.userId())
                .orElseThrow(() -> new NotFoundException("Reviewer not found."));
        dr.setStatus(approved ? RequestStatus.APPROVED : RequestStatus.REJECTED);
        dr.setReviewedByUserId(reviewer.getId());
        dr.setReviewedByName(reviewer.fullName());
        dr.setReviewedAt(Instant.now());
        dr.setReviewNote(req.reason() != null && !req.reason().isBlank() ? req.reason().trim() : null);

        DeleteRequest saved = deleteRequests.save(dr);
        audit.record(orgId, a.userId(), "DELETE_REQUEST", saved.getId(), approved ? "APPROVED" : "REJECTED", null);
        Map<UUID, String> centerNames = loadCenterNames(orgId, List.of(saved));
        return toResponse(a, saved, centerNames, approvals.canSelfApprove(a));
    }

    @Transactional(readOnly = true)
    public List<TargetOption> targetOptions(UUID orgId, DeleteTargetType targetType, String search) {
        OrgAccess a = access.require(orgId, AppModule.REQUEST, AccessLevel.VIEW);
        String like = search != null && !search.isBlank() ? Text.likePattern(search) : null;

        return switch (targetType) {
            case STUDENT -> {
                StringBuilder jpql = new StringBuilder("""
                        select s.id, s.firstName, s.lastName, s.uniqueId
                        from Student s
                        where s.organizationId = :orgId
                          and s.status <> :deregistered
                        """);
                if (!a.allCenters()) jpql.append(" and s.centerId in :centerIds");
                if (like != null) {
                    jpql.append(" and (lower(concat(s.firstName, ' ', coalesce(s.lastName, ''))) like :like or lower(coalesce(s.uniqueId, '')) like :like)");
                }
                jpql.append(" order by s.firstName, s.lastName");
                var q = em.createQuery(jpql.toString(), Object[].class)
                        .setParameter("orgId", orgId)
                        .setParameter("deregistered", StudentStatus.DEREGISTERED)
                        .setMaxResults(50);
                if (!a.allCenters()) q.setParameter("centerIds", a.scope().ids());
                if (like != null) q.setParameter("like", like);
                yield q.getResultList().stream().map(r -> {
                    String name = (r[2] == null || ((String) r[2]).isBlank())
                            ? (String) r[1]
                            : r[1] + " " + r[2];
                    String uid = (String) r[3];
                    String label = (uid != null && !uid.isBlank()) ? name + " (" + uid + ")" : name;
                    return new TargetOption((UUID) r[0], label);
                }).toList();
            }
            case CENTER -> {
                StringBuilder jpql = new StringBuilder("""
                        select c.id, c.name
                        from Center c
                        where c.organizationId = :orgId
                          and c.status = :activeStatus
                        """);
                if (!a.allCenters()) jpql.append(" and c.id in :centerIds");
                if (like != null) jpql.append(" and lower(c.name) like :like");
                jpql.append(" order by c.name");
                var q = em.createQuery(jpql.toString(), Object[].class)
                        .setParameter("orgId", orgId)
                        .setParameter("activeStatus", ActiveStatus.ACTIVE)
                        .setMaxResults(50);
                if (!a.allCenters()) q.setParameter("centerIds", a.scope().ids());
                if (like != null) q.setParameter("like", like);
                yield q.getResultList().stream()
                        .map(r -> new TargetOption((UUID) r[0], (String) r[1]))
                        .toList();
            }
            case BATCH -> {
                StringBuilder jpql = new StringBuilder("""
                        select b.id, b.name, c.name
                        from Batch b, Center c
                        where b.centerId = c.id
                          and b.organizationId = :orgId
                          and b.status = :activeStatus
                        """);
                if (!a.allCenters()) jpql.append(" and b.centerId in :centerIds");
                if (like != null) jpql.append(" and (lower(b.name) like :like or lower(c.name) like :like)");
                jpql.append(" order by c.name, b.name");
                var q = em.createQuery(jpql.toString(), Object[].class)
                        .setParameter("orgId", orgId)
                        .setParameter("activeStatus", ActiveStatus.ACTIVE)
                        .setMaxResults(50);
                if (!a.allCenters()) q.setParameter("centerIds", a.scope().ids());
                if (like != null) q.setParameter("like", like);
                yield q.getResultList().stream()
                        .map(r -> new TargetOption((UUID) r[0], r[1] + " — " + r[2]))
                        .toList();
            }
        };
    }

    private TargetInfo resolveTarget(UUID orgId, OrgAccess a, DeleteTargetType type, UUID targetId) {
        return switch (type) {
            case STUDENT -> {
                Student s = students.findByIdAndOrganizationId(targetId, orgId)
                        .orElseThrow(() -> new NotFoundException("Student not found."));
                a.requireCenter(s.getCenterId());
                if (s.getStatus() == StudentStatus.DEREGISTERED) {
                    throw new BusinessRuleException("ALREADY_DEREGISTERED", "Student is already deregistered.");
                }
                String fullName = (s.getLastName() == null || s.getLastName().isBlank())
                        ? s.getFirstName()
                        : s.getFirstName() + " " + s.getLastName();
                yield new TargetInfo(s.getCenterId(), fullName);
            }
            case CENTER -> {
                Center c = centers.findByIdAndOrganizationId(targetId, orgId)
                        .orElseThrow(() -> new NotFoundException("Center not found."));
                a.requireCenter(c.getId());
                if (c.getStatus() != ActiveStatus.ACTIVE) {
                    throw new BusinessRuleException("ALREADY_INACTIVE", "Center is already inactive.");
                }
                yield new TargetInfo(c.getId(), c.getName());
            }
            case BATCH -> {
                Batch b = batches.findByIdAndOrganizationId(targetId, orgId)
                        .orElseThrow(() -> new NotFoundException("Batch not found."));
                a.requireCenter(b.getCenterId());
                if (b.getStatus() != ActiveStatus.ACTIVE) {
                    throw new BusinessRuleException("ALREADY_INACTIVE", "Batch is already inactive.");
                }
                yield new TargetInfo(b.getCenterId(), b.getName());
            }
        };
    }

    private void executeDelete(UUID orgId, OrgAccess a, DeleteRequest dr) {
        switch (dr.getTargetType()) {
            case STUDENT -> {
                Student s = students.findByIdAndOrganizationId(dr.getTargetId(), orgId)
                        .orElseThrow(() -> new NotFoundException("Student not found."));
                a.requireCenter(s.getCenterId());
                if (s.getStatus() != StudentStatus.DEREGISTERED) {
                    s.deregister(dr.getReason());
                    audit.record(orgId, a.userId(), "STUDENT", s.getId(), "DEREGISTER", null);
                    studentHistory.record(orgId, s.getId(), a.userId(), StudentHistoryEvent.DEREGISTERED);
                }
            }
            case CENTER -> {
                Center c = centers.findByIdAndOrganizationId(dr.getTargetId(), orgId)
                        .orElseThrow(() -> new NotFoundException("Center not found."));
                a.requireCenter(c.getId());
                if (c.getStatus() == ActiveStatus.ACTIVE) {
                    c.setStatus(ActiveStatus.INACTIVE);
                    audit.record(orgId, a.userId(), "CENTER", c.getId(), "DEACTIVATE", null);
                }
            }
            case BATCH -> {
                Batch b = batches.findByIdAndOrganizationId(dr.getTargetId(), orgId)
                        .orElseThrow(() -> new NotFoundException("Batch not found."));
                a.requireCenter(b.getCenterId());
                if (b.getStatus() == ActiveStatus.ACTIVE) {
                    b.setStatus(ActiveStatus.INACTIVE);
                    audit.record(orgId, a.userId(), "BATCH", b.getId(), "DEACTIVATE", null);
                }
            }
        }
    }

    private Map<UUID, String> loadCenterNames(UUID orgId, List<DeleteRequest> list) {
        Set<UUID> centerIds = list.stream()
                .map(DeleteRequest::getCenterId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        if (centerIds.isEmpty()) return Map.of();
        Map<UUID, String> map = new HashMap<>();
        for (Center c : centers.findAllById(centerIds)) {
            if (orgId.equals(c.getOrganizationId())) {
                map.put(c.getId(), c.getName());
            }
        }
        return map;
    }

    private static AppModule moduleFor(DeleteTargetType type) {
        return switch (type) {
            case STUDENT -> AppModule.STUDENT;
            case CENTER, BATCH -> AppModule.CENTER;
        };
    }

    private DeleteRequestResponse toResponse(OrgAccess a, DeleteRequest dr, Map<UUID, String> centerNames,
                                             boolean selfApprove) {
        boolean canApprove = dr.getStatus() == RequestStatus.PENDING
                && a.can(AppModule.REQUEST, AccessLevel.MANAGE)
                && a.can(moduleFor(dr.getTargetType()), AccessLevel.MANAGE)
                && Approvals.mayApprove(a, dr.getRequestedByUserId(), selfApprove);
        String centerName = dr.getCenterId() != null ? centerNames.get(dr.getCenterId()) : null;
        return new DeleteRequestResponse(
                dr.getId(), dr.getOrganizationId(), dr.getCenterId(), centerName,
                dr.getTargetType(), dr.getTargetId(), dr.getTargetLabel(), dr.getReason(),
                dr.getRequestedByUserId(), dr.getRequestedByName(), dr.getStatus(),
                dr.getReviewedByUserId(), dr.getReviewedByName(), dr.getReviewedAt(),
                dr.getReviewNote(), dr.getCreatedAt(), canApprove
        );
    }

    @Transactional(readOnly = true)
    public PageResponse<ItemRequestResponse> listItemRequests(UUID orgId, RequestStatus status, String search,
                                                              int page, int size) {
        OrgAccess a = access.require(orgId, AppModule.REQUEST, AccessLevel.VIEW);
        int boundedSize = Math.min(Math.max(size, 1), Pages.MAX_SIZE);
        int boundedPage = Math.max(page, 0);

        Specification<ItemRequest> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.equal(root.get("organizationId"), orgId));
            if (!a.allCenters()) {
                predicates.add(root.get("centerId").in(a.scope().ids()));
            }
            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            if (search != null && !search.isBlank()) {
                String like = Text.likePattern(search);
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("requestFor")), like, '\\'),
                        cb.like(cb.lower(root.get("requestedByName")), like, '\\'),
                        cb.like(cb.lower(coalesceStr(cb, root.get("notes"))), like, '\\')
                ));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        Page<ItemRequest> result = itemRequests.findAll(
                spec, PageRequest.of(boundedPage, boundedSize, Sort.by(Sort.Order.desc("createdAt"))));
        List<UUID> ids = result.getContent().stream().map(ItemRequest::getId).toList();
        Map<UUID, List<ItemRequestLine>> linesByReq = ids.isEmpty()
                ? Map.of()
                : itemRequestLines.findByItemRequestIdIn(ids).stream()
                        .collect(Collectors.groupingBy(ItemRequestLine::getItemRequestId));
        Map<UUID, String> centerNames = loadCenterNamesByIds(orgId, result.getContent().stream()
                .map(ItemRequest::getCenterId).filter(Objects::nonNull).collect(Collectors.toSet()));

        boolean selfApprove = approvals.canSelfApprove(a);
        return PageResponse.of(result,
                ir -> toItemResponse(a, ir, linesByReq.getOrDefault(ir.getId(), List.of()), centerNames, selfApprove));
    }

    @Transactional
    public ItemRequestResponse createItemRequest(UUID orgId, CreateItemRequest req) {
        OrgAccess a = access.require(orgId, AppModule.REQUEST, AccessLevel.MANAGE);
        UUID centerId = req.centerId();
        if (!a.allCenters()) {
            // A class or cluster role raises requests for one of its own classes (its only one when it names none).
            if (centerId != null) {
                a.requireCenter(centerId);
            } else {
                centerId = a.fixedCenter();
                if (centerId == null) {
                    throw new BusinessRuleException("CENTER_REQUIRED", "Choose the class for this request.");
                }
            }
        }
        if (centerId != null) {
            centers.findByIdAndOrganizationId(centerId, orgId)
                    .orElseThrow(() -> new NotFoundException("Center not found."));
        }

        AppUser requester = users.findById(a.userId())
                .orElseThrow(() -> new NotFoundException("User not found."));

        ItemRequest ir = new ItemRequest();
        ir.setOrganizationId(orgId);
        ir.setCenterId(centerId);
        ir.setRequestFor(req.requestFor().trim());
        ir.setNotes(req.notes() != null && !req.notes().isBlank() ? req.notes().trim() : null);
        ir.setRequestedByUserId(requester.getId());
        ir.setRequestedByName(requester.fullName());
        ir.setStatus(RequestStatus.PENDING);

        ItemRequest saved = itemRequests.save(ir);

        List<ItemRequestLine> lines = new ArrayList<>(req.items().size());
        for (ItemLineRequest lineReq : req.items()) {
            ItemRequestLine line = new ItemRequestLine();
            line.setItemRequestId(saved.getId());
            line.setItemName(lineReq.item().trim());
            line.setItemSize(lineReq.size() != null && !lineReq.size().isBlank() ? lineReq.size().trim() : null);
            line.setQuantity(lineReq.qty());
            line.setDescription(lineReq.desc() != null && !lineReq.desc().isBlank() ? lineReq.desc().trim() : null);
            lines.add(line);
        }
        List<ItemRequestLine> savedLines = itemRequestLines.saveAll(lines);

        audit.record(orgId, a.userId(), "ITEM_REQUEST", saved.getId(), "CREATED", null);
        Map<UUID, String> centerNames = saved.getCenterId() != null
                ? loadCenterNamesByIds(orgId, Set.of(saved.getCenterId()))
                : Map.of();
        return toItemResponse(a, saved, savedLines, centerNames, approvals.canSelfApprove(a));
    }

    @Transactional
    public ItemRequestResponse reviewItemRequest(UUID orgId, UUID requestId, ReviewRequest req) {
        OrgAccess a = access.require(orgId, AppModule.REQUEST, AccessLevel.MANAGE);
        ItemRequest ir = itemRequests.findByIdAndOrganizationId(requestId, orgId)
                .orElseThrow(() -> new NotFoundException("Item request not found."));
        a.requireCenter(ir.getCenterId());

        if (ir.getStatus() != RequestStatus.PENDING) {
            throw new BusinessRuleException("REQUEST_ALREADY_REVIEWED", "This request has already been reviewed.");
        }

        boolean approved = Boolean.TRUE.equals(req.approved());
        if (!approved && (req.reason() == null || req.reason().trim().length() < 3)) {
            throw new BusinessRuleException("REASON_REQUIRED", "Please provide a reason when rejecting a request.");
        }

        if (approved) {
            approvals.requireNotOwnRequest(a, ir.getRequestedByUserId());
        }

        AppUser reviewer = users.findById(a.userId())
                .orElseThrow(() -> new NotFoundException("Reviewer not found."));
        ir.setStatus(approved ? RequestStatus.APPROVED : RequestStatus.REJECTED);
        ir.setReviewedByUserId(reviewer.getId());
        ir.setReviewedByName(reviewer.fullName());
        ir.setReviewedAt(Instant.now());
        ir.setReviewNote(req.reason() != null && !req.reason().isBlank() ? req.reason().trim() : null);

        ItemRequest saved = itemRequests.save(ir);
        audit.record(orgId, a.userId(), "ITEM_REQUEST", saved.getId(), approved ? "APPROVED" : "REJECTED", null);

        List<ItemRequestLine> lines = itemRequestLines.findByItemRequestIdIn(List.of(saved.getId()));
        Map<UUID, String> centerNames = saved.getCenterId() != null
                ? loadCenterNamesByIds(orgId, Set.of(saved.getCenterId()))
                : Map.of();
        return toItemResponse(a, saved, lines, centerNames, approvals.canSelfApprove(a));
    }

    private static jakarta.persistence.criteria.Expression<String> coalesceStr(
            jakarta.persistence.criteria.CriteriaBuilder cb,
            jakarta.persistence.criteria.Path<String> path) {
        return cb.coalesce(path, "");
    }

    private Map<UUID, String> loadCenterNamesByIds(UUID orgId, Set<UUID> centerIds) {
        if (centerIds.isEmpty()) return Map.of();
        Map<UUID, String> map = new HashMap<>();
        for (Center c : centers.findAllById(centerIds)) {
            if (orgId.equals(c.getOrganizationId())) {
                map.put(c.getId(), c.getName());
            }
        }
        return map;
    }

    @Transactional(readOnly = true)
    public List<String> itemTypes(UUID orgId) {
        access.require(orgId, AppModule.REQUEST, AccessLevel.VIEW);
        return ItemRequestTypes.ALL;
    }

    private ItemRequestResponse toItemResponse(OrgAccess a, ItemRequest ir, List<ItemRequestLine> lines,
                                               Map<UUID, String> centerNames, boolean selfApprove) {
        boolean canApprove = ir.getStatus() == RequestStatus.PENDING
                && a.can(AppModule.REQUEST, AccessLevel.MANAGE)
                && Approvals.mayApprove(a, ir.getRequestedByUserId(), selfApprove);
        String centerName = ir.getCenterId() != null ? centerNames.get(ir.getCenterId()) : null;
        List<ItemLineResponse> lineDtos = lines.stream()
                .map(l -> new ItemLineResponse(l.getId(), l.getItemName(), l.getItemSize(), l.getQuantity(), l.getDescription()))
                .toList();
        return new ItemRequestResponse(
                ir.getId(), ir.getOrganizationId(), ir.getCenterId(), centerName,
                ir.getRequestFor(), ir.getNotes(), lineDtos,
                ir.getRequestedByUserId(), ir.getRequestedByName(), ir.getStatus(),
                ir.getReviewedByUserId(), ir.getReviewedByName(), ir.getReviewedAt(),
                ir.getReviewNote(), ir.getCreatedAt(), canApprove
        );
    }

    private record TargetInfo(UUID centerId, String label) {}
}
