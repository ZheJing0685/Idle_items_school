package com.idleitems.school.module.order.service;

import com.idleitems.school.common.BusinessException;
import com.idleitems.school.common.ErrorCode;
import com.idleitems.school.module.order.dto.AdminOrderResponse;
import com.idleitems.school.module.order.dto.OrderSummaryResponse;
import com.idleitems.school.module.item.entity.Item;
import com.idleitems.school.module.order.entity.Order;
import com.idleitems.school.module.item.repository.ItemRepository;
import com.idleitems.school.module.order.repository.OrderRepository;
import com.idleitems.school.module.order.repository.ReviewRepository;
import com.idleitems.school.module.user.entity.User;
import com.idleitems.school.module.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Slf4j
@Service
@RequiredArgsConstructor
public class OrderQueryService {

    private final OrderRepository orderRepository;
    private final ItemRepository itemRepository;
    private final ReviewRepository reviewRepository;
    private final UserRepository userRepository;

    public static final List<Order.OrderStatus> ACTIVE_STATUSES = List.of(
            Order.OrderStatus.PENDING_PAYMENT,
            Order.OrderStatus.PENDING_SHIPMENT,
            Order.OrderStatus.SHIPPED,
            Order.OrderStatus.REFUND_REQUESTED
    );

    public Order getOrderById(Long orderId, Long userId) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new BusinessException(ErrorCode.ORDER_NOT_FOUND));

        if (!order.getBuyerId().equals(userId) && !order.getSellerId().equals(userId)) {
            throw new BusinessException(ErrorCode.OPERATION_NOT_ALLOWED, "无权查看此订单");
        }

        return order;
    }

    public Page<Order> getBuyerOrders(Long buyerId, Order.OrderStatus status, Pageable pageable) {
        if (status != null) {
            return orderRepository.findByBuyerIdAndOrderStatus(buyerId, status, pageable);
        }
        return orderRepository.findByBuyerId(buyerId, pageable);
    }

    public Page<Order> getSellerOrders(Long sellerId, Order.OrderStatus status, Pageable pageable) {
        if (status != null) {
            return orderRepository.findBySellerIdAndOrderStatus(sellerId, status, pageable);
        }
        return orderRepository.findBySellerId(sellerId, pageable);
    }

    public Page<OrderSummaryResponse> getBuyerOrderSummaries(Long buyerId, Order.OrderStatus status, Pageable pageable) {
        Page<Order> orders = getBuyerOrders(buyerId, status, pageable);
        List<Long> orderIds = orders.getContent().stream()
                .map(Order::getId)
                .toList();
        Set<Long> reviewedOrderIds = new HashSet<>();
        if (!orderIds.isEmpty()) {
            reviewedOrderIds.addAll(reviewRepository.findReviewedOrderIds(orderIds, buyerId));
        }
        return summaries(orders, true, reviewedOrderIds);
    }

    public Page<OrderSummaryResponse> getSellerOrderSummaries(Long sellerId, Order.OrderStatus status, Pageable pageable) {
        return summaries(getSellerOrders(sellerId, status, pageable), false, Set.of());
    }

    private Map<Long, User> participants(Page<Order> orders, boolean showSeller) {
        Set<Long> ids = new HashSet<>();
        for (Order order : orders) ids.add(showSeller ? order.getSellerId() : order.getBuyerId());
        Map<Long, User> users = new HashMap<>();
        if (!ids.isEmpty()) userRepository.findAllById(ids).forEach(user -> users.put(user.getId(), user));
        return users;
    }

    private Page<OrderSummaryResponse> summaries(Page<Order> orders, boolean showSeller, Set<Long> reviewed) {
        Map<Long, User> users = participants(orders, showSeller);
        return orders.map(order -> {
            OrderSummaryResponse dto = OrderSummaryResponse.from(order, reviewed.contains(order.getId()));
            User other = users.get(showSeller ? order.getSellerId() : order.getBuyerId());
            if (other != null) {
                dto.setPartnerNickname(other.getNickname());
                dto.setPartnerAvatar(other.getAvatar());
            }
            return dto;
        });
    }

    public List<Order> getOrdersByItemId(Long itemId, Long sellerId) {
        Item item = itemRepository.findById(itemId)
                .orElseThrow(() -> new BusinessException(ErrorCode.ITEM_NOT_FOUND));
        if (!item.getUserId().equals(sellerId)) {
            throw new BusinessException(ErrorCode.FORBIDDEN, "No permission to view orders for this item");
        }
        return orderRepository.findByItemIdAndSellerId(itemId, sellerId);
    }

    public List<Order> getActiveOrdersByItemId(Long itemId) {
        return orderRepository.findByItemIdAndOrderStatusIn(itemId, ACTIVE_STATUSES);
    }

    public Page<AdminOrderResponse> getAdminOrderSummaries(
            String keyword, Order.OrderStatus status, String paymentMethod, Pageable pageable) {
        Page<Order> orders = orderRepository.searchAdminOrders(keyword, status, paymentMethod, pageable);
        Map<Long, User> sellers = participants(orders, true);
        return orders.map(order -> {
            AdminOrderResponse dto = AdminOrderResponse.from(order);
            User seller = sellers.get(order.getSellerId());
            if (seller != null) dto.setSellerName(seller.getNickname());
            return dto;
        });
    }

    public OrderSummaryResponse getOrderSummary(Long orderId, Long userId) {
        Order order = getOrderById(orderId, userId);
        return toOrderSummary(order, userId);
    }

    public OrderSummaryResponse toOrderSummary(Order order, Long userId) {
        boolean reviewed = order.getBuyerId().equals(userId)
                && reviewRepository.existsByOrderIdAndReviewerId(order.getId(), userId);
        return OrderSummaryResponse.from(order, reviewed);
    }

    public AdminOrderResponse getAdminOrderSummary(Long orderId) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new BusinessException(ErrorCode.ORDER_NOT_FOUND));
        AdminOrderResponse response = AdminOrderResponse.from(order);
        userRepository.findById(order.getSellerId()).map(User::getNickname).ifPresent(response::setSellerName);
        return response;
    }

    public Map<String, Object> getAdminOrderStats() {
        Map<String, Object> stats = new HashMap<>();
        stats.put("total", orderRepository.count());

        Map<String, Long> statusCountMap = new HashMap<>();
        List<Object[]> groupedCounts = orderRepository.countByOrderStatusGrouped();
        for (Object[] row : groupedCounts) {
            Order.OrderStatus status = (Order.OrderStatus) row[0];
            Long count = (Long) row[1];
            statusCountMap.put(status.name(), count);
        }

        stats.put("pendingPayment", statusCountMap.getOrDefault("PENDING_PAYMENT", 0L));
        stats.put("pendingShipment", statusCountMap.getOrDefault("PENDING_SHIPMENT", 0L));
        stats.put("shipped", statusCountMap.getOrDefault("SHIPPED", 0L));
        stats.put("completed", statusCountMap.getOrDefault("COMPLETED", 0L));
        stats.put("cancelled", statusCountMap.getOrDefault("CANCELLED", 0L));
        stats.put("refundRequested", statusCountMap.getOrDefault("REFUND_REQUESTED", 0L));
        stats.put("refunded", statusCountMap.getOrDefault("REFUNDED", 0L));
        stats.put("amount", orderRepository.sumCompletedOrderAmount());
        return stats;
    }
}
