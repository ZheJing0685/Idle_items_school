package com.idleitems.school.module.item.service;

import com.idleitems.school.module.system.service.CampusService;
import com.idleitems.school.common.BusinessException;
import com.idleitems.school.common.ErrorCode;
import com.idleitems.school.module.item.entity.Item;
import com.idleitems.school.module.item.repository.ItemRepository;
import com.idleitems.school.module.notification.service.NotificationService;
import com.idleitems.school.module.order.repository.OrderRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class ItemAdminService {

    private final ItemRepository itemRepository;
    private final CampusService campusService;
    private final OrderRepository orderRepository;
    private final ItemCacheInvalidator itemCache;
    private final NotificationService notificationService;

    @Transactional
    public Item approveItem(Long id) {
        Item item = itemRepository.findById(id)
                .orElseThrow(() -> new BusinessException(ErrorCode.ITEM_NOT_FOUND));
        item.setStatus(Item.ItemStatus.ON_SALE);
        Item savedItem = itemRepository.save(item);
        try {
            notificationService.createNotification(
                    savedItem.getUserId(),
                    3,
                    "物品审核通过",
                    "您的物品《" + savedItem.getTitle() + "》已通过审核，现已上架",
                    savedItem.getId(),
                    "ITEM"
            );
        } catch (Exception e) {
            log.warn("发送物品审核通过通知失败: itemId={}", id, e);
        }
        itemCache.invalidate(id);
        return savedItem;
    }

    @Transactional
    public Item rejectItem(Long id, String reason) {
        Item item = itemRepository.findById(id)
                .orElseThrow(() -> new BusinessException(ErrorCode.ITEM_NOT_FOUND));
        item.setStatus(Item.ItemStatus.REJECTED);
        item.setRejectReason(reason);
        Item savedItem = itemRepository.save(item);
        try {
            notificationService.createNotification(
                    savedItem.getUserId(),
                    3,
                    "物品审核未通过",
                    "您的物品《" + savedItem.getTitle() + "》审核未通过，原因：" + reason,
                    savedItem.getId(),
                    "ITEM"
            );
        } catch (Exception e) {
            log.warn("发送物品审核拒绝通知失败: itemId={}", id, e);
        }
        itemCache.invalidate(id);
        return savedItem;
    }

    @Transactional
    public Item forceOffShelfItem(Long id, String reason) {
        Item item = itemRepository.findById(id)
                .orElseThrow(() -> new BusinessException(ErrorCode.ITEM_NOT_FOUND));
        item.setStatus(Item.ItemStatus.OFF_SHELF);
        if (reason != null) {
            item.setRejectReason(reason);
        }
        Item savedItem = itemRepository.save(item);
        itemCache.invalidate(id);
        return savedItem;
    }

    public boolean existsOrderByItemId(Long itemId) {
        return orderRepository.existsByItemId(itemId);
    }

    @Transactional
    public void deleteItemById(Long id) {
        itemRepository.findById(id).ifPresent(item -> {
            itemRepository.delete(item);
            itemCache.inventoryChanged(id, item.getUserId());
        });
    }

    public List<Item> getItemsForExport(String keyword, Item.ItemStatus status, Long categoryId) {
        Pageable pageable = Pageable.unpaged();
        if (status != null) {
            return itemRepository.findByStatus(status, pageable).getContent();
        }
        return itemRepository.findAll(pageable).getContent();
    }

    public long countItems() {
        return itemRepository.count();
    }

    public long countItemsByStatus(Item.ItemStatus status) {
        return itemRepository.countByStatus(status);
    }

    public Page<Item> getAdminItems(Pageable pageable, Item.ItemStatus status) {
        Page<Item> items = status == null ? itemRepository.findAll(pageable) : itemRepository.findByStatus(status, pageable);
        return markMatches(items);
    }

    public Page<Item> searchAdminItems(Pageable pageable, Item.ItemStatus status, String keyword, Long categoryId,
                                       Item.ItemCondition condition, Boolean bargainAllowed) {
        String term = keyword == null || keyword.isBlank() ? null : keyword.strip();
        if (term == null && categoryId == null && condition == null && bargainAllowed == null) {
            return getAdminItems(pageable, status);
        }
        return markMatches(itemRepository.searchAdminItems(status, term, categoryId, condition, bargainAllowed, pageable));
    }

    private Page<Item> markMatches(Page<Item> items) {
        List<String> words = campusService.reviewWords();
        for (Item item : items) {
            if (item.getStatus() == Item.ItemStatus.PENDING) {
                item.setReviewMatches(CampusService.matches(words, item.getTitle(), item.getDescription()));
            }
        }
        return items;
    }
}
