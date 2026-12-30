CREATE TABLE item_reports (
    id BIGINT NOT NULL AUTO_INCREMENT,
    item_id BIGINT NOT NULL,
    item_title VARCHAR(200) NOT NULL,
    reporter_id BIGINT NOT NULL,
    reason VARCHAR(500) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    created_at DATETIME(6) NOT NULL,
    reviewer_id BIGINT NULL,
    reviewed_at DATETIME(6) NULL,
    PRIMARY KEY (id),
    INDEX idx_item_reports_queue (status, created_at, id),
    INDEX idx_item_reports_reporter (item_id, reporter_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
