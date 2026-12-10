package com.athleet.core.iam.repository;

import com.athleet.core.iam.domain.AppUser;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AppUserRepository extends JpaRepository<AppUser, UUID> {

    Optional<AppUser> findByEmailIgnoreCase(String email);

    List<AppUser> findByMobile(String mobile);

    Optional<AppUser> findByCountryCodeAndMobile(String countryCode, String mobile);

    List<AppUser> findByIdIn(Collection<UUID> ids);

    @Modifying
    @Query("update AppUser u set u.lastLoginAt = :at where u.id = :id")
    void recordLogin(UUID id, Instant at);

    /** Only ever moves forward, so an old tab cannot bring back notes already closed. */
    @Modifying
    @Query("update AppUser u set u.lastSeenRelease = :release where u.id = :id and (u.lastSeenRelease is null or u.lastSeenRelease < :release)")
    void recordSeenRelease(UUID id, String release);

    List<AppUser> findByPlatformAdminTrueAndStatusOrderByFirstNameAsc(com.athleet.core.iam.domain.UserStatus status);

    /** Other platform admins who are active and able to sign in (a password is set). */
    @Query("""
            select count(u) from AppUser u
            where u.platformAdmin = true and u.status = com.athleet.core.iam.domain.UserStatus.ACTIVE
              and u.passwordHash is not null and u.id <> :excludedUserId
            """)
    long countUsablePlatformAdmins(UUID excludedUserId);

    @Query("select u.status from AppUser u where u.id = :id")
    Optional<com.athleet.core.iam.domain.UserStatus> findStatusById(UUID id);
}
