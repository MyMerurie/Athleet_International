package com.athleet.core.iam.service;

import com.athleet.core.common.error.BusinessRuleException;
import com.athleet.core.common.error.ForbiddenException;
import com.athleet.core.common.error.NotFoundException;
import com.athleet.core.common.security.AuthUser;
import com.athleet.core.common.security.CurrentUser;
import com.athleet.core.iam.domain.AccessLevel;
import com.athleet.core.iam.domain.AppModule;
import com.athleet.core.iam.domain.Membership;
import com.athleet.core.iam.domain.MembershipStatus;
import com.athleet.core.iam.domain.Role;
import com.athleet.core.iam.domain.RoleType;
import com.athleet.core.iam.repository.MembershipRepository;
import com.athleet.core.iam.repository.RoleRepository;
import com.athleet.core.organization.domain.Organization;
import com.athleet.core.organization.repository.OrganizationRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.EnumMap;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/**
 * Central authorization: every organization-scoped service call goes through {@link #require}.
 * <ul>
 *   <li>Platform admins can manage everything.</li>
 *   <li>A membership in the organization grants its role's permissions.</li>
 *   <li>A HEAD_OFFICE membership in a primary organization also applies to its affiliated academies.</li>
 *   <li>CENTER and CLUSTER memberships are limited to their classes (see {@link OrgAccess#centerIds()}).</li>
 *   <li>Anything else is reported as 404, so organization ids cannot be probed.</li>
 * </ul>
 */
@Service
public class AccessService {

    private final CurrentUser currentUser;
    private final OrganizationRepository organizations;
    private final MembershipRepository memberships;
    private final RoleRepository roles;

    public AccessService(CurrentUser currentUser, OrganizationRepository organizations,
                         MembershipRepository memberships, RoleRepository roles) {
        this.currentUser = currentUser;
        this.organizations = organizations;
        this.memberships = memberships;
        this.roles = roles;
    }

    @Transactional(readOnly = true)
    public OrgAccess require(UUID organizationId, AppModule module, AccessLevel level) {
        OrgAccess access = resolve(organizationId);
        if (!access.can(module, level)) {
            throw new ForbiddenException("Missing permission " + module + ":" + level);
        }
        return access;
    }

    /**
     * Any staff role with at least View on some module: the bar for pick-list lookups (class and batch names) that many
     * modules need, such as a Coach filtering Students by batch without Classes access. Center scoping still applies.
     */
    @Transactional(readOnly = true)
    public OrgAccess requireAnyView(UUID organizationId) {
        OrgAccess access = resolve(organizationId);
        if (access.permissions().values().stream().noneMatch(l -> l.allows(AccessLevel.VIEW))) {
            throw new ForbiddenException("Missing permission: no module access");
        }
        return access;
    }

    @Transactional(readOnly = true)
    public OrgAccess resolve(UUID organizationId) {
        return find(organizationId).orElseThrow(() -> new NotFoundException("Organization not found."));
    }

    /**
     * The caller's own active, non-student staff membership in this organization. Used for self-service actions
     * (punch in/out, uploads) that belong to a person rather than to a permission.
     */
    @Transactional(readOnly = true)
    public StaffContext requireStaff(UUID organizationId) {
        AuthUser user = currentUser.require();
        Membership m = memberships.findByUserIdAndOrganizationIdAndStatus(user.id(), organizationId, MembershipStatus.ACTIVE)
                .orElseThrow(AccessService::notStaff);
        Role role = roles.findById(m.getRoleId()).orElseThrow(AccessService::notStaff);
        if (role.getRoleType() == RoleType.STUDENT || (role.getRoleType() == RoleType.CENTER && m.getCenterId() == null)) {
            throw notStaff();
        }
        return new StaffContext(user.id(), organizationId, role.getRoleType(), centersOf(role, m));
    }

    private static BusinessRuleException notStaff() {
        return new BusinessRuleException("NOT_STAFF", "Only staff of this academy can do this.");
    }

    /** Non-throwing check, safe to call inside a caller's transaction (a thrown exception would mark it rollback-only). */
    @Transactional(readOnly = true)
    public boolean can(UUID organizationId, AppModule module, AccessLevel level) {
        return find(organizationId).map(a -> a.can(module, level)).orElse(false);
    }

    /** Like {@link #can}, but only for a role that reaches every center: the bar for changing academy-wide definitions. */
    @Transactional(readOnly = true)
    public boolean canAcrossCenters(UUID organizationId, AppModule module, AccessLevel level) {
        return find(organizationId).map(a -> a.allCenters() && a.can(module, level)).orElse(false);
    }

    /** For academy-wide definitions: the permission, held through a role that reaches every center. */
    @Transactional(readOnly = true)
    public OrgAccess requireAcademyWide(UUID organizationId, AppModule module, AccessLevel level, String refusal) {
        OrgAccess access = require(organizationId, module, level);
        if (!access.allCenters()) {
            throw new ForbiddenException(refusal);
        }
        return access;
    }

    /**
     * Anyone who belongs to the academy, including students and parents who have no admin access: for the few things
     * everybody reads or does for themself. Returns the caller's user id.
     */
    @Transactional(readOnly = true)
    public UUID requireMember(UUID organizationId) {
        UUID userId = currentUser.require().id();
        if (find(organizationId).isPresent() || memberships
                .findByUserIdAndOrganizationIdAndStatus(userId, organizationId, MembershipStatus.ACTIVE).isPresent()) {
            return userId;
        }
        throw new NotFoundException("Organization not found.");
    }

    /**
     * Whether the caller is the academy Owner (the built-in head-office role, here or in the primary academy) or a
     * platform admin. Nobody sits above them, so rules such as "someone else must approve your request" skip them.
     */
    @Transactional(readOnly = true)
    public boolean isOwner(UUID organizationId) {
        AuthUser user = currentUser.require();
        if (user.platformAdmin()) {
            return true;
        }
        return organizations.findById(organizationId)
                .flatMap(org -> memberships
                        .findByUserIdAndOrganizationIdAndStatus(user.id(), org.getId(), MembershipStatus.ACTIVE)
                        .or(() -> org.getParentId() == null ? Optional.empty() : memberships
                                .findByUserIdAndOrganizationIdAndStatus(user.id(), org.getParentId(), MembershipStatus.ACTIVE)))
                .flatMap(m -> roles.findById(m.getRoleId()))
                .map(r -> r.isSystemRole() && r.getRoleType() == RoleType.HEAD_OFFICE)
                .orElse(false);
    }

    private Optional<OrgAccess> find(UUID organizationId) {
        AuthUser user = currentUser.require();
        Optional<Organization> found = organizations.findById(organizationId);
        if (found.isEmpty()) {
            return Optional.empty();
        }
        Organization org = found.get();
        if (user.platformAdmin()) {
            return Optional.of(new OrgAccess(org.getId(), user.id(), allManage(), null));
        }
        Optional<Membership> direct = memberships.findByUserIdAndOrganizationIdAndStatus(user.id(), org.getId(), MembershipStatus.ACTIVE);
        if (direct.isPresent()) {
            return toAccess(org.getId(), user.id(), direct.get());
        }
        if (org.getParentId() != null) {
            Optional<Membership> parent = memberships.findByUserIdAndOrganizationIdAndStatus(user.id(), org.getParentId(), MembershipStatus.ACTIVE);
            if (parent.isPresent()) {
                Optional<Role> role = roles.findWithPermissionsById(parent.get().getRoleId());
                if (role.isPresent() && role.get().getRoleType() == RoleType.HEAD_OFFICE) {
                    return Optional.of(new OrgAccess(org.getId(), user.id(), role.get().permissionView(), null));
                }
            }
        }
        return Optional.empty();
    }

    private Optional<OrgAccess> toAccess(UUID orgId, UUID userId, Membership m) {
        Optional<Role> found = roles.findWithPermissionsById(m.getRoleId());
        if (found.isEmpty() || found.get().getRoleType() == RoleType.STUDENT) {
            return Optional.empty();
        }
        Role role = found.get();
        if (role.getRoleType() == RoleType.CENTER && m.getCenterId() == null) {
            // A center role without a center sees nothing rather than everything.
            return Optional.empty();
        }
        return Optional.of(new OrgAccess(orgId, userId, role.permissionView(), centersOf(role, m)));
    }

    /**
     * The centers a membership is limited to: null for head office (every center), the one center of a CENTER role,
     * the assigned centers of a CLUSTER role (empty until head office assigns some: then it sees no center data).
     */
    private static Set<UUID> centersOf(Role role, Membership m) {
        return switch (role.getRoleType()) {
            case HEAD_OFFICE, STUDENT -> null;
            case CENTER -> m.getCenterId() == null ? Set.of() : Set.of(m.getCenterId());
            case CLUSTER -> m.getClusterCenterIds();
        };
    }

    static Map<AppModule, AccessLevel> allManage() {
        Map<AppModule, AccessLevel> all = new EnumMap<>(AppModule.class);
        for (AppModule m : AppModule.values()) all.put(m, AccessLevel.MANAGE);
        return all;
    }
}
