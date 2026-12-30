CREATE TABLE feedback_images (
    id BIGINT NOT NULL AUTO_INCREMENT,
    feedback_id BIGINT NOT NULL,
    image_index INT NOT NULL,
    content_type VARCHAR(32) NOT NULL,
    image_data MEDIUMBLOB NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_feedback_image (feedback_id, image_index),
    CONSTRAINT fk_feedback_image_feedback FOREIGN KEY (feedback_id) REFERENCES category_feedbacks (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

UPDATE dict_types SET type_name = '反馈类型', description = '用户意见反馈类型'
WHERE type_code = 'CATEGORY_FEEDBACK_TYPE';

UPDATE dict_items SET item_label = '分类无效'
WHERE type_code = 'CATEGORY_FEEDBACK_TYPE' AND item_value = 'INVALID' AND item_label = '无效分类';

UPDATE dict_items SET item_label = '其他反馈'
WHERE type_code = 'CATEGORY_FEEDBACK_TYPE' AND item_value = 'OTHER' AND item_label = '其他';

INSERT INTO dict_items (type_code, item_value, item_label, sort_order) VALUES
    ('CATEGORY_FEEDBACK_TYPE', 'BUG', '功能异常', 10),
    ('CATEGORY_FEEDBACK_TYPE', 'SUGGESTION', '功能建议', 20),
    ('CATEGORY_FEEDBACK_TYPE', 'TRADE', '交易问题', 30),
    ('CATEGORY_FEEDBACK_TYPE', 'ACCOUNT', '账号问题', 40),
    ('CATEGORY_FEEDBACK_TYPE', 'CATEGORY', '调整分类', 50);
