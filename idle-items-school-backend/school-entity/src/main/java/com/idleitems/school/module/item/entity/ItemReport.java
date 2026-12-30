package com.idleitems.school.module.item.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "item_reports")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class ItemReport {
    public enum Status { PENDING, TAKEN_DOWN, DISMISSED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long itemId;

    // 即使卖家修改或删除了商品，审核记录仍保留提交时的标题。
    @Column(nullable = false, length = 200)
    private String itemTitle;

    @Column(nullable = false)
    private Long reporterId;

    @Column(nullable = false, length = 500)
    private String reason;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Status status;

    @Column(nullable = false)
    private LocalDateTime createdAt;
    private Long reviewerId;
    private LocalDateTime reviewedAt;

    public ItemReport(Item item, Long reporterId, String reason) {
        this.itemId = item.getId();
        this.itemTitle = item.getTitle();
        this.reporterId = reporterId;
        this.reason = reason;
        this.status = Status.PENDING;
        this.createdAt = LocalDateTime.now();
    }

    public void review(Long reviewerId, Status status) {
        this.reviewerId = reviewerId;
        this.status = status;
        this.reviewedAt = LocalDateTime.now();
    }
}
