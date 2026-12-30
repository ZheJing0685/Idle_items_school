package com.idleitems.school.module.category.repository;

import com.idleitems.school.module.category.entity.CategoryFeedback;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Set;

@Repository
public interface CategoryFeedbackRepository extends JpaRepository<CategoryFeedback, Long> {
    Page<CategoryFeedback> findByUserIdOrderByCreatedAtDesc(Long userId, Pageable pageable);
    Page<CategoryFeedback> findByStatus(CategoryFeedback.FeedbackStatus status, Pageable pageable);
    Page<CategoryFeedback> findAllByOrderByCreatedAtDesc(Pageable pageable);

    @Query("select f from CategoryFeedback f where f.feedbackType in :types and (:status is null or f.status = :status)")
    Page<CategoryFeedback> findByTypesAndStatus(@Param("types") Set<CategoryFeedback.FeedbackType> types,
                                                @Param("status") CategoryFeedback.FeedbackStatus status,
                                                Pageable pageable);

    long countByStatus(CategoryFeedback.FeedbackStatus status);
}
