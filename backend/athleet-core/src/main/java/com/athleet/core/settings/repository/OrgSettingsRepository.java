package com.athleet.core.settings.repository;

import com.athleet.core.settings.domain.OrgSettings;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface OrgSettingsRepository extends JpaRepository<OrgSettings, UUID> {

    Optional<OrgSettings> findByOrganizationId(UUID organizationId);
}
