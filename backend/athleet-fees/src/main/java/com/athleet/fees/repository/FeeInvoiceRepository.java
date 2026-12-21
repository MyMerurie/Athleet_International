package com.athleet.fees.repository;

import com.athleet.core.iam.service.CenterScope;
import com.athleet.fees.domain.FeeInvoice;
import com.athleet.fees.domain.InvoiceStatus;
import com.athleet.fees.domain.OrderType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface FeeInvoiceRepository extends JpaRepository<FeeInvoice, UUID> {

    Optional<FeeInvoice> findByIdAndOrganizationId(UUID id, UUID organizationId);

    @Query("""
            select i from FeeInvoice i
            where i.organizationId = :orgId
              and (:#{#scope.all()} = true or i.centerId in :#{#scope.ids()})
              and (:studentId is null or i.studentId = :studentId)
              and (:status is null or i.status = :status)
              and (:orderType is null or i.orderType = :orderType)
              and (:fromDate is null or i.dueDate >= :fromDate)
              and (:toDate is null or i.dueDate <= :toDate)
              and (:search is null or lower(i.invoiceNumber) like :search or lower(i.description) like :search)
            order by i.dueDate desc, i.createdAt desc
            """)
    Page<FeeInvoice> search(UUID orgId, CenterScope scope, UUID studentId, InvoiceStatus status, OrderType orderType,
                            LocalDate fromDate, LocalDate toDate, String search, Pageable pageable);

    @Query("""
            select i from FeeInvoice i
            where i.organizationId = :orgId
              and (:#{#scope.all()} = true or i.centerId in :#{#scope.ids()})
              and (:fromDate is null or i.dueDate >= :fromDate)
              and (:toDate is null or i.dueDate <= :toDate)
            order by i.dueDate desc
            """)
    List<FeeInvoice> findAllForReport(UUID orgId, CenterScope scope, LocalDate fromDate, LocalDate toDate);

    List<FeeInvoice> findByAssignmentIdOrderByInstallmentNoAsc(UUID assignmentId);
}
