package com.idleitems.school.module.carbon.service;

import com.idleitems.school.common.event.OrderCompletedEvent;
import com.idleitems.school.module.carbon.entity.CarbonRecord;
import com.idleitems.school.module.carbon.repository.CarbonRecordRepository;
import com.idleitems.school.module.category.entity.Category;
import com.idleitems.school.module.category.repository.CategoryRepository;
import com.idleitems.school.module.item.entity.Item;
import com.idleitems.school.module.item.repository.ItemRepository;
import com.idleitems.school.module.order.entity.Order;
import com.idleitems.school.module.order.repository.OrderRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.Optional;

@Slf4j
@Service
@RequiredArgsConstructor
public class CarbonService {

    private final CarbonRecordRepository carbonRecordRepository;
    private final ItemRepository itemRepository;
    private final CategoryRepository categoryRepository;
    private final OrderRepository orderRepository;

    /**
     * 树年吸碳量常量（kg/年）
     */
    private static final BigDecimal TREE_ANNUAL_ABSORPTION = new BigDecimal("18");

    // ==================== 动态减碳量计算 ====================

    /**
     * 根据物品成色返回系数。
     * 成色越好，减碳量越高（减少了同等新品的生产排放）。
     */
    private static BigDecimal getConditionFactor(Item.ItemCondition condition) {
        if (condition == null) return BigDecimal.ONE;
        return switch (condition) {
            case NEW -> new BigDecimal("1.20");
            case LIKE_NEW -> new BigDecimal("1.00");
            case GOOD -> new BigDecimal("0.80");
            case FAIR -> new BigDecimal("0.60");
            case POOR -> new BigDecimal("0.40");
        };
    }

    /**
     * 根据物品价格返回系数。
     * 高价物品隐含更多资源节约（制造新品的碳排放更高）。
     */
    private static BigDecimal getPriceFactor(BigDecimal price) {
        if (price == null || price.compareTo(BigDecimal.ZERO) <= 0) return BigDecimal.ONE;
        if (price.compareTo(new BigDecimal("500")) >= 0) return new BigDecimal("1.30");
        if (price.compareTo(new BigDecimal("100")) >= 0) return new BigDecimal("1.10");
        return BigDecimal.ONE;
    }

    /**
     * 计算动态减碳量 = 分类基础值 × 成色系数 × 价格系数
     */
    public BigDecimal calculateDynamicCarbonSaving(Item item, Category category) {
        BigDecimal base = category != null && category.getCarbonSavingKg() != null
                ? category.getCarbonSavingKg() : BigDecimal.ZERO;
        BigDecimal conditionFactor = getConditionFactor(item.getCondition());
        BigDecimal priceFactor = getPriceFactor(item.getPrice());
        return base.multiply(conditionFactor).multiply(priceFactor).setScale(2, RoundingMode.HALF_UP);
    }

    /**
     * 异步记录减碳量 — 订单完成时调用
     */
    @Async("carbonExecutor")
    @Transactional
    public void recordCarbonSaving(OrderCompletedEvent event) {
        try {
            // 查询订单获取 itemId
            Optional<Order> orderOpt = orderRepository.findById(event.getOrderId());
            if (orderOpt.isEmpty()) {
                log.warn("Order not found for carbon record: orderId={}", event.getOrderId());
                return;
            }
            Order order = orderOpt.get();

            // 根据 itemId 查询物品
            Optional<Item> itemOpt = itemRepository.findById(order.getItemId());
            if (itemOpt.isEmpty()) {
                log.warn("Item not found for carbon record: itemId={}", order.getItemId());
                return;
            }
            Item item = itemOpt.get();

            // 根据 categoryId 查询分类
            Long categoryId = item.getCategoryId();
            Optional<Category> categoryOpt = categoryRepository.findById(categoryId);
            Category category = categoryOpt.orElse(null);

            // 动态计算减碳量
            BigDecimal carbonSavingKg = calculateDynamicCarbonSaving(item, category);
            BigDecimal conditionFactor = getConditionFactor(item.getCondition());
            BigDecimal priceFactor = getPriceFactor(item.getPrice());

            // 保存碳减排记录
            CarbonRecord record = new CarbonRecord();
            record.setOrderId(event.getOrderId());
            record.setItemId(order.getItemId());
            record.setBuyerId(event.getBuyerId());
            record.setSellerId(event.getSellerId());
            record.setCategoryId(categoryId);
            record.setCarbonSavingKg(carbonSavingKg);
            record.setConditionFactor(conditionFactor);
            record.setPriceFactor(priceFactor);

            carbonRecordRepository.save(record);
            log.info("Carbon record saved: orderId={}, itemId={}, carbonSavingKg={}, conditionFactor={}, priceFactor={}",
                    event.getOrderId(), order.getItemId(), carbonSavingKg, conditionFactor, priceFactor);
        } catch (Exception e) {
            // 异步记录，异常不影响主流程
            log.error("Failed to record carbon saving for orderId={}", event.getOrderId(), e);
        }
    }

    /**
     * 获取本月统计
     */
    public MonthlyStats getMonthlyStats() {
        LocalDate now = LocalDate.now();
        LocalDateTime monthStart = now.withDayOfMonth(1).atStartOfDay();
        LocalDateTime monthEnd = now.atTime(LocalTime.MAX);

        BigDecimal monthlySavingKg = carbonRecordRepository.findTotalByCreatedAtBetween(monthStart, monthEnd);
        Long transactionCount = carbonRecordRepository.countByCreatedAtBetween(monthStart, monthEnd);
        Long participantCount = carbonRecordRepository.countDistinctBuyerIdByCreatedAtBetween(monthStart, monthEnd);

        // treeEquivalent = monthlySavingKg / 18
        long treeEquivalent = 0;
        if (monthlySavingKg.compareTo(BigDecimal.ZERO) > 0) {
            treeEquivalent = monthlySavingKg.divide(TREE_ANNUAL_ABSORPTION, 0, RoundingMode.DOWN).longValue();
        }

        return new MonthlyStats(monthlySavingKg, treeEquivalent, transactionCount, participantCount);
    }

    /**
     * 获取累计总减碳量
     */
    public BigDecimal getTotalSavingKg() {
        return carbonRecordRepository.findTotalAllTime();
    }

    /**
     * 本月统计 DTO
     */
    @lombok.Data
    @lombok.AllArgsConstructor
    public static class MonthlyStats {
        private BigDecimal monthlySavingKg;
        private long treeEquivalent;
        private long transactionCount;
        private long participantCount;
    }
}
