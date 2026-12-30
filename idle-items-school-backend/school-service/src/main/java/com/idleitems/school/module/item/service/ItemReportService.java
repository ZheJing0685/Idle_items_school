package com.idleitems.school.module.item.service;

import com.idleitems.school.common.BusinessException;
import com.idleitems.school.common.ErrorCode;
import com.idleitems.school.module.item.dto.ReviewItemReportRequest.Action;
import com.idleitems.school.module.item.entity.Item;
import com.idleitems.school.module.item.entity.ItemReport;
import com.idleitems.school.module.item.repository.ItemReportRepository;
import com.idleitems.school.module.item.repository.ItemRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ItemReportService {
    private final ItemRepository items;
    private final ItemReportRepository reports;
    private final ItemAdminService itemAdminService;

    @Transactional
    public void submit(Long itemId, Long reporterId, String reason) {
        // 同一商品的并发举报在检查重复之前串行化。
        Item item = items.findItemByIdWithLock(itemId)
                .orElseThrow(() -> new BusinessException(ErrorCode.ITEM_NOT_FOUND));
        if (reporterId.equals(item.getUserId())) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "不能举报自己的物品");
        }
        if (item.getStatus() != Item.ItemStatus.ON_SALE) {
            throw new BusinessException(ErrorCode.CONFLICT, "物品已不在售");
        }
        if (reports.existsByItemIdAndReporterIdAndStatus(itemId, reporterId, ItemReport.Status.PENDING)) {
            throw new BusinessException(ErrorCode.CONFLICT, "你已举报过该物品，请等待审核");
        }
        reports.save(new ItemReport(item, reporterId, reason.strip()));
    }

    @Transactional(readOnly = true)
    public Page<ItemReport> list(ItemReport.Status status, Pageable pageable) {
        return status == null ? reports.findAll(pageable) : reports.findByStatus(status, pageable);
    }

    @Transactional
    public ItemReport review(Long id, Long adminId, Action action) {
        ItemReport report = reports.findForReviewById(id)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND, "举报记录不存在"));
        if (report.getStatus() != ItemReport.Status.PENDING) {
            throw new BusinessException(ErrorCode.CONFLICT, "该举报已处理");
        }
        if (action == Action.TAKE_DOWN) {
            Item item = items.findItemByIdWithLock(report.getItemId())
                    .orElseThrow(() -> new BusinessException(ErrorCode.ITEM_NOT_FOUND));
            if (item.getStatus() != Item.ItemStatus.ON_SALE) {
                throw new BusinessException(ErrorCode.CONFLICT, "物品已不在售，无法重复下架");
            }
            itemAdminService.forceOffShelfItem(item.getId(), "物品举报经审核成立");
            report.review(adminId, ItemReport.Status.TAKEN_DOWN);
        } else {
            report.review(adminId, ItemReport.Status.DISMISSED);
        }
        return report;
    }
}
