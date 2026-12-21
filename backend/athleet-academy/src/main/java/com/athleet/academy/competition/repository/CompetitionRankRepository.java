package com.athleet.academy.competition.repository;

import com.athleet.academy.competition.domain.CompetitionRank;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CompetitionRankRepository extends JpaRepository<CompetitionRank, UUID> {

    List<CompetitionRank> findByOrganizationIdOrderBySortOrderAscLabelAsc(UUID organizationId);

    Optional<CompetitionRank> findByIdAndOrganizationId(UUID id, UUID organizationId);
}
