package com.idleitems.school.module.category.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(name = "feedback_images", uniqueConstraints = @UniqueConstraint(columnNames = {"feedback_id", "image_index"}))
public class FeedbackImage {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "feedback_id", nullable = false)
    private Long feedbackId;

    @Column(name = "image_index", nullable = false)
    private int imageIndex;

    @Column(name = "content_type", nullable = false, length = 32)
    private String contentType;

    @Lob
    @Column(name = "image_data", nullable = false, length = 5 * 1024 * 1024)
    private byte[] imageData;
}
