package com.idleitems.school.module.category.repository;

import com.idleitems.school.module.category.entity.FeedbackImage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface FeedbackImageRepository extends JpaRepository<FeedbackImage, Long> {
    @Query("""
            select i from FeedbackImage i join CategoryFeedback f on f.id = i.feedbackId
            where i.feedbackId = :feedbackId and i.imageIndex = :index
              and (f.userId = :userId or :admin = true)
            """)
    Optional<FeedbackImage> findVisibleImage(@Param("feedbackId") Long feedbackId, @Param("index") int index,
                                             @Param("userId") Long userId, @Param("admin") boolean admin);
}
