package com.idleitems.school.module.item.service;

import com.idleitems.school.shared.cache.CacheService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.List;

@Component
@RequiredArgsConstructor
@Slf4j
public class ItemCacheInvalidator {
    private final CacheService cache;

    public void invalidate(Long itemId) {
        invalidateAll(List.of(itemId));
    }

    public void invalidateAll(List<Long> itemIds) {
        invalidateAfterCommit(itemIds, null);
    }

    public void inventoryChanged(Long itemId, Long sellerId) {
        invalidateAfterCommit(List.of(itemId), sellerId);
    }

    private void invalidateAfterCommit(List<Long> itemIds, Long sellerId) {
        if (itemIds.isEmpty()) return;
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            evict(itemIds, sellerId);
            return;
        }
        // 提交前删除会让并发查询把旧的在售数量重新写入缓存。
        List<Long> changedIds = List.copyOf(itemIds);
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                evict(changedIds, sellerId);
            }
        });
    }

    private void evict(List<Long> itemIds, Long sellerId) {
        try {
            if (sellerId != null) {
                cache.delete(CacheService.getSellerItemCountKey(sellerId));
            }
            for (Long id : itemIds) {
                cache.delete(CacheService.getItemKey(id));
            }
            cache.delete(CacheService.getHotItemsKey());
            cache.delete("categories:tree");
            cache.delete("categories:all");
            cache.delete("categories:hot");
            cache.deletePattern("item:list:*");
            cache.deletePattern("recommend:result:*");
        } catch (RuntimeException exception) {
            log.warn("物品变更后清理缓存失败，涉及 {} 件物品", itemIds.size(), exception);
        }
    }
}
