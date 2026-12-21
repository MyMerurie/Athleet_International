package com.athleet.core.iam.repository;

import com.athleet.core.iam.domain.Membership;
import com.athleet.core.iam.domain.MembershipStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface MembershipRepository extends JpaRepository<Membership, UUID> {

    List<Membership> findByUserIdAndStatus(UUID userId, MembershipStatus status);

    Optional<Membership> findByUserIdAndOrganizationIdAndStatus(UUID userId, UUID organizationId, MembershipStatus status);

    Optional<Membership> findByUserIdAndOrganizationId(UUID userId, UUID organizationId);

    Optional<Membership> findByIdAndOrganizationId(UUID id, UUID organizationId);

    boolean existsByRoleId(UUID roleId);

    /** Every academy this person belongs to or has left. */
    List<Membership> findByUserId(UUID userId);

    long countByRoleIdAndStatus(UUID roleId, MembershipStatus status);

    long countByOrganizationIdAndStatus(UUID organizationId, MembershipStatus status);

    /**
     * Owners of the organization who can actually take over from a platform admin: active, able to sign in (a password
     * is set), not a platform admin themselves, and not the excluded user.
     */
    @Query("""
            select count(m) from Membership m, Role r, AppUser u
            where r.id = m.roleId and u.id = m.userId and m.organizationId = :orgId and m.status = :status
              and r.systemRole = true and r.roleType = com.athleet.core.iam.domain.RoleType.HEAD_OFFICE
              and u.status = com.athleet.core.iam.domain.UserStatus.ACTIVE and u.passwordHash is not null
              and u.platformAdmin = false and u.id <> :excludedUserId
            """)
    long countUsableOwners(UUID orgId, MembershipStatus status, UUID excludedUserId);

    /** Whether any staff member works at the center: assigned to it, or a cluster role that includes it. */
    @Query("""
            select count(m) > 0 from Membership m
            where m.status = :status and (m.centerId = :centerId or :centerId member of m.clusterCenterIds)
            """)
    boolean anyForCenter(UUID centerId, MembershipStatus status);

    @Query("select m.userId from Membership m where m.organizationId = :orgId and m.status = :status and m.userId in :userIds")
    List<UUID> userIdsInOrganization(UUID orgId, MembershipStatus status, java.util.Collection<UUID> userIds);

    /**
     * Of these users, those who may work at the center: head-office staff, staff assigned to that center, or cluster
     * staff whose centers include it.
     */
    @Query("""
            select m.userId from Membership m, Role r where r.id = m.roleId
              and m.organizationId = :orgId and m.status = :status and m.userId in :userIds
              and (r.roleType = com.athleet.core.iam.domain.RoleType.HEAD_OFFICE or m.centerId = :centerId
                   or (r.roleType = com.athleet.core.iam.domain.RoleType.CLUSTER and :centerId member of m.clusterCenterIds))
            """)
    List<UUID> userIdsForCenter(UUID orgId, UUID centerId, MembershipStatus status, java.util.Collection<UUID> userIds);

    /** Of these users, those assigned to one of these centers (head-office and cluster staff excluded). */
    @Query("""
            select m.userId from Membership m where m.organizationId = :orgId and m.status = :status and m.userId in :userIds
              and m.centerId in :centerIds
            """)
    List<UUID> userIdsAssignedToCenters(UUID orgId, java.util.Collection<UUID> centerIds, MembershipStatus status,
                                        java.util.Collection<UUID> userIds);

    /** Users with a staff (non-student) membership in the organization. */
    @Query("""
            select m.userId from Membership m, Role r where r.id = m.roleId and m.organizationId = :orgId
              and m.status = :status and r.roleType <> com.athleet.core.iam.domain.RoleType.STUDENT
            """)
    List<UUID> staffUserIds(UUID orgId, MembershipStatus status);

    /** Users with a staff (non-student) membership assigned to one of these centers (head-office staff excluded). */
    @Query("""
            select m.userId from Membership m, Role r where r.id = m.roleId and m.organizationId = :orgId
              and m.status = :status and m.centerId in :centerIds and r.roleType <> com.athleet.core.iam.domain.RoleType.STUDENT
            """)
    List<UUID> staffUserIdsAssignedToCenters(UUID orgId, java.util.Collection<UUID> centerIds, MembershipStatus status);
}
