package com.athleet.academy.rating.repository;

import com.athleet.academy.rating.domain.RatingLabel;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface RatingLabelRepository extends JpaRepository<RatingLabel, UUID> {

    List<RatingLabel> findByOrganizationId(UUID organizationId);
}
