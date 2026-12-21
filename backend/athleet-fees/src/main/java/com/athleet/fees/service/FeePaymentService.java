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
import com.athleet.core.notification.domain.MessageChannel;
import com.athleet.core.notification.domain.NotificationKey;
import com.athleet.core.notification.domain.NotificationSetting;
import com.athleet.core.notification.service.MessageSender;
import com.athleet.core.notification.service.NotificationSettingService;
import com.athleet.core.notification.service.OutboundMessage;
import com.athleet.core.organization.domain.Organization;
import com.athleet.core.organization.repository.OrganizationRepository;
import com.athleet.fees.domain.ChequeStatus;
import com.athleet.fees.domain.FeeCheque;
import com.athleet.fees.domain.FeeInvoice;
import com.athleet.fees.domain.FeePayment;
import com.athleet.fees.domain.FeeSettings;
import com.athleet.fees.domain.PaymentMode;
import com.athleet.fees.domain.PaymentStatus;
import com.athleet.fees.dto.FeeDtos.ChequeResponse;
import com.athleet.fees.dto.FeeDtos.ManualPaymentRequest;
import com.athleet.fees.dto.FeeDtos.OnlineOrderRequest;
import com.athleet.fees.dto.FeeDtos.OnlineOrderResponse;
import com.athleet.fees.dto.FeeDtos.PaymentResponse;
import com.athleet.fees.dto.FeeDtos.ReceiptResponse;
import com.athleet.fees.dto.FeeDtos.VerifyOnlinePaymentRequest;
import com.athleet.fees.gateway.PaymentGateway;
import com.athleet.fees.gateway.PaymentGateway.GatewayOrder;
import com.athleet.fees.repository.FeeChequeRepository;
import com.athleet.fees.repository.FeeInvoiceRepository;
import com.athleet.fees.repository.FeePaymentRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class FeePaymentService {

    private final AccessService access;
    private final FeeSettingsService settingsService;
    private final FeeInvoiceRepository invoices;
    private final FeePaymentRepository payments;
    private final FeeChequeRepository cheques;
    private final StudentRepository students;
    private final CenterRepository centers;
    private final OrganizationRepository organizations;
    private final PaymentGateway gateway;
    private final NotificationSettingService notificationSettings;
    private final MessageSender messageSender;
    private final ApplicationEventPublisher events;
    private final AuditService audit;
    private final ObjectMapper mapper;

    public FeePaymentService(AccessService access, FeeSettingsService settingsService,
                             FeeInvoiceRepository invoices, FeePaymentRepository payments, FeeChequeRepository cheques,
                             StudentRepository students, CenterRepository centers, OrganizationRepository organizations,
                             PaymentGateway gateway, NotificationSettingService notificationSettings,
                             MessageSender messageSender, ApplicationEventPublisher events,
                             AuditService audit, ObjectMapper mapper) {
        this.access = access;
        this.settingsService = settingsService;
        this.invoices = invoices;
        this.payments = payments;
        this.cheques = cheques;
        this.students = students;
        this.centers = centers;
        this.organizations = organizations;
        this.gateway = gateway;
        this.notificationSettings = notificationSettings;
        this.messageSender = messageSender;
        this.events = events;
        this.audit = audit;
        this.mapper = mapper;
    }

    @Transactional
    public PaymentResponse recordManualPayment(UUID orgId, ManualPaymentRequest req) {
        OrgAccess a = access.require(orgId, AppModule.FEES, AccessLevel.MANAGE);
        if (req.paymentMode() == PaymentMode.ONLINE_RAZORPAY) {
            throw new BusinessRuleException("INVALID_MODE", "Use the online order endpoint for online payments.");
        }
        String idemp = Text.clean(req.idempotencyKey());
        if (idemp != null) {
            FeePayment existing = payments.findByOrganizationIdAndIdempotencyKey(orgId, idemp).orElse(null);
            if (existing != null) {
                return toDtoWithLookups(orgId, existing);
            }
        }
        FeeInvoice inv = invoices.findByIdAndOrganizationId(req.invoiceId(), orgId)
                .orElseThrow(() -> new NotFoundException("Invoice not found."));
        a.requireCenter(inv.getCenterId());
        FeeSettings settings = settingsService.loadOrCreate(orgId);
        validateAmountAgainstInvoice(inv, req.amount(), settings.isPartialPaymentsAllowed());

        if (req.paymentMode() == PaymentMode.CHEQUE) {
            if (Text.clean(req.chequeNumber()) == null || Text.clean(req.bankName()) == null || req.chequeDate() == null) {
                throw new BusinessRuleException("CHEQUE_DETAILS_REQUIRED", "Cheque number, bank name, and cheque date are required.");
            }
            FeePayment payment = payments.save(new FeePayment(
                    orgId, inv.getId(), inv.getStudentId(), inv.getCenterId(), req.amount(),
                    PaymentMode.CHEQUE, PaymentStatus.PENDING, idemp, Text.clean(req.chequeNumber()),
                    a.userId(), Text.clean(req.notes())));
            cheques.save(new FeeCheque(
                    orgId, payment.getId(), inv.getId(), inv.getStudentId(), inv.getCenterId(),
                    req.chequeNumber().trim(), req.bankName().trim(), Text.clean(req.branchName()),
                    req.chequeDate(), req.amount()));
            audit.record(orgId, a.userId(), "FEE_PAYMENT", payment.getId(), "CHEQUE_RECORDED",
                    "Recorded pending cheque payment");
            return toDtoWithLookups(orgId, payment);
        }

        inv.applyPayment(req.amount(), settings.isPartialPaymentsAllowed());
        String receiptNo = settingsService.nextReceiptNumber(settings, inv.getFinancialYear());
        FeePayment payment = payments.save(new FeePayment(
                orgId, inv.getId(), inv.getStudentId(), inv.getCenterId(), req.amount(),
                req.paymentMode(), PaymentStatus.COMPLETED, idemp, Text.clean(req.referenceNo()),
                a.userId(), Text.clean(req.notes())));
        payment.markCompleted(receiptNo, null);
        audit.record(orgId, a.userId(), "FEE_PAYMENT", payment.getId(), "MANUAL_PAYMENT",
                "Recorded " + req.paymentMode() + " payment");
        publishPaymentNotification(orgId, inv, payment);
        return toDtoWithLookups(orgId, payment);
    }

    @Transactional
    public OnlineOrderResponse createOnlineOrder(UUID orgId, OnlineOrderRequest req) {
        OrgAccess a = access.require(orgId, AppModule.FEES, AccessLevel.MANAGE);
        FeeSettings settings = settingsService.loadOrCreate(orgId);
        if (!settings.isOnlinePaymentsEnabled()) {
            throw new BusinessRuleException("ONLINE_PAYMENTS_DISABLED", "Enable Online Payments of Fees in Settings first.");
        }
        String idemp = Text.clean(req.idempotencyKey());
        if (idemp != null) {
            FeePayment existing = payments.findByOrganizationIdAndIdempotencyKey(orgId, idemp).orElse(null);
            if (existing != null && existing.getGatewayOrderId() != null) {
                String cur = organizations.findById(orgId).map(Organization::getCurrency).orElse("INR");
                return new OnlineOrderResponse(existing.getId(), existing.getGatewayOrderId(),
                        existing.getPaymentLinkUrl(), null, existing.getAmount(), cur, gateway.providerName());
            }
        }
        FeeInvoice inv = invoices.findByIdAndOrganizationId(req.invoiceId(), orgId)
                .orElseThrow(() -> new NotFoundException("Invoice not found."));
        a.requireCenter(inv.getCenterId());
        validateAmountAgainstInvoice(inv, req.amount(), settings.isPartialPaymentsAllowed());

        String currency = organizations.findById(orgId).map(Organization::getCurrency).orElse("INR");
        FeePayment payment = payments.save(new FeePayment(
                orgId, inv.getId(), inv.getStudentId(), inv.getCenterId(), req.amount(),
                PaymentMode.ONLINE_RAZORPAY, PaymentStatus.PENDING, idemp, null,
                a.userId(), "Online order via " + gateway.providerName()));
        GatewayOrder order = gateway.createOrder(payment.getId(), inv.getInvoiceNumber(), req.amount(), currency, inv.getDescription());
        payment.attachGatewayOrder(order.orderId(), order.paymentLinkUrl());
        audit.record(orgId, a.userId(), "FEE_PAYMENT", payment.getId(), "ONLINE_ORDER", "Created online order");
        return new OnlineOrderResponse(payment.getId(), order.orderId(), order.paymentLinkUrl(),
                order.keyId(), payment.getAmount(), currency, gateway.providerName());
    }

    @Transactional
    public PaymentResponse verifyOnlinePayment(UUID orgId, VerifyOnlinePaymentRequest req) {
        OrgAccess a = access.require(orgId, AppModule.FEES, AccessLevel.MANAGE);
        FeePayment payment = payments.findByIdAndOrganizationId(req.paymentId(), orgId)
                .orElseThrow(() -> new NotFoundException("Payment not found."));
        a.requireCenter(payment.getCenterId());
        if (payment.getStatus() == PaymentStatus.COMPLETED) {
            return toDtoWithLookups(orgId, payment);
        }
        if (payment.getPaymentMode() != PaymentMode.ONLINE_RAZORPAY || payment.getGatewayOrderId() == null) {
            throw new BusinessRuleException("INVALID_PAYMENT", "This payment is not an online gateway order.");
        }
        if (!gateway.verifyPaymentSignature(payment.getGatewayOrderId(), req.gatewayPaymentId(), req.signature())) {
            throw new BusinessRuleException("INVALID_SIGNATURE", "Payment signature verification failed.");
        }
        completeOnlinePayment(payment, req.gatewayPaymentId(), a.userId());
        return toDtoWithLookups(orgId, payment);
    }

    @Transactional
    public void handleWebhook(String rawPayload, String signature) {
        if (!gateway.verifyWebhookSignature(rawPayload, signature)) {
            throw new BusinessRuleException("INVALID_SIGNATURE", "Invalid webhook signature.");
        }
        try {
            JsonNode root = mapper.readTree(rawPayload);
            String event = root.path("event").asText("");
            if (!"payment.captured".equals(event) && !"order.paid".equals(event)) {
                return;
            }
            JsonNode entity = root.path("payload").path("payment").path("entity");
            String orderId = entity.path("order_id").asText(null);
            String paymentId = entity.path("id").asText(null);
            if (orderId == null || orderId.isBlank()) {
                return;
            }
            FeePayment payment = payments.findByGatewayOrderId(orderId).orElse(null);
            if (payment == null || payment.getStatus() == PaymentStatus.COMPLETED) {
                return;
            }
            completeOnlinePayment(payment, paymentId, payment.getRecordedByUserId());
        } catch (BusinessRuleException e) {
            throw e;
        } catch (Exception e) {
            throw new BusinessRuleException("INVALID_WEBHOOK", "Unable to parse webhook payload.");
        }
    }

    private void completeOnlinePayment(FeePayment payment, String gatewayPaymentId, UUID actorUserId) {
        FeeInvoice inv = invoices.findByIdAndOrganizationId(payment.getInvoiceId(), payment.getOrganizationId())
                .orElseThrow(() -> new NotFoundException("Invoice not found."));
        FeeSettings settings = settingsService.loadOrCreate(payment.getOrganizationId());
        inv.applyPayment(payment.getAmount(), settings.isPartialPaymentsAllowed());
        String receiptNo = settingsService.nextReceiptNumber(settings, inv.getFinancialYear());
        payment.markCompleted(receiptNo, gatewayPaymentId);
        if (actorUserId != null) {
            audit.record(payment.getOrganizationId(), actorUserId, "FEE_PAYMENT", payment.getId(), "ONLINE_CAPTURED",
                    "Captured online payment");
        }
        publishPaymentNotification(payment.getOrganizationId(), inv, payment);
    }

    @Transactional(readOnly = true)
    public PageResponse<PaymentResponse> listPayments(UUID orgId, UUID studentId, PaymentStatus status, PaymentMode mode,
                                                      Instant fromTs, Instant toTs, int page, int size) {
        OrgAccess a = access.require(orgId, AppModule.FEES, AccessLevel.VIEW);
        Specification<FeePayment> spec = (root, query, cb) -> {
            List<Predicate> preds = new ArrayList<>();
            preds.add(cb.equal(root.get("organizationId"), orgId));
            if (!a.allCenters()) preds.add(root.get("centerId").in(a.scope().ids()));
            if (studentId != null) preds.add(cb.equal(root.get("studentId"), studentId));
            if (status != null) preds.add(cb.equal(root.get("status"), status));
            if (mode != null) preds.add(cb.equal(root.get("paymentMode"), mode));
            if (fromTs != null) preds.add(cb.greaterThanOrEqualTo(root.get("createdAt"), fromTs));
            if (toTs != null) preds.add(cb.lessThanOrEqualTo(root.get("createdAt"), toTs));
            return cb.and(preds.toArray(Predicate[]::new));
        };
        Page<FeePayment> rows = payments.findAll(spec,
                PageRequest.of(Math.max(0, page), Math.min(Math.max(size, 1), Pages.MAX_SIZE),
                        Sort.by(Sort.Direction.DESC, "createdAt")));
        Map<UUID, Student> studentMap = loadStudents(orgId, rows.getContent().stream().map(FeePayment::getStudentId).collect(Collectors.toSet()));
        Map<UUID, FeeInvoice> invMap = loadInvoices(rows.getContent().stream().map(FeePayment::getInvoiceId).collect(Collectors.toSet()));
        return PageResponse.of(rows, p -> toPaymentDto(p, studentMap.get(p.getStudentId()), invMap.get(p.getInvoiceId())));
    }

    @Transactional(readOnly = true)
    public ReceiptResponse receipt(UUID orgId, UUID paymentId) {
        OrgAccess a = access.require(orgId, AppModule.FEES, AccessLevel.VIEW);
        FeePayment p = payments.findByIdAndOrganizationId(paymentId, orgId)
                .orElseThrow(() -> new NotFoundException("Payment not found."));
        a.requireCenter(p.getCenterId());
        if (p.getStatus() != PaymentStatus.COMPLETED || p.getReceiptNumber() == null) {
            throw new BusinessRuleException("RECEIPT_UNAVAILABLE", "Receipt is only available for completed payments.");
        }
        FeeInvoice inv = invoices.findByIdAndOrganizationId(p.getInvoiceId(), orgId)
                .orElseThrow(() -> new NotFoundException("Invoice not found."));
        Student s = students.findByIdAndOrganizationId(p.getStudentId(), orgId).orElse(null);
        Center c = centers.findByIdAndOrganizationId(p.getCenterId(), orgId).orElse(null);
        Organization org = organizations.findById(orgId).orElse(null);
        FeeSettings settings = settingsService.loadOrCreate(orgId);
        String sName = s == null ? "Student" : (s.getLastName() == null || s.getLastName().isBlank() ? s.getFirstName() : s.getFirstName() + " " + s.getLastName());
        return new ReceiptResponse(
                p.getId(), p.getReceiptNumber(), inv.getInvoiceNumber(), inv.getFinancialYear(),
                org != null ? org.getName() : "Athleet Academy", settings.getGstin(),
                sName, s != null ? s.getStudentNo() : 0L, c != null ? c.getName() : "",
                inv.getDescription(), inv.getBaseAmount(), inv.getDiscountAmount(), inv.getTaxAmount(),
                inv.getTotalAmount(), p.getAmount(), p.getPaymentMode(),
                p.getGatewayPaymentId() != null ? p.getGatewayPaymentId() : p.getReferenceNo(), p.getPaidAt());
    }

    @Transactional(readOnly = true)
    public PageResponse<ChequeResponse> listCheques(UUID orgId, ChequeStatus status, String search, int page, int size) {
        OrgAccess a = access.require(orgId, AppModule.FEES, AccessLevel.VIEW);
        Page<FeeCheque> rows = cheques.search(orgId, a.scope(), status, Text.likePattern(search),
                PageRequest.of(Math.max(0, page), Math.min(Math.max(size, 1), Pages.MAX_SIZE)));
        Map<UUID, Student> studentMap = loadStudents(orgId, rows.getContent().stream().map(FeeCheque::getStudentId).collect(Collectors.toSet()));
        Map<UUID, FeeInvoice> invMap = loadInvoices(rows.getContent().stream().map(FeeCheque::getInvoiceId).collect(Collectors.toSet()));
        return PageResponse.of(rows, c -> toChequeDto(c, studentMap.get(c.getStudentId()), invMap.get(c.getInvoiceId())));
    }

    @Transactional
    public ChequeResponse depositCheque(UUID orgId, UUID chequeId) {
        OrgAccess a = access.require(orgId, AppModule.FEES, AccessLevel.MANAGE);
        FeeCheque c = loadScopedCheque(orgId, chequeId, a);
        c.deposit();
        audit.record(orgId, a.userId(), "FEE_CHEQUE", chequeId, "DEPOSIT", "Deposited cheque");
        return toChequeWithLookups(orgId, c);
    }

    @Transactional
    public ChequeResponse clearCheque(UUID orgId, UUID chequeId) {
        OrgAccess a = access.require(orgId, AppModule.FEES, AccessLevel.MANAGE);
        FeeCheque c = loadScopedCheque(orgId, chequeId, a);
        c.clear();
        FeePayment p = payments.findByIdAndOrganizationId(c.getPaymentId(), orgId)
                .orElseThrow(() -> new NotFoundException("Linked payment not found."));
        FeeInvoice inv = invoices.findByIdAndOrganizationId(c.getInvoiceId(), orgId)
                .orElseThrow(() -> new NotFoundException("Linked invoice not found."));
        FeeSettings settings = settingsService.loadOrCreate(orgId);
        inv.applyPayment(c.getAmount(), settings.isPartialPaymentsAllowed());
        String receiptNo = settingsService.nextReceiptNumber(settings, inv.getFinancialYear());
        p.markCompleted(receiptNo, null);
        audit.record(orgId, a.userId(), "FEE_CHEQUE", chequeId, "CLEAR", "Cleared cheque");
        publishPaymentNotification(orgId, inv, p);
        return toChequeWithLookups(orgId, c);
    }

    @Transactional
    public ChequeResponse bounceCheque(UUID orgId, UUID chequeId, String reason) {
        OrgAccess a = access.require(orgId, AppModule.FEES, AccessLevel.MANAGE);
        FeeCheque c = loadScopedCheque(orgId, chequeId, a);
        c.bounce(reason.trim());
        payments.findByIdAndOrganizationId(c.getPaymentId(), orgId).ifPresent(p -> p.markFailed("Cheque bounced: " + reason.trim()));
        audit.record(orgId, a.userId(), "FEE_CHEQUE", chequeId, "BOUNCE", "Bounced cheque");
        return toChequeWithLookups(orgId, c);
    }

    @Transactional
    public ChequeResponse cancelCheque(UUID orgId, UUID chequeId) {
        OrgAccess a = access.require(orgId, AppModule.FEES, AccessLevel.MANAGE);
        FeeCheque c = loadScopedCheque(orgId, chequeId, a);
        c.cancel();
        payments.findByIdAndOrganizationId(c.getPaymentId(), orgId).ifPresent(p -> p.markFailed("Cheque cancelled"));
        audit.record(orgId, a.userId(), "FEE_CHEQUE", chequeId, "CANCEL", "Cancelled cheque");
        return toChequeWithLookups(orgId, c);
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onPaymentNotification(PaymentNotificationEvent event) {
        messageSender.send(event.message());
    }

    private void publishPaymentNotification(UUID orgId, FeeInvoice inv, FeePayment payment) {
        NotificationSetting setting = notificationSettings.getOrDefault(orgId, NotificationKey.PAYMENT_RECEIVED);
        if (!setting.isEnabled()) {
            return;
        }
        Student s = students.findByIdAndOrganizationId(inv.getStudentId(), orgId).orElse(null);
        if (s == null) return;
        String orgName = organizations.findById(orgId).map(Organization::getName).orElse("Athleet Academy");
        String body = setting.getMessageText()
                .replace("{studentName}", s.getFirstName())
                .replace("{academyName}", orgName)
                + " Receipt: " + payment.getReceiptNumber() + ", Amount: " + payment.getAmount();
        String subject = "[" + orgName + "] Payment Receipt " + payment.getReceiptNumber();
        if (setting.isEmailEnabled() && s.getEmail() != null && !s.getEmail().isBlank()) {
            events.publishEvent(new PaymentNotificationEvent(
                    new OutboundMessage(MessageChannel.EMAIL, s.getEmail(), null, subject, body)));
        }
        if (setting.isSmsEnabled() && s.getMobile() != null && !s.getMobile().isBlank()) {
            String phone = (s.getCountryCode() != null ? s.getCountryCode() : "") + s.getMobile();
            events.publishEvent(new PaymentNotificationEvent(
                    new OutboundMessage(MessageChannel.SMS, null, phone, subject, body)));
        }
    }

    private static void validateAmountAgainstInvoice(FeeInvoice inv, BigDecimal amount, boolean partialAllowed) {
        BigDecimal scaled = amount.setScale(2, RoundingMode.HALF_UP);
        BigDecimal balance = inv.balanceDue();
        if (balance.compareTo(BigDecimal.ZERO) <= 0) {
            throw new BusinessRuleException("INVOICE_SETTLED", "This invoice has no remaining balance.");
        }
        if (scaled.compareTo(balance) > 0) {
            throw new BusinessRuleException("OVERPAYMENT", "Payment amount exceeds remaining balance (" + balance + ").");
        }
        if (!partialAllowed && scaled.compareTo(balance) < 0) {
            throw new BusinessRuleException("PARTIAL_PAYMENT_DISABLED", "Partial payments are disabled for this organization.");
        }
    }

    private FeeCheque loadScopedCheque(UUID orgId, UUID chequeId, OrgAccess a) {
        FeeCheque c = cheques.findByIdAndOrganizationId(chequeId, orgId)
                .orElseThrow(() -> new NotFoundException("Cheque not found."));
        a.requireCenter(c.getCenterId());
        return c;
    }

    private PaymentResponse toDtoWithLookups(UUID orgId, FeePayment p) {
        Student s = students.findByIdAndOrganizationId(p.getStudentId(), orgId).orElse(null);
        FeeInvoice inv = invoices.findByIdAndOrganizationId(p.getInvoiceId(), orgId).orElse(null);
        return toPaymentDto(p, s, inv);
    }

    private ChequeResponse toChequeWithLookups(UUID orgId, FeeCheque c) {
        Student s = students.findByIdAndOrganizationId(c.getStudentId(), orgId).orElse(null);
        FeeInvoice inv = invoices.findByIdAndOrganizationId(c.getInvoiceId(), orgId).orElse(null);
        return toChequeDto(c, s, inv);
    }

    private Map<UUID, Student> loadStudents(UUID orgId, Set<UUID> ids) {
        if (ids.isEmpty()) return Map.of();
        Map<UUID, Student> map = new HashMap<>();
        students.findByOrganizationIdAndIdIn(orgId, ids).forEach(s -> map.put(s.getId(), s));
        return map;
    }

    private Map<UUID, FeeInvoice> loadInvoices(Set<UUID> ids) {
        if (ids.isEmpty()) return Map.of();
        Map<UUID, FeeInvoice> map = new HashMap<>();
        invoices.findAllById(ids).forEach(i -> map.put(i.getId(), i));
        return map;
    }

    private static PaymentResponse toPaymentDto(FeePayment p, Student s, FeeInvoice inv) {
        String sName = s == null ? "Student" : (s.getLastName() == null || s.getLastName().isBlank() ? s.getFirstName() : s.getFirstName() + " " + s.getLastName());
        return new PaymentResponse(
                p.getId(), p.getInvoiceId(), inv != null ? inv.getInvoiceNumber() : "",
                p.getStudentId(), sName, p.getCenterId(), p.getReceiptNumber(),
                p.getAmount(), p.getPaymentMode(), p.getStatus(),
                p.getGatewayOrderId(), p.getGatewayPaymentId(), p.getPaymentLinkUrl(),
                p.getReferenceNo(), p.getPaidAt(), p.getNotes(), p.getCreatedAt());
    }

    private static ChequeResponse toChequeDto(FeeCheque c, Student s, FeeInvoice inv) {
        String sName = s == null ? "Student" : (s.getLastName() == null || s.getLastName().isBlank() ? s.getFirstName() : s.getFirstName() + " " + s.getLastName());
        return new ChequeResponse(
                c.getId(), c.getPaymentId(), c.getInvoiceId(), inv != null ? inv.getInvoiceNumber() : "",
                c.getStudentId(), sName, c.getCenterId(), c.getChequeNumber(), c.getBankName(),
                c.getBranchName(), c.getChequeDate(), c.getAmount(), c.getStatus(), c.getClearedAt(), c.getBounceReason());
    }

    public record PaymentNotificationEvent(OutboundMessage message) {}
}
