-- ============================================================
-- Demo Seed Data for idle_items_school (毕业设计演示用)
-- 所有用户密码: demo1234 (BCrypt: $2a$10$N.zmdr9k7uOCQb376NoUnuTJ8iAt6Z5EHsM8lE9lBOsl7iKTVKIUi)
-- 使用方法: 先导入 idle_items_school.sql，再执行此脚本
-- ============================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ----------------------------
-- 演示用户 (5个)
-- ----------------------------
INSERT INTO `users` (`username`, `password`, `email`, `role`, `status`, `verified`, `school_name`, `credit_score`, `login_count`, `phone`, `nickname`, `student_id`, `created_at`, `updated_at`) VALUES
('admin',      '$2a$10$N.zmdr9k7uOCQb376NoUnuTJ8iAt6Z5EHsM8lE9lBOsl7iKTVKIUi', 'admin@school.com',   'ADMIN',    'ACTIVE', true,  '示例大学', 100, 1, '13800000001', '管理员',     'ADMIN001', NOW(), NOW()),
('seller_demo','$2a$10$N.zmdr9k7uOCQb376NoUnuTJ8iAt6Z5EHsM8lE9lBOsl7iKTVKIUi', 'seller@school.com',  'STUDENT',  'ACTIVE', true,  '示例大学',  95, 1, '13800000002', '卖家Demo',  '2025001001', NOW(), NOW()),
('buyer_demo', '$2a$10$N.zmdr9k7uOCQb376NoUnuTJ8iAt6Z5EHsM8lE9lBOsl7iKTVKIUi', 'buyer@school.com',   'STUDENT',  'ACTIVE', true,  '示例大学',  90, 1, '13800000003', '买家Demo',  '2025001002', NOW(), NOW()),
('user3',      '$2a$10$N.zmdr9k7uOCQb376NoUnuTJ8iAt6Z5EHsM8lE9lBOsl7iKTVKIUi', 'user3@school.com',   'STUDENT',  'ACTIVE', false, '示例大学',  85, 0, '13800000004', '测试用户三','2025001003', NOW(), NOW()),
('user4',      '$2a$10$N.zmdr9k7uOCQb376NoUnuTJ8iAt6Z5EHsM8lE9lBOsl7iKTVKIUi', 'user4@school.com',   'STUDENT',  'ACTIVE', true,  '示例大学',  88, 0, '13800000005', '测试用户四','2025001004', NOW(), NOW());

-- ----------------------------
-- 演示物品 (6个，覆盖不同分类和成色)
-- 分类ID参考: 8=手机, 12=教材教辅, 17=鞋类, 23=外设, 19=护肤品, 13=小说文学
-- ----------------------------
INSERT INTO `items` (`user_id`, `category_id`, `title`, `description`, `price`, `original_price`, `item_condition`, `status`, `view_count`, `favorite_count`, `cover_image`, `tags`, `brand`, `location`, `is_bargain_allowed`, `delivery_method`, `contact_type`, `created_at`, `updated_at`) VALUES
(2, 8,  'iPhone 13 128G 黑色',          '自用一年，保养良好，配件齐全，电池健康度90%',  3299.00, 5999.00, 'LIKE_NEW', 'ON_SALE', 156, 23, NULL, '手机,苹果,智能', 'Apple',   '南区宿舍', true,  '面交', 'WECHAT', NOW(), NOW()),
(2, 12, '高等数学第七版上下册',          '同济版，九成新，无笔记无破损，备考必备',        25.00,  89.00, 'GOOD',     'ON_SALE',  89, 12, NULL, '教材,数学,同济', NULL,    '北区书店', true,  '面交', 'WECHAT', NOW(), NOW()),
(3, 17, '耐克Air Force 1 白色42码',     '穿过两次，几乎全新，正品带票',                 280.00, 749.00, 'LIKE_NEW', 'ON_SALE', 234, 45, NULL, '球鞋,运动,耐克', 'Nike',    '东区操场', true,  '面交', 'WECHAT', NOW(), NOW()),
(3, 23, '机械键盘 Cherry轴',            '自建站，青轴，九成新，键帽已清洗',              180.00, 499.00, 'GOOD',     'ON_SALE',  67,  8, NULL, '键盘,机械,外设', 'Cherry',  '西区食堂', false, '面交', 'WECHAT', NOW(), NOW()),
(4, 19, '小米加湿器 全新未拆',           '毕业季转让，全新带包装，正品保证',              45.00,  99.00, 'NEW',      'ON_SALE',  42,  5, NULL, '家居,加湿器,小米', 'Xiaomi','南区宿舍', true,  '面交', 'WECHAT', NOW(), NOW()),
(5, 13, '英语六级真题全套',              '含听力光盘，2018-2024年，九成新',               15.00,  45.00, 'GOOD',     'ON_SALE',  31,  3, NULL, '四六级,英语,真题', NULL,    '北区图书馆',true,  '面交', 'WECHAT', NOW(), NOW());

-- ----------------------------
-- 演示订单 (2个已完成订单，用于展示碳减排统计)
-- 订单1: buyer_demo(3) 从 seller_demo(2) 购买 iPhone 13
-- 订单2: buyer_demo(3) 从 seller_demo(2) 购买 高等数学
-- ----------------------------
INSERT INTO `orders` (`order_no`, `buyer_id`, `seller_id`, `item_id`, `item_title`, `item_image`, `price`, `order_status`, `buyer_name`, `buyer_phone`, `buyer_address`, `payment_method`, `payment_time`, `complete_time`, `created_at`, `updated_at`) VALUES
('DEMO20250101001', 3, 2, 1, 'iPhone 13 128G 黑色', NULL, 3299.00, 'COMPLETED', '张三', '13800138001', '南区宿舍3号楼', 'OFFLINE', DATE_ADD(NOW(), INTERVAL -7 DAY), DATE_ADD(NOW(), INTERVAL -1 DAY), DATE_ADD(NOW(), INTERVAL -10 DAY), NOW()),
('DEMO20250101002', 3, 2, 2, '高等数学第七版上下册', NULL,   25.00, 'COMPLETED', '张三', '13800138001', '南区宿舍3号楼', 'OFFLINE', DATE_ADD(NOW(), INTERVAL -3 DAY), DATE_ADD(NOW(), INTERVAL -1 DAY), DATE_ADD(NOW(), INTERVAL -5 DAY),  NOW());

-- ----------------------------
-- 演示碳减排记录 (基于动态模型计算)
-- iPhone: base=0, condition=LIKE_NEW(1.0), price>=500(1.3) -> 实际为0（分类基础值未配置）
-- 高等数学: base=15.00, condition=GOOD(0.8), price<100(1.0) -> 12.00kg
-- 注意：categories表中各分类的carbon_saving_kg需管理员在后台配置
-- ----------------------------
INSERT INTO `carbon_records` (`order_id`, `item_id`, `buyer_id`, `seller_id`, `category_id`, `carbon_saving_kg`, `condition_factor`, `price_factor`, `created_at`) VALUES
(1, 1, 3, 2, 8,  0.00, 1.00, 1.30, NOW()),
(2, 2, 3, 2, 12, 12.00, 0.80, 1.00, NOW());

SET FOREIGN_KEY_CHECKS = 1;