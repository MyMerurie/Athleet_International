package com.athleet.academy.rating.repository;

import com.athleet.academy.rating.domain.RatingCategory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface RatingCategoryRepository extends JpaRepository<RatingCategory, UUID> {

    List<RatingCategory> findByOrganizationIdOrderBySortOrderAscNameAsc(UUID organizationId);

    Optional<RatingCategory> findByIdAndOrganizationId(UUID id, UUID organizationId);
}
