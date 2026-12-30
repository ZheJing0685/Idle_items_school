package com.idleitems.school.module.admin.controller;

import com.idleitems.school.common.annotation.RequireRole;
import com.idleitems.school.common.BusinessException;
import com.idleitems.school.common.ErrorCode;
import com.idleitems.school.common.Result;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import com.idleitems.school.module.item.dto.ItemDTO;
import com.idleitems.school.module.item.entity.Item;
import com.idleitems.school.module.user.entity.User;
import com.idleitems.school.module.admin.service.AdminLogService;
import com.idleitems.school.module.system.service.DictService;
import com.idleitems.school.module.item.service.ItemQueryService;
import com.idleitems.school.module.item.service.ItemAdminService;
import com.idleitems.school.module.user.service.UserService;
import com.idleitems.school.config.ApiPaths;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Slf4j
@RestController
@RequestMapping(ApiPaths.Admin.ITEMS)
@RequiredArgsConstructor
@RequireRole(value = {User.Role.ADMIN}, message = "需要管理员权限")
@Tag(name = "管理员-物品管理", description = "管理员物品管理相关接口")
public class AdminItemController {

    private final AdminLogService adminLogService;
    private final DictService dictService;
    private final ItemAdminService itemAdminService;
    private final ItemQueryService itemQueryService;
    private final UserService userService;

    @GetMapping
    @Operation(summary = "获取物品列表", description = "分页查询所有物品，支持按状态筛选")
    public Result<Page<Item>> getItems(
            @RequestParam(value = "page", defaultValue = "1") int page,
            @RequestParam(value = "size", defaultValue = "10") int size,
            @RequestParam(value = "status", required = false) Item.ItemStatus status,
            @RequestParam(value = "keyword", required = false) String keyword,
            @RequestParam(value = "categoryId", required = false) Long categoryId,
            @RequestParam(value = "condition", required = false) Item.ItemCondition condition,
            @RequestParam(value = "bargainAllowed", required = false) Boolean bargainAllowed,
            @RequestParam(value = "sortBy", defaultValue = "createdAt") String sortBy,
            @RequestParam(value = "sortOrder", defaultValue = "desc") String sortOrder) {
        if (size > 100) {
            size = 100;
        }
        Sort.Direction direction = Sort.Direction.DESC;
        if ("asc".equalsIgnoreCase(sortOrder)) {
            direction = Sort.Direction.ASC;
        }
        
        String sortField;
        switch (sortBy) {
            case "id":
                sortField = "id";
                break;
            case "title":
                sortField = "title";
                break;
            case "price":
                sortField = "price";
                break;
            case "createdAt":
            default:
                sortField = "createdAt";
        }
        
        Pageable pageable = PageRequest.of(page - 1, size, Sort.by(direction, sortField));
        Page<Item> items = itemAdminService.searchAdminItems(pageable, status, keyword, categoryId, condition, bargainAllowed);

        java.util.Set<Long> userIds = items.getContent().stream()
                .map(Item::getUserId).collect(java.util.stream.Collectors.toSet());
        java.util.Map<Long, Integer> sellerCounts = itemQueryService.getSellerItemCounts(new java.util.ArrayList<>(userIds));

        items.getContent().forEach(item -> {
            int count = sellerCounts.getOrDefault(item.getUserId(), 0);
            userService.enrichItemWithSellerInfo(item, count);
        });
        
        return Result.success(items);
    }

    @GetMapping("/stats")
    @Operation(summary = "获取物品统计", description = "获取物品总数及各状态数量统计")
    public Result<Map<String, Long>> getItemStats() {
        Map<String, Long> stats = new HashMap<>();
        stats.put("total", itemAdminService.countItems());
        stats.put("onSale", itemAdminService.countItemsByStatus(Item.ItemStatus.ON_SALE));
        stats.put("pending", itemAdminService.countItemsByStatus(Item.ItemStatus.PENDING));
        stats.put("sold", itemAdminService.countItemsByStatus(Item.ItemStatus.SOLD));
        
        return Result.success(stats);
    }

    @PostMapping("/{id}/approve")
    @Operation(summary = "审核通过物品", description = "审核通过指定物品，将其状态设为在售")
    public Result<ItemDTO> approveItem(
            @RequestAttribute("userId") Long adminId,
            @PathVariable Long id,
            HttpServletRequest request) {
        Item savedItem = itemAdminService.approveItem(id);
        
        Map<String, Object> details = new HashMap<>();
        details.put("itemId", id);
        details.put("itemTitle", savedItem.getTitle());
        details.put("status", "ON_SALE");
        details.put("statusLabel", dictService.getDictLabel("ITEM_STATUS", "ON_SALE"));
        adminLogService.logOperation(adminId, "审核通过物品", "ITEM", id, details, request);
        
        return Result.success("物品审核通过", ItemDTO.fromEntity(savedItem));
    }

    public record ReviewReason(String reason) {}

    @PostMapping(value = "/{id}/reject", consumes = "application/json")
    public Result<ItemDTO> rejectItemJson(@RequestAttribute("userId") Long adminId,
                                          @PathVariable Long id, @RequestBody ReviewReason body,
                                          HttpServletRequest request) {
        return rejectItem(adminId, id, body.reason(), request);
    }

    @PostMapping("/{id}/reject")
    @Operation(summary = "驳回物品", description = "驳回指定物品的审核申请")
    public Result<ItemDTO> rejectItem(
            @RequestAttribute("userId") Long adminId,
            @PathVariable Long id,
            @RequestParam String reason,
            HttpServletRequest request) {
        if (reason == null || reason.isBlank() || reason.length() > 200) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "请填写 1 至 200 字的驳回原因");
        }
        reason = reason.strip();
        Item savedItem = itemAdminService.rejectItem(id, reason);
        
        Map<String, Object> details = new HashMap<>();
        details.put("itemId", id);
        details.put("itemTitle", savedItem.getTitle());
        details.put("status", "REJECTED");
        details.put("statusLabel", dictService.getDictLabel("ITEM_STATUS", "REJECTED"));
        details.put("reason", reason);
        adminLogService.logOperation(adminId, "驳回物品", "ITEM", id, details, request);
        
        return Result.success("物品已驳回", ItemDTO.fromEntity(savedItem));
    }

    @PostMapping(value = "/{id}/off-shelf", consumes = "application/json")
    public Result<ItemDTO> offShelfJson(@RequestAttribute("userId") Long adminId,
                                        @PathVariable Long id, @RequestBody ReviewReason body,
                                        HttpServletRequest request) {
        return forceOffShelfItem(adminId, id, body.reason(), request);
    }

    @PostMapping("/{id}/off-shelf")
    @Operation(summary = "强制下架物品", description = "强制下架指定物品")
    public Result<ItemDTO> forceOffShelfItem(
            @RequestAttribute("userId") Long adminId,
            @PathVariable Long id,
            @RequestParam(required = false) String reason,
            HttpServletRequest request) {
        Item savedItem = itemAdminService.forceOffShelfItem(id, reason);
        
        Map<String, Object> details = new HashMap<>();
        details.put("itemId", id);
        details.put("itemTitle", savedItem.getTitle());
        details.put("status", "OFF_SHELF");
        details.put("statusLabel", dictService.getDictLabel("ITEM_STATUS", "OFF_SHELF"));
        details.put("reason", reason);
        adminLogService.logOperation(adminId, "强制下架物品", "ITEM", id, details, request);
        
        return Result.success("物品已强制下架", ItemDTO.fromEntity(savedItem));
    }
    
    @DeleteMapping("/{id}")
    @Operation(summary = "删除物品", description = "根据ID删除指定物品")
    public Result<?> deleteItem(
            @RequestAttribute("userId") Long adminId,
            @PathVariable Long id,
            HttpServletRequest request) {
        Item item = itemQueryService.getItemById(id);
        
        if (itemAdminService.existsOrderByItemId(id)) {
            throw new BusinessException(ErrorCode.OPERATION_NOT_ALLOWED, "该物品存在关联订单，无法删除");
        }
        
        Map<String, Object> details = new HashMap<>();
        details.put("itemId", id);
        details.put("itemTitle", item.getTitle());
        adminLogService.logOperation(adminId, "删除物品", "ITEM", id, details, request);
        
        itemAdminService.deleteItemById(id);
        
        return Result.success("物品已删除");
    }

    @GetMapping("/export")
    @Operation(summary = "导出物品", description = "导出物品列表为CSV文件")
    public void exportItems(
            @RequestParam(value = "keyword", required = false) String keyword,
            @RequestParam(value = "status", required = false) String status,
            @RequestParam(value = "categoryId", required = false) Long categoryId,
            @RequestParam(value = "condition", required = false) Item.ItemCondition condition,
            @RequestParam(value = "bargainAllowed", required = false) Boolean bargainAllowed,
            HttpServletResponse response) throws IOException {
        Item.ItemStatus itemStatus = null;
        if (status != null) {
            try {
                itemStatus = Item.ItemStatus.valueOf(status);
            } catch (IllegalArgumentException e) {
                log.warn("导出物品状态参数无效: {}", status);
                throw new BusinessException(ErrorCode.BAD_REQUEST, "状态参数无效");
            }
        }

        response.setContentType("text/csv;charset=UTF-8");
        response.setHeader("Content-Disposition",
            "attachment;filename=items_" + LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMdd_HHmmss")) + ".csv");

        var writer = response.getWriter();
        writer.write("ID,标题,价格,原价,状态,分类ID,卖家ID,浏览量,收藏量,发布时间\n");

        int page = 0;
        int pageSize = 500;
        long totalExported = 0;
        long maxExport = 5000;
        Page<Item> itemPage;
        do {
            Pageable pageable = PageRequest.of(page, pageSize, Sort.by(Sort.Direction.DESC, "createdAt"));
            itemPage = itemAdminService.searchAdminItems(pageable, itemStatus, keyword, categoryId, condition, bargainAllowed);
            for (Item item : itemPage.getContent()) {
                writer.write(item.getId() + ",");
                writer.write(escapeCsv(item.getTitle()) + ",");
                writer.write((item.getPrice() != null ? item.getPrice() : "") + ",");
                writer.write((item.getOriginalPrice() != null ? item.getOriginalPrice() : "") + ",");
                writer.write(escapeCsv(item.getStatus() != null ? item.getStatus().name() : "") + ",");
                writer.write((item.getCategoryId() != null ? item.getCategoryId() : "") + ",");
                writer.write(item.getUserId() + ",");
                writer.write((item.getViewCount() != null ? item.getViewCount() : 0) + ",");
                writer.write((item.getFavoriteCount() != null ? item.getFavoriteCount() : 0) + ",");
                writer.write(item.getCreatedAt() != null ? item.getCreatedAt().format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss")) : "");
                writer.write("\n");

                totalExported++;
                if (totalExported >= maxExport) break;
            }
            page++;
            if (totalExported >= maxExport) break;
        } while (itemPage.hasNext());

        writer.flush();
    }

    private String escapeCsv(String value) {
        if (value == null) return "";
        if (value.contains(",") || value.contains("\"") || value.contains("\n")) {
            return "\"" + value.replace("\"", "\"\"") + "\"";
        }
        return value;
    }
}
