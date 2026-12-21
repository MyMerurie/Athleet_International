package com.athleet.fees.service;

import com.athleet.academy.center.domain.Center;
import com.athleet.academy.center.repository.CenterRepository;
import com.athleet.academy.common.Text;
import com.athleet.academy.student.domain.Student;
import com.athleet.academy.student.repository.StudentRepository;
import com.athleet.core.audit.service.AuditService;
import com.athleet.core.common.error.BusinessRuleException;
import com.athleet.core.common.error.NotFoundException;
import com.athleet.core.common.paging.PageResponse;
import com.athleet.core.common.paging.Pages;
import com.athleet.core.iam.domain.AccessLevel;
import com.athleet.core.iam.domain.AppModule;
import com.athleet.core.iam.service.AccessService;
import com.athleet.core.iam.service.OrgAccess;
import com.athleet.fees.domain.AssignmentStatus;
import com.athleet.fees.domain.BillingCycle;
import com.athleet.fees.domain.FeeInvoice;
import com.athleet.fees.domain.FeePlan;
import com.athleet.fees.domain.FeeSettings;
import com.athleet.fees.domain.InvoiceStatus;
import com.athleet.fees.domain.OrderType;
import com.athleet.fees.domain.StudentFeeAssignment;
import com.athleet.fees.dto.FeeDtos.AssignFeePlanRequest;
import com.athleet.fees.dto.FeeDtos.CreateInvoiceRequest;
import com.athleet.fees.dto.FeeDtos.ExemptionRequest;
import com.athleet.fees.dto.FeeDtos.ExtendDueDateRequest;
import com.athleet.fees.dto.FeeDtos.InvoiceResponse;
import com.athleet.fees.dto.FeeDtos.StudentFeeAssignmentResponse;
import com.athleet.fees.repository.FeeInvoiceRepository;
import com.athleet.fees.repository.FeePlanRepository;
import com.athleet.fees.repository.StudentFeeAssignmentRepository;
import com.athleet.fees.service.FeeSettingsService.TaxBreakdown;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class FeeBillingService {

    private final AccessService access;
    private final FeeSettingsService settingsService;
    private final FeePlanRepository plans;
    private final StudentFeeAssignmentRepository assignments;
    private final FeeInvoiceRepository invoices;
    private final StudentRepository students;
    private final CenterRepository centers;
    private final AuditService audit;

    public FeeBillingService(AccessService access, FeeSettingsService settingsService, FeePlanRepository plans,
                             StudentFeeAssignmentRepository assignments, FeeInvoiceRepository invoices,
                             StudentRepository students, CenterRepository centers, AuditService audit) {
        this.access = access;
        this.settingsService = settingsService;
        this.plans = plans;
        this.assignments = assignments;
        this.invoices = invoices;
        this.students = students;
        this.centers = centers;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    public List<StudentFeeAssignmentResponse> listAssignments(UUID orgId, UUID studentId, AssignmentStatus status) {
        OrgAccess a = access.require(orgId, AppModule.FEES, AccessLevel.VIEW);
        List<StudentFeeAssignment> list = assignments.search(orgId, a.scope(), studentId, status);
        Map<UUID, Student> studentMap = loadStudents(orgId, list.stream().map(StudentFeeAssignment::getStudentId).collect(Collectors.toSet()));
        Map<UUID, FeePlan> planMap = loadPlans(list.stream().map(StudentFeeAssignment::getFeePlanId).collect(Collectors.toSet()));
        return list.stream().map(x -> toAssignmentDto(x, studentMap.get(x.getStudentId()), planMap.get(x.getFeePlanId()))).toList();
    }

    @Transactional
    public List<InvoiceResponse> assignPlan(UUID orgId, AssignFeePlanRequest req) {
        OrgAccess a = access.require(orgId, AppModule.FEES, AccessLevel.MANAGE);
        Student student = students.findByIdAndOrganizationId(req.studentId(), orgId)
                .orElseThrow(() -> new NotFoundException("Student not found."));
        a.requireCenter(student.getCenterId());
        FeePlan plan = plans.findByIdAndOrganizationId(req.feePlanId(), orgId)
                .orElseThrow(() -> new NotFoundException("Fee plan not found."));
        if (!plan.isActive()) {
            throw new BusinessRuleException("INACTIVE_PLAN", "Cannot assign an inactive fee plan.");
        }

        BigDecimal base = (req.customAmount() != null ? req.customAmount() : plan.getAmount()).setScale(2, RoundingMode.HALF_UP);
        BigDecimal discount = (req.discountAmount() != null ? req.discountAmount() : BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
        if (discount.compareTo(base) > 0) {
            throw new BusinessRuleException("INVALID_DISCOUNT", "Discount cannot exceed plan amount.");
        }

        FeeSettings settings = settingsService.loadOrCreate(orgId);
        String fy = settingsService.currentFinancialYear();
        int n = Math.max(1, req.emiInstallments());
        LocalDate nextDue = nextBillingDate(req.startDate(), plan.getBillingCycle());

        StudentFeeAssignment assignment = assignments.save(new StudentFeeAssignment(
                orgId, student.getId(), student.getCenterId(), plan.getId(),
                req.startDate(), nextDue, plan.getSessionCount(), n, req.customAmount()));

        BigDecimal netBase = base.subtract(discount);
        BigDecimal perInstBase = netBase.divide(BigDecimal.valueOf(n), 2, RoundingMode.DOWN);
        BigDecimal remainderBase = netBase.subtract(perInstBase.multiply(BigDecimal.valueOf(n)));

        BigDecimal perInstDisc = discount.divide(BigDecimal.valueOf(n), 2, RoundingMode.DOWN);
        BigDecimal remainderDisc = discount.subtract(perInstDisc.multiply(BigDecimal.valueOf(n)));

        List<FeeInvoice> created = new ArrayList<>(n);
        for (int i = 1; i <= n; i++) {
            BigDecimal instNet = i == 1 ? perInstBase.add(remainderBase) : perInstBase;
            BigDecimal instDisc = i == 1 ? perInstDisc.add(remainderDisc) : perInstDisc;
            TaxBreakdown tb = settingsService.computeTax(settings, instNet, plan.isTaxApplicable());
            LocalDate dueDate = req.startDate().plusMonths(i - 1L);
            String desc = n > 1
                    ? plan.getName() + " (EMI " + i + "/" + n + ")"
                    : plan.getName();
            created.add(new FeeInvoice(
                    orgId, student.getId(), student.getCenterId(), assignment.getId(),
                    settingsService.nextInvoiceNumber(settings, fy), fy, OrderType.FEE_INVOICE,
                    desc, tb.base().add(instDisc), instDisc, tb.tax(), tb.total(),
                    dueDate, i, n));
        }
        invoices.saveAll(created);
        audit.record(orgId, a.userId(), "FEE_ASSIGNMENT", assignment.getId(), "CREATE",
                "Assigned plan installments=" + n);

        Center center = centers.findByIdAndOrganizationId(student.getCenterId(), orgId).orElse(null);
        return created.stream().map(inv -> toInvoiceDto(inv, student, center)).toList();
    }

    @Transactional
    public StudentFeeAssignmentResponse consumeSession(UUID orgId, UUID assignmentId, int count) {
        OrgAccess a = access.require(orgId, AppModule.FEES, AccessLevel.MANAGE);
        StudentFeeAssignment assign = assignments.findByIdAndOrganizationId(assignmentId, orgId)
                .orElseThrow(() -> new NotFoundException("Fee assignment not found."));
        a.requireCenter(assign.getCenterId());
        assign.consumeSessions(count);
        audit.record(orgId, a.userId(), "FEE_ASSIGNMENT", assignmentId, "CONSUME_SESSION", "Consumed sessions=" + count);
        Student student = students.findByIdAndOrganizationId(assign.getStudentId(), orgId).orElse(null);
        FeePlan plan = plans.findByIdAndOrganizationId(assign.getFeePlanId(), orgId).orElse(null);
        return toAssignmentDto(assign, student, plan);
    }

    @Transactional(readOnly = true)
    public PageResponse<InvoiceResponse> listInvoices(UUID orgId, UUID studentId, InvoiceStatus status, OrderType orderType,
                                                      LocalDate fromDate, LocalDate toDate, String search, int page, int size) {
        OrgAccess a = access.require(orgId, AppModule.FEES, AccessLevel.VIEW);
        Page<FeeInvoice> rows = invoices.search(orgId, a.scope(), studentId, status, orderType, fromDate, toDate,
                Text.likePattern(search), PageRequest.of(Math.max(0, page), Math.min(Math.max(size, 1), Pages.MAX_SIZE)));
        Map<UUID, Student> studentMap = loadStudents(orgId, rows.getContent().stream().map(FeeInvoice::getStudentId).collect(Collectors.toSet()));
        Map<UUID, Center> centerMap = loadCenters(rows.getContent().stream().map(FeeInvoice::getCenterId).collect(Collectors.toSet()));
        return PageResponse.of(rows, inv -> toInvoiceDto(inv, studentMap.get(inv.getStudentId()), centerMap.get(inv.getCenterId())));
    }

    @Transactional
    public InvoiceResponse createInvoice(UUID orgId, CreateInvoiceRequest req) {
        OrgAccess a = access.require(orgId, AppModule.FEES, AccessLevel.MANAGE);
        Student student = students.findByIdAndOrganizationId(req.studentId(), orgId)
                .orElseThrow(() -> new NotFoundException("Student not found."));
        a.requireCenter(student.getCenterId());
        BigDecimal base = req.baseAmount().setScale(2, RoundingMode.HALF_UP);
        BigDecimal discount = (req.discountAmount() != null ? req.discountAmount() : BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
        if (discount.compareTo(base) > 0) {
            throw new BusinessRuleException("INVALID_DISCOUNT", "Discount cannot exceed base amount.");
        }
        FeeSettings settings = settingsService.loadOrCreate(orgId);
        String fy = settingsService.currentFinancialYear();
        TaxBreakdown tb = settingsService.computeTax(settings, base.subtract(discount), req.taxApplicable());

        FeeInvoice inv = invoices.save(new FeeInvoice(
                orgId, student.getId(), student.getCenterId(), null,
                settingsService.nextInvoiceNumber(settings, fy), fy, req.orderType(),
                req.description().trim(), tb.base().add(discount), discount, tb.tax(), tb.total(),
                req.dueDate(), 1, 1));
        audit.record(orgId, a.userId(), "FEE_INVOICE", inv.getId(), "CREATE", "Created " + req.orderType());
        Center center = centers.findByIdAndOrganizationId(student.getCenterId(), orgId).orElse(null);
        return toInvoiceDto(inv, student, center);
    }

    @Transactional
    public InvoiceResponse extendDueDate(UUID orgId, UUID invoiceId, ExtendDueDateRequest req) {
        OrgAccess a = access.require(orgId, AppModule.FEES, AccessLevel.MANAGE);
        FeeInvoice inv = loadScopedInvoice(orgId, invoiceId, a);
        inv.extendDueDate(req.newDueDate(), req.reason().trim());
        audit.record(orgId, a.userId(), "FEE_INVOICE", invoiceId, "EXTEND_DUE_DATE", "Extended due date");
        return toDtoWithLookups(orgId, inv);
    }

    @Transactional
    public InvoiceResponse applyExemption(UUID orgId, UUID invoiceId, ExemptionRequest req) {
        OrgAccess a = access.require(orgId, AppModule.FEES, AccessLevel.MANAGE);
        FeeInvoice inv = loadScopedInvoice(orgId, invoiceId, a);
        inv.applyExemption(req.waiveAmount(), req.reason().trim());
        audit.record(orgId, a.userId(), "FEE_INVOICE", invoiceId, "EXEMPTION", "Applied fee exemption");
        return toDtoWithLookups(orgId, inv);
    }

    @Transactional
    public InvoiceResponse writeOff(UUID orgId, UUID invoiceId, String reason) {
        OrgAccess a = access.require(orgId, AppModule.FEES, AccessLevel.MANAGE);
        FeeInvoice inv = loadScopedInvoice(orgId, invoiceId, a);
        inv.writeOff(reason.trim());
        audit.record(orgId, a.userId(), "FEE_INVOICE", invoiceId, "WRITE_OFF", "Written off invoice");
        return toDtoWithLookups(orgId, inv);
    }

    @Transactional
    public InvoiceResponse revertWriteOff(UUID orgId, UUID invoiceId) {
        OrgAccess a = access.require(orgId, AppModule.FEES, AccessLevel.MANAGE);
        FeeInvoice inv = loadScopedInvoice(orgId, invoiceId, a);
        inv.revertWriteOff();
        audit.record(orgId, a.userId(), "FEE_INVOICE", invoiceId, "REVERT_WRITE_OFF", "Reverted write-off");
        return toDtoWithLookups(orgId, inv);
    }

    @Transactional
    public InvoiceResponse cancelInvoice(UUID orgId, UUID invoiceId) {
        OrgAccess a = access.require(orgId, AppModule.FEES, AccessLevel.MANAGE);
        FeeInvoice inv = loadScopedInvoice(orgId, invoiceId, a);
        inv.cancel();
        audit.record(orgId, a.userId(), "FEE_INVOICE", invoiceId, "CANCEL", "Cancelled invoice");
        return toDtoWithLookups(orgId, inv);
    }

    private FeeInvoice loadScopedInvoice(UUID orgId, UUID invoiceId, OrgAccess a) {
        FeeInvoice inv = invoices.findByIdAndOrganizationId(invoiceId, orgId)
                .orElseThrow(() -> new NotFoundException("Invoice not found."));
        a.requireCenter(inv.getCenterId());
        return inv;
    }

    private InvoiceResponse toDtoWithLookups(UUID orgId, FeeInvoice inv) {
        Student s = students.findByIdAndOrganizationId(inv.getStudentId(), orgId).orElse(null);
        Center c = centers.findByIdAndOrganizationId(inv.getCenterId(), orgId).orElse(null);
        return toInvoiceDto(inv, s, c);
    }

    private Map<UUID, Student> loadStudents(UUID orgId, Set<UUID> ids) {
        if (ids.isEmpty()) return Map.of();
        Map<UUID, Student> map = new HashMap<>();
        students.findByOrganizationIdAndIdIn(orgId, ids).forEach(s -> map.put(s.getId(), s));
        return map;
    }

    private Map<UUID, Center> loadCenters(Set<UUID> ids) {
        if (ids.isEmpty()) return Map.of();
        Map<UUID, Center> map = new HashMap<>();
        centers.findByIdIn(ids).forEach(c -> map.put(c.getId(), c));
        return map;
    }

    private Map<UUID, FeePlan> loadPlans(Set<UUID> ids) {
        if (ids.isEmpty()) return Map.of();
        Map<UUID, FeePlan> map = new HashMap<>();
        plans.findAllById(ids).forEach(p -> map.put(p.getId(), p));
        return map;
    }

    private static LocalDate nextBillingDate(LocalDate start, BillingCycle cycle) {
        return switch (cycle) {
            case MONTHLY -> start.plusMonths(1);
            case QUARTERLY -> start.plusMonths(3);
            case HALF_YEARLY -> start.plusMonths(6);
            case ANNUAL -> start.plusYears(1);
            case ONE_TIME, SESSION_PACK -> start;
        };
    }

    private static StudentFeeAssignmentResponse toAssignmentDto(StudentFeeAssignment a, Student s, FeePlan p) {
        String sName = s == null ? "Student" : (s.getLastName() == null || s.getLastName().isBlank() ? s.getFirstName() : s.getFirstName() + " " + s.getLastName());
        return new StudentFeeAssignmentResponse(
                a.getId(), a.getStudentId(), sName, a.getCenterId(), a.getFeePlanId(),
                p != null ? p.getName() : "Fee Plan", p != null ? p.getBillingCycle() : BillingCycle.ONE_TIME,
                a.getStartDate(), a.getNextDueDate(), a.getTotalSessions(), a.getUsedSessions(),
                a.remainingSessions(), a.getEmiInstallments(), a.getCustomAmount(), a.getStatus());
    }

    public static InvoiceResponse toInvoiceDto(FeeInvoice inv, Student s, Center c) {
        String sName = s == null ? "Student" : (s.getLastName() == null || s.getLastName().isBlank() ? s.getFirstName() : s.getFirstName() + " " + s.getLastName());
        return new InvoiceResponse(
                inv.getId(), inv.getStudentId(), sName, s != null ? s.getStudentNo() : 0L,
                inv.getCenterId(), c != null ? c.getName() : "", inv.getAssignmentId(),
                inv.getInvoiceNumber(), inv.getFinancialYear(), inv.getOrderType(), inv.getDescription(),
                inv.getBaseAmount(), inv.getDiscountAmount(), inv.getTaxAmount(), inv.getTotalAmount(),
                inv.getPaidAmount(), inv.getWaivedAmount(), inv.balanceDue(),
                inv.getDueDate(), inv.getExtendedDueDate(), inv.getExtensionReason(),
                inv.getExemptionReason(), inv.getWriteOffReason(),
                inv.getInstallmentNo(), inv.getInstallmentTotal(), inv.getStatus(), inv.getCreatedAt());
    }
}
