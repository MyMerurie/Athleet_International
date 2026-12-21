package com.athleet.academy.post.service;

import com.athleet.academy.center.domain.Batch;
import com.athleet.academy.center.domain.Center;
import com.athleet.academy.center.repository.BatchRepository;
import com.athleet.academy.center.repository.CenterRepository;
import com.athleet.academy.common.Text;
import com.athleet.academy.post.domain.AudienceScope;
import com.athleet.academy.post.domain.Post;
import com.athleet.academy.post.domain.PostRsvp;
import com.athleet.academy.post.domain.PostStatus;
import com.athleet.academy.post.domain.RsvpResponse;
import com.athleet.academy.post.dto.PostDtos.PostDetailResponse;
import com.athleet.academy.post.dto.PostDtos.PostNotificationDispatched;
import com.athleet.academy.post.dto.PostDtos.PostRequest;
import com.athleet.academy.post.dto.PostDtos.PostSummaryResponse;
import com.athleet.academy.post.dto.PostDtos.RsvpAttendeeResponse;
import com.athleet.academy.post.dto.PostDtos.RsvpCounts;
import com.athleet.academy.post.dto.PostDtos.RsvpRequest;
import com.athleet.academy.post.repository.PostRepository;
import com.athleet.academy.post.repository.PostRsvpRepository;
import com.athleet.academy.student.domain.Student;
import com.athleet.academy.student.domain.StudentStatus;
import com.athleet.academy.student.repository.StudentRepository;
import com.athleet.core.audit.service.AuditService;
import com.athleet.core.common.error.BusinessRuleException;
import com.athleet.core.common.error.NotFoundException;
import com.athleet.core.common.paging.PageResponse;
import com.athleet.core.common.paging.Pages;
import com.athleet.core.iam.domain.AccessLevel;
import com.athleet.core.iam.domain.AppModule;
import com.athleet.core.iam.domain.AppUser;
import com.athleet.core.iam.repository.AppUserRepository;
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
import com.athleet.core.storage.domain.FilePurpose;
import com.athleet.core.storage.service.FileService;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.ArrayList;
import java.util.Collection;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class PostService {

    private final AccessService access;
    private final PostRepository posts;
    private final PostRsvpRepository rsvps;
    private final CenterRepository centers;
    private final BatchRepository batches;
    private final StudentRepository students;
    private final AppUserRepository users;
    private final OrganizationRepository organizations;
    private final FileService files;
    private final NotificationSettingService notificationSettings;
    private final AuditService audit;
    private final ApplicationEventPublisher events;
    private final MessageSender sender;

    public PostService(AccessService access, PostRepository posts, PostRsvpRepository rsvps,
                       CenterRepository centers, BatchRepository batches, StudentRepository students,
                       AppUserRepository users, OrganizationRepository organizations, FileService files,
                       NotificationSettingService notificationSettings, AuditService audit,
                       ApplicationEventPublisher events, MessageSender sender) {
        this.access = access;
        this.posts = posts;
        this.rsvps = rsvps;
        this.centers = centers;
        this.batches = batches;
        this.students = students;
        this.users = users;
        this.organizations = organizations;
        this.files = files;
        this.notificationSettings = notificationSettings;
        this.audit = audit;
        this.events = events;
        this.sender = sender;
    }

    @Transactional(readOnly = true)
    public PageResponse<PostSummaryResponse> list(UUID orgId, PostStatus status, String search, int page, int size) {
        OrgAccess a = access.require(orgId, AppModule.POSTS, AccessLevel.VIEW);
        List<UUID> centerBatchIds = a.allCenters() ? List.of(UUID.randomUUID()) :
                batches.findByCenterIdInOrderByNameAsc(a.scope().ids()).stream()
                        .map(Batch::getId).toList();
        if (centerBatchIds.isEmpty()) {
            centerBatchIds = List.of(UUID.randomUUID());
        }
        Page<Post> result = posts.search(orgId, status, Text.likePattern(search), a.scope(), centerBatchIds,
                PageRequest.of(Math.max(0, page), Math.min(Math.max(size, 1), Pages.MAX_SIZE)));

        List<UUID> postIds = result.getContent().stream().map(Post::getId).toList();
        Map<UUID, Map<RsvpResponse, Long>> counts = loadRsvpCounts(postIds);
        Map<UUID, RsvpResponse> myRsvps = loadMyRsvps(postIds, a.userId());

        return PageResponse.of(result, p -> toSummary(a, p, counts.getOrDefault(p.getId(), Map.of()), myRsvps.get(p.getId())));
    }

    @Transactional(readOnly = true)
    public PostDetailResponse get(UUID orgId, UUID postId) {
        OrgAccess a = access.require(orgId, AppModule.POSTS, AccessLevel.VIEW);
        Post p = loadScopedPost(orgId, postId, a);
        Map<RsvpResponse, Long> counts = loadRsvpCounts(List.of(postId)).getOrDefault(postId, Map.of());
        RsvpResponse myRsvp = rsvps.findByPostIdAndUserId(postId, a.userId()).map(PostRsvp::getResponse).orElse(null);
        List<RsvpAttendeeResponse> attendees = rsvps.findByPostIdOrderByRespondedAtDesc(postId).stream()
                .map(r -> new RsvpAttendeeResponse(r.getUserId(), r.getUserName(), r.getResponse(), r.getRespondedAt()))
                .toList();
        return new PostDetailResponse(toSummary(a, p, counts, myRsvp), attendees);
    }

    @Transactional
    public PostSummaryResponse create(UUID orgId, PostRequest req) {
        OrgAccess a = access.require(orgId, AppModule.POSTS, AccessLevel.MANAGE);
        AudienceTarget audience = resolveAudience(orgId, a, req.audienceScope(), req.audienceTargetId());
        if (req.mediaFileId() != null) {
            files.attach(orgId, req.mediaFileId(), a.userId(), FilePurpose.POST_MEDIA);
        }
        String authorName = users.findById(a.userId()).map(AppUser::fullName).orElse("Staff");
        Post post = posts.save(new Post(
                orgId, a.userId(), authorName, req.title().trim(), req.content().trim(),
                req.postedDate(), req.status(), req.audienceScope(), audience.targetId(),
                audience.label(), req.mediaFileId(), Text.clean(req.mediaUrl()), req.rsvpEnabled()));
        audit.record(orgId, a.userId(), "POST", post.getId(), "CREATE", "Created post status=" + post.getStatus());

        if (req.sendNotification() && post.getStatus() == PostStatus.PUBLISHED) {
            publishPostNotification(orgId, post);
        }
        return toSummary(a, post, Map.of(), null);
    }

    @Transactional
    public PostSummaryResponse update(UUID orgId, UUID postId, PostRequest req) {
        OrgAccess a = access.require(orgId, AppModule.POSTS, AccessLevel.MANAGE);
        Post post = loadManagedPost(orgId, postId, a);
        AudienceTarget audience = resolveAudience(orgId, a, req.audienceScope(), req.audienceTargetId());
        if (req.mediaFileId() != null && !req.mediaFileId().equals(post.getMediaFileId())) {
            files.attach(orgId, req.mediaFileId(), a.userId(), FilePurpose.POST_MEDIA);
        }
        post.update(req.title().trim(), req.content().trim(), req.postedDate(), req.status(),
                req.audienceScope(), audience.targetId(), audience.label(),
                req.mediaFileId(), Text.clean(req.mediaUrl()), req.rsvpEnabled());
        audit.record(orgId, a.userId(), "POST", post.getId(), "UPDATE", "Updated post status=" + post.getStatus());

        if (req.sendNotification() && post.getStatus() == PostStatus.PUBLISHED) {
            publishPostNotification(orgId, post);
        }
        Map<RsvpResponse, Long> counts = loadRsvpCounts(List.of(postId)).getOrDefault(postId, Map.of());
        RsvpResponse myRsvp = rsvps.findByPostIdAndUserId(postId, a.userId()).map(PostRsvp::getResponse).orElse(null);
        return toSummary(a, post, counts, myRsvp);
    }

    @Transactional
    public void delete(UUID orgId, UUID postId) {
        OrgAccess a = access.require(orgId, AppModule.POSTS, AccessLevel.MANAGE);
        Post post = loadManagedPost(orgId, postId, a);
        posts.delete(post);
        audit.record(orgId, a.userId(), "POST", postId, "DELETE", "Deleted post");
    }

    @Transactional
    public PostDetailResponse rsvp(UUID orgId, UUID postId, RsvpRequest req) {
        OrgAccess a = access.require(orgId, AppModule.POSTS, AccessLevel.VIEW);
        Post post = loadScopedPost(orgId, postId, a);
        if (!post.isRsvpEnabled() || post.getStatus() != PostStatus.PUBLISHED) {
            throw new BusinessRuleException("RSVP_DISABLED", "RSVP is not enabled for this post.");
        }
        String userName = users.findById(a.userId()).map(AppUser::fullName).orElse("Member");
        PostRsvp existing = rsvps.findByPostIdAndUserId(postId, a.userId()).orElse(null);
        if (existing == null) {
            rsvps.save(new PostRsvp(postId, a.userId(), userName, req.response()));
        } else {
            existing.updateResponse(userName, req.response());
        }
        return get(orgId, postId);
    }

    @Transactional
    public PostNotificationDispatched notifyAudience(UUID orgId, UUID postId) {
        OrgAccess a = access.require(orgId, AppModule.POSTS, AccessLevel.MANAGE);
        Post post = loadManagedPost(orgId, postId, a);
        if (post.getStatus() != PostStatus.PUBLISHED) {
            throw new BusinessRuleException("POST_NOT_PUBLISHED", "Publish the post before sending notifications.");
        }
        int count = publishPostNotification(orgId, post);
        audit.record(orgId, a.userId(), "POST", postId, "NOTIFY", "Dispatched post notification count=" + count);
        return new PostNotificationDispatched(count, "Email / SMS (placeholder)");
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onPostNotifications(PostNotificationBatch event) {
        for (OutboundMessage msg : event.messages()) {
            sender.send(msg);
        }
    }

    private int publishPostNotification(UUID orgId, Post post) {
        NotificationSetting setting = notificationSettings.getOrDefault(orgId, NotificationKey.POST_NOTIFICATION);
        if (!setting.isEnabled()) {
            return 0;
        }
        String orgName = organizations.findById(orgId).map(Organization::getName).orElse("Athleet Academy");
        String body = setting.getMessageText()
                .replace("{academyName}", orgName)
                .replace("{postTitle}", post.getTitle())
                + "\n\n" + post.getContent();
        String subject = "[" + orgName + "] " + post.getTitle();

        List<Student> targetStudents = resolveTargetStudents(orgId, post.getAudienceScope(), post.getAudienceTargetId());
        List<OutboundMessage> messages = new ArrayList<>();
        for (Student s : targetStudents) {
            if (setting.isEmailEnabled() && s.getEmail() != null && !s.getEmail().isBlank()) {
                messages.add(new OutboundMessage(MessageChannel.EMAIL, s.getEmail(), null, subject, body));
            }
            if (setting.isSmsEnabled() && s.getMobile() != null && !s.getMobile().isBlank()) {
                String phone = (s.getCountryCode() != null ? s.getCountryCode() : "") + s.getMobile();
                messages.add(new OutboundMessage(MessageChannel.SMS, null, phone, subject, body));
            }
        }
        if (!messages.isEmpty()) {
            events.publishEvent(new PostNotificationBatch(messages));
        }
        return messages.size();
    }

    private List<Student> resolveTargetStudents(UUID orgId, AudienceScope scope, UUID targetId) {
        List<Student> active = students.findByOrganizationIdAndStatus(orgId, StudentStatus.ACTIVE);
        return switch (scope) {
            case ACADEMY -> active;
            case CENTER -> active.stream().filter(s -> targetId.equals(s.getCenterId())).toList();
            case BATCH -> active.stream().filter(s -> s.getBatchIds().contains(targetId)).toList();
        };
    }

    private Post loadScopedPost(UUID orgId, UUID postId, OrgAccess a) {
        Post p = posts.findByIdAndOrganizationId(postId, orgId)
                .orElseThrow(() -> new NotFoundException("Post not found."));
        if (!a.allCenters()) {
            if (p.getAudienceScope() == AudienceScope.CENTER) {
                a.requireCenter(p.getAudienceTargetId());
            } else if (p.getAudienceScope() == AudienceScope.BATCH) {
                Batch b = batches.findByIdAndOrganizationId(p.getAudienceTargetId(), orgId)
                        .orElseThrow(() -> new NotFoundException("Post not found."));
                a.requireCenter(b.getCenterId());
            }
        }
        return p;
    }

    /** A visible post the caller may also change: class staff read academy-wide posts but cannot edit, delete or send them. */
    private Post loadManagedPost(UUID orgId, UUID postId, OrgAccess a) {
        Post p = loadScopedPost(orgId, postId, a);
        if (!mayChange(a, p)) {
            throw new BusinessRuleException("CENTER_SCOPE_ONLY", "Only head-office staff can change or send academy-wide posts.");
        }
        return p;
    }

    private static boolean mayChange(OrgAccess a, Post p) {
        return a.can(AppModule.POSTS, AccessLevel.MANAGE)
                && (a.allCenters() || p.getAudienceScope() != AudienceScope.ACADEMY);
    }

    private AudienceTarget resolveAudience(UUID orgId, OrgAccess a, AudienceScope scope, UUID targetId) {
        return switch (scope) {
            case ACADEMY -> {
                if (!a.allCenters()) {
                    throw new BusinessRuleException("CENTER_SCOPE_ONLY", "Center-scoped users can only post to their own center or batches.");
                }
                yield new AudienceTarget(null, "Entire Academy");
            }
            case CENTER -> {
                if (targetId == null) {
                    throw new BusinessRuleException("TARGET_REQUIRED", "Select a class/center for this audience.");
                }
                Center c = centers.findByIdAndOrganizationId(targetId, orgId)
                        .orElseThrow(() -> new NotFoundException("Center not found."));
                a.requireCenter(c.getId());
                yield new AudienceTarget(c.getId(), c.getName());
            }
            case BATCH -> {
                if (targetId == null) {
                    throw new BusinessRuleException("TARGET_REQUIRED", "Select a batch for this audience.");
                }
                Batch b = batches.findByIdAndOrganizationId(targetId, orgId)
                        .orElseThrow(() -> new NotFoundException("Batch not found."));
                a.requireCenter(b.getCenterId());
                yield new AudienceTarget(b.getId(), b.getName());
            }
        };
    }

    private Map<UUID, Map<RsvpResponse, Long>> loadRsvpCounts(Collection<UUID> postIds) {
        if (postIds.isEmpty()) return Map.of();
        Map<UUID, Map<RsvpResponse, Long>> out = new HashMap<>();
        for (Object[] row : rsvps.countByPostIds(postIds)) {
            UUID postId = (UUID) row[0];
            RsvpResponse resp = (RsvpResponse) row[1];
            Long count = (Long) row[2];
            out.computeIfAbsent(postId, k -> new EnumMap<>(RsvpResponse.class)).put(resp, count);
        }
        return out;
    }

    private Map<UUID, RsvpResponse> loadMyRsvps(Collection<UUID> postIds, UUID userId) {
        if (postIds.isEmpty()) return Map.of();
        Map<UUID, RsvpResponse> out = new HashMap<>();
        for (PostRsvp r : rsvps.findByPostIdInAndUserId(postIds, userId)) {
            out.put(r.getPostId(), r.getResponse());
        }
        return out;
    }

    private PostSummaryResponse toSummary(OrgAccess a, Post p, Map<RsvpResponse, Long> counts, RsvpResponse myRsvp) {
        String downloadUrl = p.getMediaFileId() == null ? null : files.downloadUrl(p.getMediaFileId());
        RsvpCounts rsvpCounts = new RsvpCounts(
                counts.getOrDefault(RsvpResponse.GOING, 0L),
                counts.getOrDefault(RsvpResponse.MAYBE, 0L),
                counts.getOrDefault(RsvpResponse.NOT_GOING, 0L));
        return new PostSummaryResponse(
                p.getId(), p.getTitle(), p.getContent(), p.getAuthorName(), p.getPostedDate(),
                p.getStatus(), p.getAudienceScope(), p.getAudienceTargetId(), p.getAudienceLabel(),
                p.getMediaFileId(), downloadUrl, p.getMediaUrl(), p.isRsvpEnabled(),
                rsvpCounts, myRsvp, mayChange(a, p), p.getCreatedAt());
    }

    private record AudienceTarget(UUID targetId, String label) {}

    public record PostNotificationBatch(List<OutboundMessage> messages) {}
}
