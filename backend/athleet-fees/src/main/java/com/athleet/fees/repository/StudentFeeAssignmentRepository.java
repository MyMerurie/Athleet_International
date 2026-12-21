package com.athleet.fees.repository;

import com.athleet.core.iam.service.CenterScope;
import com.athleet.fees.domain.AssignmentStatus;
import com.athleet.fees.domain.StudentFeeAssignment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface StudentFeeAssignmentRepository extends JpaRepository<StudentFeeAssignment, UUID> {

    Optional<StudentFeeAssignment> findByIdAndOrganizationId(UUID id, UUID organizationId);

    @Query("""
            select a from StudentFeeAssignment a
            where a.organizationId = :orgId
              and (:#{#scope.all()} = true or a.centerId in :#{#scope.ids()})
              and (:studentId is null or a.studentId = :studentId)
              and (:status is null or a.status = :status)
            order by a.createdAt desc
            """)
    List<StudentFeeAssignment> search(UUID orgId, CenterScope scope, UUID studentId, AssignmentStatus status);
}
