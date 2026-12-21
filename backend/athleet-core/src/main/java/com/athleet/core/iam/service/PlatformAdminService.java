package com.athleet.core.iam.service;

import com.athleet.core.audit.service.AuditService;
import com.athleet.core.auth.service.PasswordService;
import com.athleet.core.auth.repository.RefreshTokenRepository;
import com.athleet.core.common.error.BusinessRuleException;
import com.athleet.core.common.error.ConflictException;
import com.athleet.core.common.error.ForbiddenException;
import com.athleet.core.common.error.NotFoundException;
import com.athleet.core.common.error.TooManyRequestsException;
import com.athleet.core.common.security.AuthUser;
import com.athleet.core.common.security.CurrentUser;
import com.athleet.core.common.security.RateLimiter;
import com.athleet.core.iam.domain.AppUser;
import com.athleet.core.iam.domain.MembershipStatus;
import com.athleet.core.iam.domain.UserStatus;
import com.athleet.core.iam.dto.PlatformAdminDtos.DissolveStatus;
import com.athleet.core.iam.dto.PlatformAdminDtos.InviteRequest;
import com.athleet.core.iam.dto.PlatformAdminDtos.PlatformAdminResponse;
import com.athleet.core.iam.repository.AppUserRepository;
import com.athleet.core.iam.repository.MembershipRepository;
import com.athleet.core.organization.domain.Organization;
import com.athleet.core.organization.repository.OrganizationRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

/**
 * Retires the bootstrap platform admin. That account exists only to create the first organizations and hand them to
 * their Owners; once every primary organization has another Owner who can sign in, it can be dissolved so no one holds
 * standing access across all academies.
 */
@Service
public class PlatformAdminService {

    private static final Logger log = LoggerFactory.getLogger(PlatformAdminService.class);
    private static final int MAX_PASSWORD_FAILURES = 5;

    private final CurrentUser currentUser;
    private final AppUserRepository users;
    private final OrganizationRepository organizations;
    private final MembershipRepository memberships;
    private final RefreshTokenRepository refreshTokens;
    private final PasswordEncoder encoder;
    private final RateLimiter rateLimiter;
    private final AuditService audit;
    private final PasswordService passwords;

    public PlatformAdminService(CurrentUser currentUser, AppUserRepository users, OrganizationRepository organizations,
                                MembershipRepository memberships, RefreshTokenRepository refreshTokens,
                                PasswordEncoder encoder, RateLimiter rateLimiter, AuditService audit,
                                PasswordService passwords) {
        this.currentUser = currentUser;
        this.users = users;
        this.organizations = organizations;
        this.memberships = memberships;
        this.refreshTokens = refreshTokens;
        this.encoder = encoder;
        this.rateLimiter = rateLimiter;
        this.audit = audit;
        this.passwords = passwords;
    }

    @Transactional(readOnly = true)
    public List<PlatformAdminResponse> list() {
        UUID me = requirePlatformAdmin().id();
        return users.findByPlatformAdminTrueAndStatusOrderByFirstNameAsc(UserStatus.ACTIVE).stream()
                .map(u -> new PlatformAdminResponse(u.getId(), u.getFirstName(), u.getLastName(), u.getEmail(),
                        u.getPasswordHash() == null, u.getId().equals(me)))
                .toList();
    }

    /**
     * Makes another person a platform admin. Someone new gets an invite to set their password; an existing user is
     * promoted and picks the access up the next time they sign in.
     */
    @Transactional
    public PlatformAdminResponse invite(InviteRequest req) {
        AuthUser caller = requirePlatformAdmin();
        String email = req.email().trim().toLowerCase(Locale.ROOT);
        AppUser user = users.findByEmailIgnoreCase(email).orElse(null);
        boolean isNew = user == null;
        if (isNew) {
            String last = req.lastName() == null || req.lastName().isBlank() ? null : req.lastName().trim();
            user = new AppUser(req.firstName().trim(), last);
            user.setEmail(email);
        } else if (user.getStatus() != UserStatus.ACTIVE) {
            throw new BusinessRuleException("USER_INACTIVE", "This account is inactive and cannot be made a platform admin.");
        } else if (user.isPlatformAdmin()) {
            throw new ConflictException("This person is already a platform admin.");
        }
        user.setPlatformAdmin(true);
        users.save(user);
        audit.record(null, caller.id(), "USER", user.getId(), "PLATFORM_ADMIN_GRANT", isNew ? "invited" : "promoted");
        if (isNew) {
            passwords.sendInvite(user, "the platform administration");
        }
        return new PlatformAdminResponse(user.getId(), user.getFirstName(), user.getLastName(), user.getEmail(),
                user.getPasswordHash() == null, false);
    }

    @Transactional(readOnly = true)
    public DissolveStatus dissolveStatus() {
        AuthUser caller = requirePlatformAdmin();
        List<String> blockers = blockers(caller.id());
        return new DissolveStatus(blockers.isEmpty(), blockers);
    }

    /** Irreversible: the account loses platform-admin rights and can no longer sign in. */
    @Transactional
    public void dissolve(String password) {
        AuthUser caller = requirePlatformAdmin();
        String failKey = "dissolve-fail:" + caller.id();
        if (rateLimiter.failures(failKey) >= MAX_PASSWORD_FAILURES) {
            throw new TooManyRequestsException("Too many failed attempts. Try again in 15 minutes.");
        }
        AppUser user = users.findById(caller.id()).orElseThrow(() -> new NotFoundException("User not found."));
        if (!user.isPlatformAdmin()) {
            throw new ForbiddenException("Only a platform admin can do this.");
        }
        if (user.getPasswordHash() == null || !encoder.matches(password, user.getPasswordHash())) {
            rateLimiter.recordFailure(failKey);
            throw new BusinessRuleException("WRONG_PASSWORD", "The password is incorrect.");
        }
        rateLimiter.reset(failKey);
        List<String> blockers = blockers(user.getId());
        if (!blockers.isEmpty()) {
            throw new BusinessRuleException("DISSOLVE_BLOCKED", String.join(" ", blockers));
        }
        user.setPlatformAdmin(false);
        user.setStatus(UserStatus.INACTIVE);
        refreshTokens.revokeAllForUser(user.getId(), Instant.now());
        audit.record(null, user.getId(), "USER", user.getId(), "DISSOLVE_PLATFORM_ADMIN", "bootstrap platform admin dissolved");
        log.info("Dissolved bootstrap platform admin userId={}", user.getId());
    }

    private List<String> blockers(UUID userId) {
        List<String> blockers = new ArrayList<>();
        if (users.countUsablePlatformAdmins(userId) == 0) {
            blockers.add("Invite another platform admin first, and have them set their password. Without one, nobody "
                    + "could create new primary organizations later.");
        }
        List<Organization> primaries = organizations.findByParentIdIsNullOrderByNameAsc();
        if (primaries.isEmpty()) {
            blockers.add("Create at least one organization first; nobody else could create them afterwards.");
        }
        for (Organization org : primaries) {
            if (memberships.countUsableOwners(org.getId(), MembershipStatus.ACTIVE, userId) == 0) {
                blockers.add("\"" + org.getName() + "\" has no other Owner who can sign in. Add one under Staff first.");
            }
        }
        return blockers;
    }

    private AuthUser requirePlatformAdmin() {
        AuthUser caller = currentUser.require();
        if (!caller.platformAdmin()) {
            throw new ForbiddenException("Only a platform admin can do this.");
        }
        return caller;
    }
}
