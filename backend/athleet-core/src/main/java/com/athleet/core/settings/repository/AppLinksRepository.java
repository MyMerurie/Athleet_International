package com.athleet.core.settings.repository;

import com.athleet.core.settings.domain.AppLinks;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface AppLinksRepository extends JpaRepository<AppLinks, UUID> {

    Optional<AppLinks> findByOrganizationId(UUID organizationId);
}
