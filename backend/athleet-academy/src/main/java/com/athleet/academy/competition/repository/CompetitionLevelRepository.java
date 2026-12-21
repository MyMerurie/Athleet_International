package com.athleet.academy.competition.repository;

import com.athleet.academy.competition.domain.CompetitionLevel;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CompetitionLevelRepository extends JpaRepository<CompetitionLevel, UUID> {

    List<CompetitionLevel> findByOrganizationIdOrderBySortOrderAscNameAsc(UUID organizationId);

    Optional<CompetitionLevel> findByIdAndOrganizationId(UUID id, UUID organizationId);
}
