-- 碳减排动态模型：新增条件系数和价格系数字段
ALTER TABLE carbon_records
    ADD COLUMN condition_factor DECIMAL(5,2) NOT NULL DEFAULT 1.00 COMMENT '成色系数' AFTER category_id,
    ADD COLUMN price_factor DECIMAL(5,2) NOT NULL DEFAULT 1.00 COMMENT '价格系数' AFTER condition_factor;
