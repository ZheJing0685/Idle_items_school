package com.idleitems.school.service;

import com.idleitems.school.module.item.service.ItemCacheInvalidator;
import com.idleitems.school.shared.cache.CacheService;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionSynchronizationUtils;

import java.util.List;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

class ItemCacheInvalidatorTest {
    private final CacheService cache = mock(CacheService.class);
    private final ItemCacheInvalidator invalidator = new ItemCacheInvalidator(cache);

    @Test
    void clearsListingAndCategoryTotalsOnceAfterBatchCommit() {
        TransactionSynchronizationManager.initSynchronization();
        try {
            invalidator.invalidateAll(List.of(7L, 8L));
            verifyNoInteractions(cache);
            TransactionSynchronizationUtils.triggerAfterCommit();
            verify(cache).delete(CacheService.getItemKey(7L));
            verify(cache).delete(CacheService.getItemKey(8L));
            verify(cache).delete("item:hot");
            verify(cache).delete("categories:tree");
            verify(cache).delete("categories:all");
            verify(cache).delete("categories:hot");
            verify(cache).deletePattern("item:list:*");
            verify(cache).deletePattern("recommend:result:*");
        } finally {
            TransactionSynchronizationManager.clearSynchronization();
        }
    }

    @Test
    void changingTheSellerInventoryEvictsTheCountOnlyAfterCommit() {
        TransactionSynchronizationManager.initSynchronization();
        try {
            invalidator.inventoryChanged(7L, 10L);
            verifyNoInteractions(cache);
            TransactionSynchronizationUtils.triggerAfterCommit();
            verify(cache).delete(CacheService.getSellerItemCountKey(10L));
            verify(cache).delete(CacheService.getItemKey(7L));
        } finally {
            TransactionSynchronizationManager.clearSynchronization();
        }
    }

    @Test
    void rollbackLeavesTheCachedSnapshotIntact() {
        TransactionSynchronizationManager.initSynchronization();
        try {
            invalidator.invalidate(12L);
            TransactionSynchronizationUtils.triggerAfterCompletion(TransactionSynchronization.STATUS_ROLLED_BACK);
            verifyNoInteractions(cache);
        } finally {
            TransactionSynchronizationManager.clearSynchronization();
        }
    }
}
