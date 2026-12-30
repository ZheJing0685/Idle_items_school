package com.idleitems.school.module.item.repository;

import com.idleitems.school.module.item.entity.ItemReport;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import java.util.Optional;

public interface ItemReportRepository extends JpaRepository<ItemReport, Long> {
    boolean existsByItemIdAndReporterIdAndStatus(Long itemId, Long reporterId, ItemReport.Status status);

    Page<ItemReport> findByStatus(ItemReport.Status status, Pageable pageable);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<ItemReport> findForReviewById(Long id);
}
