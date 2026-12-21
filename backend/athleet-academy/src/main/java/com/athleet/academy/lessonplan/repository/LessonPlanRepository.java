package com.athleet.academy.lessonplan.repository;

import com.athleet.academy.lessonplan.domain.LessonPlan;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;

import java.util.Optional;
import java.util.UUID;

public interface LessonPlanRepository extends JpaRepository<LessonPlan, UUID>, JpaSpecificationExecutor<LessonPlan> {

    Optional<LessonPlan> findByIdAndOrganizationId(UUID id, UUID organizationId);

    boolean existsByCenterId(UUID centerId);

    @Query("select count(p) > 0 from LessonPlan p join p.items i where i.drillId = :drillId")
    boolean usesDrill(UUID drillId);
}
