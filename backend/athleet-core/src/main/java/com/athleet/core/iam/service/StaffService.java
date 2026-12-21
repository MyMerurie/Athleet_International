package com.athleet.core.iam.service;

import com.athleet.core.audit.service.AuditService;
import com.athleet.core.auth.service.PasswordService;
import com.athleet.core.common.error.BusinessRuleException;
import com.athleet.core.common.error.ConflictException;
import com.athleet.core.common.error.NotFoundException;
import com.athleet.core.common.paging.PageResponse;
import com.athleet.core.common.security.CurrentUser;
import com.athleet.core.iam.domain.AccessLevel;
import com.athleet.core.iam.domain.AppModule;
import com.athleet.core.iam.domain.AppUser;
import com.athleet.core.iam.domain.Membership;
import com.athleet.core.iam.domain.MembershipStatus;
import com.athleet.core.iam.domain.Role;
import com.athleet.core.iam.domain.RoleType;
import com.athleet.core.iam.dto.StaffDtos.StaffRequest;
import com.athleet.core.iam.dto.StaffDtos.StaffResponse;
import com.athleet.core.iam.repository.AppUserRepository;
import com.athleet.core.iam.repository.MembershipRepository;
import com.athleet.core.iam.repository.RoleRepository;
import com.athleet.core.iam.repository.StaffQueryRepository;
import com.athleet.core.organization.domain.Organization;
import com.athleet.core.organization.repository.OrganizationRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;
import java.util.LinkedHashSet;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

@Service
public class StaffService {

    private final AccessService access;
    private final CurrentUser currentUser;
    private final AppUserRepository users;
    private final MembershipRepository memberships;
    private final RoleRepository roles;
    private final StaffQueryRepository staffQuery;
    private final OrganizationRepository organizations;
    private final CenterDirectory centers;
    private final PasswordService passwords;
    private final AuditService audit;

    public StaffService(AccessService access, CurrentUser currentUser, AppUserRepository users, MembershipRepository memberships, RoleRepository roles,
                        StaffQueryRepository staffQuery, OrganizationRepository organizations, CenterDirectory centers,
                        PasswordService passwords, AuditService audit) {
        this.access = access;
        this.currentUser = currentUser;
        this.users = users;
        this.memberships = memberships;
        this.roles = roles;
        this.staffQuery = staffQuery;
        this.organizations = organizations;
        this.centers = centers;
        this.passwords = passwords;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    public PageResponse<StaffResponse> list(UUID orgId, String search, MembershipStatus status, UUID centerId, int page, int size) {
        OrgAccess a = access.require(orgId, AppModule.STAFF, AccessLevel.VIEW);
        return staffQuery.search(orgId, search, status == null ? MembershipStatus.ACTIVE : status, a.scope(centerId), page, size);
    }

    @Transactional(readOnly = true)
    public StaffResponse get(UUID orgId, UUID membershipId) {
        OrgAccess a = access.require(orgId, AppModule.STAFF, AccessLevel.VIEW);
        StaffResponse s = staffQuery.findOne(orgId, membershipId).orElseThrow(() -> new NotFoundException("Staff member not found."));
        // Same rule as the list: their own center, or a cluster assigned to it.
        if (!a.allCenters() && !a.inScope(s.centerId()) && s.centerIds().stream().noneMatch(a::inScope)) {
            throw new NotFoundException("Staff member not found.");
        }
        return s;
    }

    @Transactional
    public StaffResponse create(UUID orgId, StaffRequest req) {
        OrgAccess a = access.require(orgId, AppModule.STAFF, AccessLevel.MANAGE);
        Role role = validRole(orgId, req, a);
        String email = req.email().trim().toLowerCase(Locale.ROOT);

        AppUser user = users.findByEmailIgnoreCase(email).orElse(null);
        boolean newUser = user == null;
        if (newUser) {
            if (req.mobile() != null && users.findByCountryCodeAndMobile(req.countryCode(), req.mobile()).isPresent()) {
                throw new ConflictException("This mobile number belongs to another user.");
            }
            user = new AppUser(req.firstName().trim(), blankToNull(req.lastName()));
            user.setEmail(email);
            applyProfile(user, req);
            users.save(user);
        } else if (memberships.findByUserIdAndOrganizationId(user.getId(), orgId).isPresent()) {
            throw new ConflictException("This person is already a staff member here.");
        }
        Membership m = new Membership(user.getId(), orgId, role.getId(), centerFor(role, req, a));
        m.setClusterCenterIds(clusterCentersFor(role, req));
        m = memberships.save(m);
        audit.record(orgId, a.userId(), "STAFF", m.getId(), "CREATE", "user=" + user.getId() + " role=" + role.getId());
        if (newUser) {
            Organization org = organizations.findById(orgId).orElseThrow();
            passwords.sendInvite(user, org.getName());
        }
        return staffQuery.findOne(orgId, m.getId()).orElseThrow();
    }

    @Transactional
    public StaffResponse update(UUID orgId, UUID membershipId, StaffRequest req) {
        OrgAccess a = access.require(orgId, AppModule.STAFF, AccessLevel.MANAGE);
        Membership m = loadScoped(orgId, membershipId, a);
        Role current = requireAuthorityOver(m, a);
        Role role = validRole(orgId, req, a);
        if (!role.getId().equals(current.getId())) {
            if (m.getUserId().equals(a.userId())) {
                throw new BusinessRuleException("SELF_ROLE_CHANGE", "You cannot change your own role.");
            }
            requireAnotherOwner(m, current);
        }
        AppUser user = users.findById(m.getUserId()).orElseThrow();
        String email = req.email().trim().toLowerCase(Locale.ROOT);
        boolean signInChanged = signInChanged(user, email, req);
        if (signInChanged || profileChanged(user, req)) {
            requireControlOfAccount(user, orgId, a);
        }
        if (!email.equalsIgnoreCase(user.getEmail())) {
            if (users.findByEmailIgnoreCase(email).isPresent()) throw new ConflictException("This email belongs to another user.");
            user.setEmail(email);
        }
        if (req.mobile() != null) {
            users.findByCountryCodeAndMobile(req.countryCode(), req.mobile())
                    .filter(other -> !other.getId().equals(user.getId()))
                    .ifPresent(other -> { throw new ConflictException("This mobile number belongs to another user."); });
        }
        user.setFirstName(req.firstName().trim());
        user.setLastName(blankToNull(req.lastName()));
        applyProfile(user, req);
        String before = "role=" + m.getRoleId() + " center=" + m.getCenterId() + " centers=" + m.getClusterCenterIds();
        m.setRoleId(role.getId());
        m.setCenterId(centerFor(role, req, a));
        m.setClusterCenterIds(clusterCentersFor(role, req));
        audit.record(orgId, a.userId(), "STAFF", m.getId(), "UPDATE", before + " -> role=" + m.getRoleId()
                + " center=" + m.getCenterId() + " centers=" + m.getClusterCenterIds()
                + (signInChanged ? " sign-in details changed" : ""));
        return staffQuery.findOne(orgId, m.getId()).orElseThrow();
    }

    @Transactional
    public void deregister(UUID orgId, UUID membershipId) {
        OrgAccess a = access.require(orgId, AppModule.STAFF, AccessLevel.MANAGE);
        Membership m = loadScoped(orgId, membershipId, a);
        if (m.getUserId().equals(a.userId())) {
            throw new BusinessRuleException("SELF_DEREGISTER", "You cannot deregister yourself.");
        }
        requireAnotherOwner(m, requireAuthorityOver(m, a));
        m.setStatus(MembershipStatus.DEREGISTERED);
        audit.record(orgId, a.userId(), "STAFF", m.getId(), "DEREGISTER", null);
    }

    private Role validRole(UUID orgId, StaffRequest req, OrgAccess a) {
        Role role = roles.findWithPermissionsByIdAndOrganizationId(req.roleId(), orgId)
                .orElseThrow(() -> new NotFoundException("Role not found."));
        if (role.getRoleType() == RoleType.STUDENT) {
            throw new BusinessRuleException("INVALID_ROLE", "Student roles cannot be given to staff.");
        }
        if (isOwnerRole(role) && !access.isOwner(orgId)) {
            throw new BusinessRuleException("PERMISSION_ESCALATION", "Only an Owner can give someone the Owner role.");
        }
        // No escalation: you can only assign roles whose permissions you hold yourself.
        role.permissionView().forEach((module, level) -> {
            if (!a.can(module, level)) {
                throw new BusinessRuleException("PERMISSION_ESCALATION", "You cannot assign a role with more access than your own.");
            }
        });
        if (!a.allCenters() && role.getRoleType() != RoleType.CENTER) {
            throw new BusinessRuleException("PERMISSION_ESCALATION", "Only head office can assign head office or cluster roles.");
        }
        return role;
    }

    /** Nobody changes or removes someone above them. Returns the role the person holds now. */
    private Role requireAuthorityOver(Membership m, OrgAccess a) {
        Role role = roles.findWithPermissionsById(m.getRoleId()).orElseThrow();
        if (isOwnerRole(role) && !access.isOwner(m.getOrganizationId())) {
            throw new BusinessRuleException("PERMISSION_ESCALATION", "Only an Owner can change an Owner.");
        }
        role.permissionView().forEach((module, level) -> {
            if (!a.can(module, level)) {
                throw new BusinessRuleException("PERMISSION_ESCALATION", "You cannot change someone with more access than your own.");
            }
        });
        return role;
    }

    /** Call before taking the role away from someone: an academy must not lose its only active Owner. */
    private void requireAnotherOwner(Membership m, Role current) {
        if (isOwnerRole(current) && m.getStatus() == MembershipStatus.ACTIVE
                && memberships.countByRoleIdAndStatus(current.getId(), MembershipStatus.ACTIVE) <= 1) {
            throw new BusinessRuleException("LAST_OWNER", "This is the only Owner. Make someone else an Owner first.");
        }
    }

    /**
     * A person's details are shared by every academy they belong to, and whoever controls their email or mobile controls
     * the account. So someone else may change them only if they could manage that person in all of those academies;
     * only a platform admin may change a platform admin's.
     */
    private void requireControlOfAccount(AppUser user, UUID orgId, OrgAccess a) {
        if (user.getId().equals(a.userId())) return;
        boolean allowed = (!user.isPlatformAdmin() || currentUser.require().platformAdmin())
                && memberships.findByUserId(user.getId()).stream()
                // This academy is already covered by requireAuthorityOver.
                .filter(other -> !other.getOrganizationId().equals(orgId))
                .allMatch(this::couldManage);
        if (!allowed) {
            throw new BusinessRuleException("ACCOUNT_SHARED", "You cannot change this person's details, because their "
                    + "account reaches beyond your access. You can still change their role here.");
        }
    }

    private boolean couldManage(Membership other) {
        UUID orgId = other.getOrganizationId();
        Role role = roles.findWithPermissionsById(other.getRoleId()).orElseThrow();
        return access.canAcrossCenters(orgId, AppModule.STAFF, AccessLevel.MANAGE)
                && (!isOwnerRole(role) || access.isOwner(orgId))
                && role.permissionView().entrySet().stream()
                .allMatch(p -> access.canAcrossCenters(orgId, p.getKey(), p.getValue()));
    }

    private static boolean isOwnerRole(Role role) {
        return role.isSystemRole() && role.getRoleType() == RoleType.HEAD_OFFICE;
    }

    private static boolean signInChanged(AppUser u, String email, StaffRequest req) {
        return !email.equalsIgnoreCase(u.getEmail()) || !Objects.equals(u.getMobile(), req.mobile())
                || (req.mobile() != null && !Objects.equals(u.getCountryCode(), req.countryCode()));
    }

    private static boolean profileChanged(AppUser u, StaffRequest req) {
        return !Objects.equals(u.getFirstName(), req.firstName().trim())
                || !Objects.equals(u.getLastName(), blankToNull(req.lastName()))
                || !Objects.equals(u.getDateOfJoining(), req.dateOfJoining())
                || !Objects.equals(u.getQualifications(), blankToNull(req.qualifications()))
                || !Objects.equals(u.getProfile(), blankToNull(req.profile()));
    }

    private UUID centerFor(Role role, StaffRequest req, OrgAccess a) {
        if (role.getRoleType() != RoleType.CENTER) return null;
        if (req.centerId() == null) {
            throw new BusinessRuleException("CENTER_REQUIRED", "Select the center for this role.");
        }
        a.requireCenter(req.centerId());
        if (!centers.existsInOrganization(req.centerId(), role.getOrganizationId())) {
            throw new NotFoundException("Center not found.");
        }
        return req.centerId();
    }

    /** The centers of a CLUSTER-type role: at least one, all in this organization. Only head office assigns these. */
    private Set<UUID> clusterCentersFor(Role role, StaffRequest req) {
        if (role.getRoleType() != RoleType.CLUSTER) return Set.of();
        Set<UUID> ids = req.centerIds() == null ? Set.of() : new LinkedHashSet<>(req.centerIds());
        if (ids.isEmpty()) {
            throw new BusinessRuleException("CENTERS_REQUIRED", "Select at least one center for this role.");
        }
        for (UUID id : ids) {
            if (!centers.existsInOrganization(id, role.getOrganizationId())) {
                throw new NotFoundException("Center not found.");
            }
        }
        return ids;
    }

    private Membership loadScoped(UUID orgId, UUID membershipId, OrgAccess a) {
        Membership m = memberships.findByIdAndOrganizationId(membershipId, orgId)
                .orElseThrow(() -> new NotFoundException("Staff member not found."));
        if (!a.allCenters() && !a.inScope(m.getCenterId())) {
            throw new NotFoundException("Staff member not found.");
        }
        return m;
    }

    private static void applyProfile(AppUser u, StaffRequest req) {
        u.setCountryCode(req.mobile() == null ? null : req.countryCode());
        u.setMobile(req.mobile());
        u.setDateOfJoining(req.dateOfJoining());
        u.setQualifications(blankToNull(req.qualifications()));
        u.setProfile(blankToNull(req.profile()));
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
