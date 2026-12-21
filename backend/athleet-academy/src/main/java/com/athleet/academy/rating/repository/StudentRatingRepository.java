package com.athleet.academy.rating.repository;

import com.athleet.academy.rating.domain.StudentRating;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface StudentRatingRepository extends JpaRepository<StudentRating, UUID> {

    List<StudentRating> findByStudentIdAndOrganizationIdOrderByRatedOnDescCreatedAtDesc(UUID studentId, UUID organizationId);

    Optional<StudentRating> findByIdAndStudentIdAndOrganizationId(UUID id, UUID studentId, UUID organizationId);

    boolean existsByCategoryId(UUID categoryId);

    @Query("select r.categoryId, count(r) from StudentRating r where r.organizationId = :organizationId group by r.categoryId")
    List<Object[]> countByCategory(UUID organizationId);
}
