package com.athleet.core.settings.repository;

import com.athleet.core.settings.domain.TermsStatus;
import com.athleet.core.settings.domain.TermsVersion;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TermsVersionRepository extends JpaRepository<TermsVersion, UUID> {

    Optional<TermsVersion> findByOrganizationIdAndStatus(UUID organizationId, TermsStatus status);

    List<TermsVersion> findByOrganizationIdAndStatusOrderByVersionNoDesc(UUID organizationId, TermsStatus status);

    /** The version in force: the highest published number. */
    Optional<TermsVersion> findFirstByOrganizationIdAndStatusOrderByVersionNoDesc(UUID organizationId, TermsStatus status);

    Optional<TermsVersion> findByIdAndOrganizationIdAndStatus(UUID id, UUID organizationId, TermsStatus status);
}
