-- V1.0.11: 删除死字段和冗余索引
-- 基于前后端代码实际分析：这些字段/索引在代码中从未使用
-- 注意：item_status列已在之前的迁移中删除，此处不再处理

-- =============================================
-- 1. 删除 orders 表死字段
-- =============================================
-- tracking_no：数据库有但实体类未映射，代码中也未使用
ALTER TABLE orders DROP COLUMN tracking_no;
-- payment_status：代码用 order_status 判断，此字段全为0，死字段
ALTER TABLE orders DROP COLUMN payment_status;
-- shipping_status：代码用 order_status 判断，此字段全为0，死字段
ALTER TABLE orders DROP COLUMN shipping_status;

-- =============================================
-- 2. 删除 orders 表冗余索引
-- =============================================
-- idx_buyer_id 与 idx_orders_buyer_id 完全重复
DROP INDEX idx_buyer_id ON orders;
-- idx_seller_id 与 idx_orders_seller_id 完全重复
DROP INDEX idx_seller_id ON orders;
-- idx_order_no 与 UNIQUE order_no 索引重复
DROP INDEX idx_order_no ON orders;
-- idx_order_status 与 idx_orders_order_status 完全重复
DROP INDEX idx_order_status ON orders;
-- idx_orders_buyer_id 与 idx_orders_buyer_id_status 前缀重复
DROP INDEX idx_orders_buyer_id ON orders;
-- idx_orders_seller_id 与 idx_orders_seller_id_status 前缀重复
DROP INDEX idx_orders_seller_id ON orders;
-- idx_orders_order_no 与 UNIQUE order_no 索引重复
DROP INDEX idx_orders_order_no ON orders;
-- idx_orders_order_status 与 idx_orders_buyer_id_status/seller_id_status 覆盖
DROP INDEX idx_orders_order_status ON orders;
-- IDX_orders_buyer_id_order_status 与 idx_orders_buyer_id_status 完全重复
DROP INDEX IDX_orders_buyer_id_order_status ON orders;
-- IDX_orders_seller_id_order_status 与 idx_orders_seller_id_status 完全重复
DROP INDEX IDX_orders_seller_id_order_status ON orders;

-- =============================================
-- 3. 删除 chat_messages 表死字段
-- =============================================
-- send_time：后端从未设置，全部为NULL
ALTER TABLE chat_messages DROP COLUMN send_time;
-- receive_time：后端从未设置，全部为NULL
ALTER TABLE chat_messages DROP COLUMN receive_time;
-- message_status：后端从未使用
ALTER TABLE chat_messages DROP COLUMN message_status;

-- =============================================
-- 4. 删除 chat_messages 表冗余索引
-- =============================================
-- idx_chatmessages_chat_created 与 idx_chat_messages_chat_created 完全重复
DROP INDEX idx_chatmessages_chat_created ON chat_messages;
-- IDX_chat_messages_chat_id_send_time 基于已删除的 send_time 字段
DROP INDEX IDX_chat_messages_chat_id_send_time ON chat_messages;

-- =============================================
-- 5. 删除 chat_messages 孤儿数据（chat_id=1,2,3,4 的会话已不存在）
-- =============================================
DELETE FROM chat_messages WHERE chat_id IN (1, 2, 3, 4);

-- =============================================
-- 6. 删除 chats 表重复唯一索引
-- =============================================
-- UKa4fqri43jn5r3qy93xlueh64k 与 uk_buyer_seller_item 完全相同
DROP INDEX UKa4fqri43jn5r3qy93xlueh64k ON chats;

-- =============================================
-- 7. 删除 item_tags 表重复唯一索引
-- =============================================
-- UKlvi6cdtksmbkjihkfsk37huqi 与 uk_item_tag 完全相同
DROP INDEX UKlvi6cdtksmbkjihkfsk37huqi ON item_tags;

-- =============================================
-- 8. 删除 users 表冗余索引（UNI索引已覆盖普通索引）
-- =============================================
-- idx_username 与 UNIQUE username 完全重复
DROP INDEX idx_username ON users;
-- idx_email 与 UNIQUE email 完全重复
DROP INDEX idx_email ON users;
-- idx_phone 与 UNIQUE phone 完全重复
DROP INDEX idx_phone ON users;
-- idx_users_verified 被 IDX_users_role_status_verified 包含
DROP INDEX idx_users_verified ON users;
