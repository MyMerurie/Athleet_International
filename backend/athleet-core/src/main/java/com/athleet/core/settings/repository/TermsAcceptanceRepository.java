package com.athleet.core.settings.repository;

import com.athleet.core.settings.domain.TermsAcceptance;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TermsAcceptanceRepository extends JpaRepository<TermsAcceptance, UUID> {

    Optional<TermsAcceptance> findByTermsVersionIdAndUserId(UUID termsVersionId, UUID userId);

    interface VersionCount {
        UUID getVersionId();

        long getTotal();
    }

    @Query("""
            select a.termsVersionId as versionId, count(a) as total from TermsAcceptance a
            where a.organizationId = :organizationId group by a.termsVersionId""")
    List<VersionCount> countByVersion(UUID organizationId);

    interface AcceptedBy {
        String getFirstName();

        String getLastName();

        String getEmail();

        Instant getAcceptedAt();
    }

    @Query(value = """
            select u.firstName as firstName, u.lastName as lastName, u.email as email, a.acceptedAt as acceptedAt
            from TermsAcceptance a, AppUser u
            where u.id = a.userId and a.termsVersionId = :termsVersionId
            order by a.acceptedAt desc, a.id""",
            countQuery = "select count(a) from TermsAcceptance a where a.termsVersionId = :termsVersionId")
    Page<AcceptedBy> findAcceptances(UUID termsVersionId, Pageable pageable);
}
