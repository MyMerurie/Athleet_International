package com.athleet.fees.service;

import com.athleet.academy.center.domain.Center;
import com.athleet.academy.center.repository.CenterRepository;
import com.athleet.academy.student.domain.Student;
import com.athleet.academy.student.repository.StudentRepository;
import com.athleet.core.iam.domain.AccessLevel;
import com.athleet.core.iam.domain.AppModule;
import com.athleet.core.iam.service.AccessService;
import com.athleet.core.iam.service.OrgAccess;
import com.athleet.fees.domain.ChequeStatus;
import com.athleet.fees.domain.FeeCheque;
import com.athleet.fees.domain.FeeInvoice;
import com.athleet.fees.domain.FeeSettings;
import com.athleet.fees.domain.InvoiceStatus;
import com.athleet.fees.dto.FeeDtos.FeeSummaryReport;
import com.athleet.fees.repository.FeeChequeRepository;
import com.athleet.fees.repository.FeeInvoiceRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class FeeReportService {

    private static final BigDecimal HUNDRED = new BigDecimal("100.00");

    private final AccessService access;
    private final FeeSettingsService settingsService;
    private final FeeInvoiceRepository invoices;
    private final FeeChequeRepository cheques;
    private final StudentRepository students;
    private final CenterRepository centers;

    public FeeReportService(AccessService access, FeeSettingsService settingsService,
                            FeeInvoiceRepository invoices, FeeChequeRepository cheques,
                            StudentRepository students, CenterRepository centers) {
        this.access = access;
        this.settingsService = settingsService;
        this.invoices = invoices;
        this.cheques = cheques;
        this.students = students;
        this.centers = centers;
    }

    @Transactional(readOnly = true)
    public FeeSummaryReport summary(UUID orgId, LocalDate fromDate, LocalDate toDate) {
        OrgAccess a = access.require(orgId, AppModule.FEES, AccessLevel.VIEW);
        FeeSettings settings = settingsService.loadOrCreate(orgId);
        List<FeeInvoice> list = invoices.findAllForReport(orgId, a.scope(), fromDate, toDate);

        BigDecimal invoiced = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        BigDecimal collected = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        BigDecimal waived = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        BigDecimal writtenOff = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        BigDecimal outstanding = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        BigDecimal taxCollected = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

        for (FeeInvoice inv : list) {
            if (inv.getStatus() == InvoiceStatus.CANCELLED) continue;
            invoiced = invoiced.add(inv.getTotalAmount());
            collected = collected.add(inv.getPaidAmount());
            waived = waived.add(inv.getWaivedAmount());
            if (inv.getStatus() == InvoiceStatus.WRITTEN_OFF) {
                writtenOff = writtenOff.add(inv.balanceDue());
            } else {
                outstanding = outstanding.add(inv.balanceDue());
            }
            if (inv.getStatus() == InvoiceStatus.PAID) {
                taxCollected = taxCollected.add(inv.getTaxAmount());
            }
        }
        BigDecimal revenueShare = collected.multiply(settings.getRevenueSharePercent())
                .divide(HUNDRED, 2, RoundingMode.HALF_UP);

        List<FeeCheque> pendingCheques = cheques.search(orgId, a.scope(), ChequeStatus.PENDING, null, PageRequest.of(0, 100)).getContent();
        BigDecimal pendingChequesAmt = pendingCheques.stream()
                .map(FeeCheque::getAmount)
                .reduce(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP), BigDecimal::add);

        return new FeeSummaryReport(invoiced, collected, waived, writtenOff, outstanding,
                taxCollected, revenueShare, pendingCheques.size(), pendingChequesAmt);
    }

    @Transactional(readOnly = true)
    public String exportInvoicesCsv(UUID orgId, LocalDate fromDate, LocalDate toDate) {
        OrgAccess a = access.require(orgId, AppModule.FEES, AccessLevel.VIEW);
        List<FeeInvoice> list = invoices.findAllForReport(orgId, a.scope(), fromDate, toDate);
        Set<UUID> studentIds = list.stream().map(FeeInvoice::getStudentId).collect(Collectors.toSet());
        Set<UUID> centerIds = list.stream().map(FeeInvoice::getCenterId).collect(Collectors.toSet());
        Map<UUID, Student> studentMap = new HashMap<>();
        if (!studentIds.isEmpty()) students.findByOrganizationIdAndIdIn(orgId, studentIds).forEach(s -> studentMap.put(s.getId(), s));
        Map<UUID, Center> centerMap = new HashMap<>();
        if (!centerIds.isEmpty()) centers.findByIdIn(centerIds).forEach(c -> centerMap.put(c.getId(), c));

        StringBuilder sb = new StringBuilder();
        sb.append("Invoice Number,Financial Year,Type,Student,Center,Description,Base,Discount,Tax,Total,Paid,Waived,Balance,Due Date,Status\n");
        for (FeeInvoice inv : list) {
            Student s = studentMap.get(inv.getStudentId());
            Center c = centerMap.get(inv.getCenterId());
            String sName = s == null ? "" : (s.getLastName() == null ? s.getFirstName() : s.getFirstName() + " " + s.getLastName());
            sb.append(csv(inv.getInvoiceNumber())).append(',')
              .append(csv(inv.getFinancialYear())).append(',')
              .append(csv(inv.getOrderType().name())).append(',')
              .append(csv(sName)).append(',')
              .append(csv(c != null ? c.getName() : "")).append(',')
              .append(csv(inv.getDescription())).append(',')
              .append(inv.getBaseAmount()).append(',')
              .append(inv.getDiscountAmount()).append(',')
              .append(inv.getTaxAmount()).append(',')
              .append(inv.getTotalAmount()).append(',')
              .append(inv.getPaidAmount()).append(',')
              .append(inv.getWaivedAmount()).append(',')
              .append(inv.balanceDue()).append(',')
              .append(inv.effectiveDueDate()).append(',')
              .append(csv(inv.getStatus().name())).append('\n');
        }
        return sb.toString();
    }

    /** Guards against CSV spreadsheet formula injection (=, +, -, @, tab, CR). */
    private static String csv(String value) {
        if (value == null) return "";
        String s = value.replace("\"", "\"\"");
        if (!s.isEmpty()) {
            char first = s.charAt(0);
            if (first == '=' || first == '+' || first == '-' || first == '@' || first == '\t' || first == '\r') {
                s = "'" + s;
            }
        }
        return "\"" + s + "\"";
    }
}
