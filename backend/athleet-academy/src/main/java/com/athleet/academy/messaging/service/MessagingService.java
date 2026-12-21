package com.athleet.academy.messaging.service;

import com.athleet.academy.center.domain.Batch;
import com.athleet.academy.center.domain.Center;
import com.athleet.academy.center.repository.BatchRepository;
import com.athleet.academy.center.repository.CenterRepository;
import com.athleet.academy.common.Text;
import com.athleet.academy.expense.dto.ExpenseDtos.StaffOption;
import com.athleet.academy.expense.service.ExpenseService;
import com.athleet.academy.messaging.domain.DeliveryStatus;
import com.athleet.academy.messaging.domain.MessageCampaign;
import com.athleet.academy.messaging.domain.MessageRecipient;
import com.athleet.academy.messaging.domain.MessageTemplate;
import com.athleet.academy.messaging.domain.RecipientScope;
import com.athleet.academy.messaging.dto.MessagingDtos.InboxMessageResponse;
import com.athleet.academy.messaging.dto.MessagingDtos.MessageCampaignResponse;
import com.athleet.academy.messaging.dto.MessagingDtos.MessageTemplateRequest;
import com.athleet.academy.messaging.dto.MessagingDtos.MessageTemplateResponse;
import com.athleet.academy.messaging.dto.MessagingDtos.SendMessageRequest;
import com.athleet.academy.messaging.dto.MessagingDtos.UnreadCountResponse;
import com.athleet.academy.messaging.repository.MessageCampaignRepository;
import com.athleet.academy.messaging.repository.MessageRecipientRepository;
import com.athleet.academy.messaging.repository.MessageTemplateRepository;
import com.athleet.academy.student.domain.Student;
import com.athleet.academy.student.domain.StudentStatus;
import com.athleet.academy.student.repository.StudentRepository;
import com.athleet.core.audit.service.AuditService;
import com.athleet.core.common.error.BusinessRuleException;
import com.athleet.core.common.error.NotFoundException;
import com.athleet.core.common.paging.PageResponse;
import com.athleet.core.common.paging.Pages;
import com.athleet.core.common.security.Masking;
import com.athleet.core.iam.domain.AccessLevel;
import com.athleet.core.iam.domain.AppModule;
import com.athleet.core.iam.domain.AppUser;
import com.athleet.core.iam.domain.MembershipStatus;
import com.athleet.core.iam.repository.AppUserRepository;
import com.athleet.core.iam.repository.MembershipRepository;
import com.athleet.core.iam.service.AccessService;
import com.athleet.core.iam.service.OrgAccess;
import com.athleet.core.notification.domain.MessageChannel;
import com.athleet.core.notification.service.MessageSender;
import com.athleet.core.notification.service.OutboundMessage;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class MessagingService {

    private final AccessService access;
    private final MessageTemplateRepository templates;
    private final MessageCampaignRepository campaigns;
    private final MessageRecipientRepository recipients;
    private final CenterRepository centers;
    private final BatchRepository batches;
    private final StudentRepository students;
    private final MembershipRepository memberships;
    private final AppUserRepository users;
    private final AuditService audit;
    private final ApplicationEventPublisher events;
    private final MessageSender sender;
    private final ExpenseService expenseService;

    public MessagingService(AccessService access, MessageTemplateRepository templates,
                            MessageCampaignRepository campaigns, MessageRecipientRepository recipients,
                            CenterRepository centers, BatchRepository batches, StudentRepository students,
                            MembershipRepository memberships, AppUserRepository users, AuditService audit,
                            ApplicationEventPublisher events, MessageSender sender, ExpenseService expenseService) {
        this.access = access;
        this.templates = templates;
        this.campaigns = campaigns;
        this.recipients = recipients;
        this.centers = centers;
        this.batches = batches;
        this.students = students;
        this.memberships = memberships;
        this.users = users;
        this.audit = audit;
        this.events = events;
        this.sender = sender;
        this.expenseService = expenseService;
    }

    @Transactional(readOnly = true)
    public PageResponse<InboxMessageResponse> inbox(UUID orgId, int page, int size) {
        OrgAccess a = access.require(orgId, AppModule.MESSAGING, AccessLevel.VIEW);
        Page<MessageRecipient> rows = recipients.findByOrganizationIdAndRecipientUserIdOrderByCreatedAtDesc(
                orgId, a.userId(), PageRequest.of(Math.max(0, page), Math.min(Math.max(size, 1), Pages.MAX_SIZE)));
        List<UUID> campaignIds = rows.getContent().stream().map(MessageRecipient::getCampaignId).distinct().toList();
        Map<UUID, MessageCampaign> campaignMap = new HashMap<>();
        if (!campaignIds.isEmpty()) {
            campaigns.findByIdIn(campaignIds).forEach(c -> campaignMap.put(c.getId(), c));
        }
        return PageResponse.of(rows, r -> {
            MessageCampaign c = campaignMap.get(r.getCampaignId());
            return new InboxMessageResponse(
                    r.getId(), r.getCampaignId(),
                    c != null ? c.getSenderName() : "Academy",
                    r.getChannel(),
                    c != null ? c.getSubject() : null,
                    c != null ? c.getBody() : "",
                    r.getDeliveryStatus(),
                    c != null ? c.getSentAt() : r.getCreatedAt(),
                    r.getReadAt());
        });
    }

    @Transactional(readOnly = true)
    public UnreadCountResponse unreadCount(UUID orgId) {
        OrgAccess a = access.require(orgId, AppModule.MESSAGING, AccessLevel.VIEW);
        return new UnreadCountResponse(recipients.countByOrganizationIdAndRecipientUserIdAndReadAtIsNull(orgId, a.userId()));
    }

    @Transactional
    public void markRead(UUID orgId, UUID recipientId) {
        OrgAccess a = access.require(orgId, AppModule.MESSAGING, AccessLevel.VIEW);
        MessageRecipient r = recipients.findByIdAndOrganizationIdAndRecipientUserId(recipientId, orgId, a.userId())
                .orElseThrow(() -> new NotFoundException("Message not found."));
        r.markRead();
    }

    @Transactional(readOnly = true)
    public PageResponse<MessageCampaignResponse> campaigns(UUID orgId, int page, int size) {
        OrgAccess a = access.require(orgId, AppModule.MESSAGING, AccessLevel.VIEW);
        PageRequest request = PageRequest.of(Math.max(0, page), Math.min(Math.max(size, 1), Pages.MAX_SIZE));
        Page<MessageCampaign> rows = a.allCenters()
                ? campaigns.findByOrganizationIdOrderBySentAtDesc(orgId, request)
                : campaigns.findVisibleToCenters(orgId, a.userId(), a.scope().ids(), batchIdsOf(a.scope().ids()), request);
        return PageResponse.of(rows, MessagingService::toCampaignDto);
    }

    /** Staff the caller may pick as recipients: class and cluster staff only see their own classes. */
    @Transactional(readOnly = true)
    public List<StaffOption> staffOptions(UUID orgId) {
        OrgAccess a = access.require(orgId, AppModule.MESSAGING, AccessLevel.MANAGE);
        return expenseService.staffOptionsWithAccess(a);
    }

    private List<UUID> batchIdsOf(Collection<UUID> centerIds) {
        List<UUID> ids = batches.findByCenterIdInOrderByNameAsc(centerIds).stream()
                .map(Batch::getId).toList();
        // An empty IN list is not valid in every database, so match nothing with a random id instead.
        return ids.isEmpty() ? List.of(UUID.randomUUID()) : ids;
    }

    @Transactional(readOnly = true)
    public List<MessageTemplateResponse> listTemplates(UUID orgId, MessageChannel channel) {
        OrgAccess a = access.require(orgId, AppModule.MESSAGING, AccessLevel.VIEW);
        List<MessageTemplate> list = channel == null
                ? templates.findByOrganizationIdAndActiveTrueOrderByNameAsc(orgId)
                : templates.findByOrganizationIdAndChannelAndActiveTrueOrderByNameAsc(orgId, channel);
        return list.stream().map(t -> toTemplateDto(a, t)).toList();
    }

    @Transactional
    public MessageTemplateResponse createTemplate(UUID orgId, MessageTemplateRequest req) {
        OrgAccess a = access.require(orgId, AppModule.MESSAGING, AccessLevel.MANAGE);
        MessageTemplate saved = templates.save(new MessageTemplate(
                orgId, a.userId(), req.name().trim(), req.channel(), Text.clean(req.subject()), req.body().trim()));
        audit.record(orgId, a.userId(), "MESSAGE_TEMPLATE", saved.getId(), "CREATE",
                "Created template channel=" + saved.getChannel());
        return toTemplateDto(a, saved);
    }

    @Transactional
    public void deleteTemplate(UUID orgId, UUID templateId) {
        OrgAccess a = access.require(orgId, AppModule.MESSAGING, AccessLevel.MANAGE);
        MessageTemplate t = templates.findByIdAndOrganizationId(templateId, orgId)
                .orElseThrow(() -> new NotFoundException("Template not found."));
        if (!mayDelete(a, t)) {
            throw new BusinessRuleException("CENTER_SCOPE_ONLY",
                    "Only head-office staff can delete templates created by someone else.");
        }
        templates.delete(t);
        audit.record(orgId, a.userId(), "MESSAGE_TEMPLATE", templateId, "DELETE", "Deleted template");
    }

    @Transactional
    public MessageCampaignResponse send(UUID orgId, SendMessageRequest req) {
        OrgAccess a = access.require(orgId, AppModule.MESSAGING, AccessLevel.MANAGE);
        String subject = Text.clean(req.subject());
        if (req.channel() == MessageChannel.EMAIL && subject == null) {
            throw new BusinessRuleException("SUBJECT_REQUIRED", "Subject is required for email messages.");
        }
        String senderName = users.findById(a.userId()).map(AppUser::fullName).orElse("Staff");
        ResolvedTargets resolved = resolveTargets(orgId, a, req);
        if (resolved.targets().isEmpty()) {
            throw new BusinessRuleException("NO_RECIPIENTS", "No recipients with a valid " + req.channel() + " contact were found.");
        }

        MessageCampaign campaign = campaigns.save(new MessageCampaign(
                orgId, a.userId(), senderName, req.recipientScope(), req.targetId(),
                resolved.label(), req.channel(), subject, req.body().trim(),
                resolved.targets().size(), DeliveryStatus.LOGGED));

        List<MessageRecipient> rows = new ArrayList<>(resolved.targets().size());
        List<OutboundMessage> outbound = new ArrayList<>(resolved.targets().size());
        for (TargetRecipient t : resolved.targets()) {
            String masked = req.channel() == MessageChannel.EMAIL ? Masking.email(t.contact()) : Masking.phone(t.contact());
            rows.add(new MessageRecipient(
                    campaign.getId(), orgId, t.userId(), t.studentId(), t.name(),
                    masked, req.channel(), DeliveryStatus.LOGGED));
            outbound.add(req.channel() == MessageChannel.EMAIL
                    ? new OutboundMessage(MessageChannel.EMAIL, t.contact(), null, subject, req.body().trim())
                    : new OutboundMessage(MessageChannel.SMS, null, t.contact(), subject, req.body().trim()));
        }
        recipients.saveAll(rows);
        audit.record(orgId, a.userId(), "MESSAGE_CAMPAIGN", campaign.getId(), "SEND",
                "Sent " + req.channel() + " message to " + rows.size() + " recipients");
        events.publishEvent(new MessageDispatchBatch(outbound));
        return toCampaignDto(campaign);
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onDispatch(MessageDispatchBatch event) {
        for (OutboundMessage msg : event.messages()) {
            sender.send(msg);
        }
    }

    private ResolvedTargets resolveTargets(UUID orgId, OrgAccess a, SendMessageRequest req) {
        return switch (req.recipientScope()) {
            case ACADEMY -> {
                if (!a.allCenters()) {
                    throw new BusinessRuleException("CENTER_SCOPE_ONLY", "Center-scoped users can only message their own center or batches.");
                }
                List<Student> list = students.findByOrganizationIdAndStatus(orgId, StudentStatus.ACTIVE);
                yield new ResolvedTargets("Entire Academy", toStudentTargets(list, req.channel()));
            }
            case CENTER -> {
                if (req.targetId() == null) {
                    throw new BusinessRuleException("TARGET_REQUIRED", "Select a class/center.");
                }
                Center c = centers.findByIdAndOrganizationId(req.targetId(), orgId)
                        .orElseThrow(() -> new NotFoundException("Center not found."));
                a.requireCenter(c.getId());
                List<Student> list = students.findByOrganizationIdAndCenterIdAndStatus(orgId, c.getId(), StudentStatus.ACTIVE);
                yield new ResolvedTargets(c.getName(), toStudentTargets(list, req.channel()));
            }
            case BATCH -> {
                if (req.targetId() == null) {
                    throw new BusinessRuleException("TARGET_REQUIRED", "Select a batch.");
                }
                Batch b = batches.findByIdAndOrganizationId(req.targetId(), orgId)
                        .orElseThrow(() -> new NotFoundException("Batch not found."));
                a.requireCenter(b.getCenterId());
                List<Student> list = students.activeInBatch(orgId, b.getId());
                yield new ResolvedTargets(b.getName(), toStudentTargets(list, req.channel()));
            }
            case STUDENT_STAFF -> {
                List<TargetRecipient> targets = new ArrayList<>();
                if (req.studentIds() != null && !req.studentIds().isEmpty()) {
                    List<Student> list = students.findByOrganizationIdAndIdIn(orgId, req.studentIds());
                    for (Student s : list) {
                        a.requireCenter(s.getCenterId());
                    }
                    targets.addAll(toStudentTargets(
                            list.stream().filter(s -> s.getStatus() != StudentStatus.DEREGISTERED).toList(),
                            req.channel()));
                }
                if (req.staffUserIds() != null && !req.staffUserIds().isEmpty()) {
                    List<UUID> validUserIds = a.allCenters()
                            ? memberships.userIdsInOrganization(orgId, MembershipStatus.ACTIVE, req.staffUserIds())
                            : memberships.userIdsAssignedToCenters(orgId, a.scope().ids(), MembershipStatus.ACTIVE, req.staffUserIds());
                    if (!a.allCenters() && validUserIds.size() < new HashSet<>(req.staffUserIds()).size()) {
                        throw new NotFoundException("Staff member not found.");
                    }
                    if (!validUserIds.isEmpty()) {
                        for (AppUser u : users.findAllById(validUserIds)) {
                            String contact = contactFor(u.getEmail(), u.getCountryCode(), u.getMobile(), req.channel());
                            if (contact != null) {
                                targets.add(new TargetRecipient(u.getId(), null, u.fullName(), contact));
                            }
                        }
                    }
                }
                yield new ResolvedTargets("Selected Students / Staff", targets);
            }
        };
    }

    private static List<TargetRecipient> toStudentTargets(List<Student> list, MessageChannel channel) {
        List<TargetRecipient> out = new ArrayList<>();
        for (Student s : list) {
            String contact = contactFor(s.getEmail(), s.getCountryCode(), s.getMobile(), channel);
            if (contact != null) {
                String name = s.getLastName() == null || s.getLastName().isBlank()
                        ? s.getFirstName()
                        : s.getFirstName() + " " + s.getLastName();
                out.add(new TargetRecipient(s.getUserId(), s.getId(), name, contact));
            }
        }
        return out;
    }

    private static String contactFor(String email, String countryCode, String mobile, MessageChannel channel) {
        if (channel == MessageChannel.EMAIL) {
            return email != null && !email.isBlank() ? email.trim() : null;
        }
        if (mobile == null || mobile.isBlank()) {
            return null;
        }
        String cc = countryCode == null ? "" : countryCode.trim();
        return cc + mobile.trim();
    }

    /** Templates are shared by the whole academy, so class and cluster staff may delete only their own. */
    private static boolean mayDelete(OrgAccess a, MessageTemplate t) {
        return a.can(AppModule.MESSAGING, AccessLevel.MANAGE)
                && (a.allCenters() || a.userId().equals(t.getCreatedBy()));
    }

    private static MessageTemplateResponse toTemplateDto(OrgAccess a, MessageTemplate t) {
        return new MessageTemplateResponse(t.getId(), t.getName(), t.getChannel(), t.getSubject(), t.getBody(),
                t.isActive(), mayDelete(a, t));
    }

    private static MessageCampaignResponse toCampaignDto(MessageCampaign c) {
        return new MessageCampaignResponse(
                c.getId(), c.getSenderName(), c.getRecipientScope(), c.getTargetLabel(),
                c.getChannel(), c.getSubject(), c.getBody(), c.getRecipientCount(), c.getStatus(), c.getSentAt());
    }

    private record TargetRecipient(UUID userId, UUID studentId, String name, String contact) {}

    private record ResolvedTargets(String label, List<TargetRecipient> targets) {}

    public record MessageDispatchBatch(List<OutboundMessage> messages) {}
}
