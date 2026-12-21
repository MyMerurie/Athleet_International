package com.athleet.fees.repository;

import com.athleet.core.iam.service.CenterScope;
import com.athleet.fees.domain.ChequeStatus;
import com.athleet.fees.domain.FeeCheque;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.Optional;
import java.util.UUID;

public interface FeeChequeRepository extends JpaRepository<FeeCheque, UUID> {

    Optional<FeeCheque> findByIdAndOrganizationId(UUID id, UUID organizationId);

    @Query("""
            select c from FeeCheque c
            where c.organizationId = :orgId
              and (:#{#scope.all()} = true or c.centerId in :#{#scope.ids()})
              and (:status is null or c.status = :status)
              and (:search is null or lower(c.chequeNumber) like :search or lower(c.bankName) like :search)
            order by c.chequeDate desc, c.createdAt desc
            """)
    Page<FeeCheque> search(UUID orgId, CenterScope scope, ChequeStatus status, String search, Pageable pageable);
}
