package com.athleet.fees.repository;

import com.athleet.core.iam.service.CenterScope;
import com.athleet.fees.domain.FeePayment;
import com.athleet.fees.domain.PaymentMode;
import com.athleet.fees.domain.PaymentStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface FeePaymentRepository extends JpaRepository<FeePayment, UUID>, JpaSpecificationExecutor<FeePayment> {

    Optional<FeePayment> findByIdAndOrganizationId(UUID id, UUID organizationId);

    Optional<FeePayment> findByOrganizationIdAndIdempotencyKey(UUID organizationId, String idempotencyKey);

    Optional<FeePayment> findByGatewayOrderId(String gatewayOrderId);

    List<FeePayment> findByInvoiceIdOrderByCreatedAtDesc(UUID invoiceId);

    @Query("""
            select p from FeePayment p
            where p.organizationId = :orgId
              and (:#{#scope.all()} = true or p.centerId in :#{#scope.ids()})
              and (:studentId is null or p.studentId = :studentId)
              and (:status is null or p.status = :status)
              and (:mode is null or p.paymentMode = :mode)
              and (:fromTs is null or p.createdAt >= :fromTs)
              and (:toTs is null or p.createdAt <= :toTs)
            order by p.createdAt desc
            """)
    Page<FeePayment> search(UUID orgId, CenterScope scope, UUID studentId, PaymentStatus status, PaymentMode mode,
                            Instant fromTs, Instant toTs, Pageable pageable);

    @Query("""
            select p from FeePayment p
            where p.organizationId = :orgId
              and (:#{#scope.all()} = true or p.centerId in :#{#scope.ids()})
              and p.status = com.athleet.fees.domain.PaymentStatus.COMPLETED
              and (:fromTs is null or p.paidAt >= :fromTs)
              and (:toTs is null or p.paidAt <= :toTs)
            order by p.paidAt desc
            """)
    List<FeePayment> completedForReport(UUID orgId, CenterScope scope, Instant fromTs, Instant toTs);
}
