package com.athleet.academy.competition.repository;

import com.athleet.academy.competition.domain.StudentCompetition;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface StudentCompetitionRepository extends JpaRepository<StudentCompetition, UUID> {

    List<StudentCompetition> findByStudentIdAndOrganizationIdOrderByCompetitionDateDescCreatedAtDesc(
            UUID studentId, UUID organizationId);

    Optional<StudentCompetition> findByIdAndStudentIdAndOrganizationId(UUID id, UUID studentId, UUID organizationId);

    boolean existsByLevelId(UUID levelId);

    boolean existsByRankId(UUID rankId);

    @Query("select c.levelId, count(c) from StudentCompetition c where c.organizationId = :organizationId group by c.levelId")
    List<Object[]> countByLevel(UUID organizationId);

    @Query("select c.rankId, count(c) from StudentCompetition c where c.organizationId = :organizationId group by c.rankId")
    List<Object[]> countByRank(UUID organizationId);
}
