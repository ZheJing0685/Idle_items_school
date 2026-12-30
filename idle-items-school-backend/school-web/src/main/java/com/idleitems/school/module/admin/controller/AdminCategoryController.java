package com.idleitems.school.module.admin.controller;

import com.idleitems.school.common.annotation.RequireRole;
import com.idleitems.school.common.Result;
import com.idleitems.school.module.admin.dto.BatchIdListRequest;
import com.idleitems.school.module.category.dto.CategoryDTO;
import com.idleitems.school.module.category.entity.Category;
import com.idleitems.school.module.category.entity.CategoryChangeLog;
import com.idleitems.school.module.category.entity.CategoryFeedback;
import com.idleitems.school.module.user.entity.User;
import com.idleitems.school.module.admin.service.AdminLogService;
import com.idleitems.school.module.admin.service.AdminCategoryService;
import com.idleitems.school.module.category.service.CategoryQueryService;
import com.idleitems.school.module.category.service.CategoryCommandService;
import com.idleitems.school.module.category.service.CategoryFeedbackService;
import com.idleitems.school.config.ApiPaths;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Slf4j
@RestController
@RequestMapping(ApiPaths.Admin.CATEGORIES)
@RequiredArgsConstructor
@RequireRole(value = {User.Role.ADMIN}, message = "需要管理员权限")
public class AdminCategoryController {

    private final AdminCategoryService adminCategoryService;
    private final CategoryCommandService categoryCommandService;
    private final CategoryFeedbackService categoryFeedbackService;
    private final CategoryQueryService categoryQueryService;
    private final AdminLogService adminLogService;

    @GetMapping
    public Result<Page<Map<String, Object>>> getCategories(
            @RequestParam(value = "page", defaultValue = "1") int page,
            @RequestParam(value = "size", defaultValue = "10") int size,
            @RequestParam(value = "status", required = false) Boolean status) {
        return Result.success(adminCategoryService.getCategories(page, size, status));
    }

    @GetMapping("/stats")
    public Result<Map<String, Object>> getCategoryStats() {
        return Result.success(categoryQueryService.getCategoryStats());
    }

    @PostMapping
    public Result<CategoryDTO> createCategory(
            @RequestAttribute("userId") Long adminId,
            @Valid @RequestBody Category category,
            HttpServletRequest request) {
        Category saved = categoryCommandService.createCategory(category, adminId);

        Map<String, Object> details = new HashMap<>();
        details.put("categoryId", saved.getId());
        details.put("categoryName", saved.getName());
        adminLogService.logOperation(adminId, "创建分类", "CATEGORY", saved.getId(), details, request);

        return Result.success("分类创建成功", CategoryDTO.fromEntity(saved));
    }

    @PutMapping("/{id}")
    public Result<CategoryDTO> updateCategory(
            @RequestAttribute("userId") Long adminId,
            @PathVariable Long id,
            @Valid @RequestBody Category category,
            HttpServletRequest request) {
        Category saved = categoryCommandService.updateCategory(id, category, adminId);

        Map<String, Object> details = new HashMap<>();
        details.put("categoryId", id);
        details.put("categoryName", saved.getName());
        adminLogService.logOperation(adminId, "更新分类", "CATEGORY", id, details, request);

        return Result.success("分类更新成功", CategoryDTO.fromEntity(saved));
    }

    @PostMapping("/{id}/move-up")
    public Result<Void> moveCategoryUp(
            @RequestAttribute("userId") Long adminId,
            @PathVariable Long id,
            HttpServletRequest request) {
        adminCategoryService.moveCategoryUp(id);

        Map<String, Object> details = new HashMap<>();
        details.put("categoryId", id);
        details.put("action", "move-up");
        adminLogService.logOperation(adminId, "分类排序上移", "CATEGORY", id, details, request);

        return Result.success("排序已更新", null);
    }

    @PostMapping("/{id}/move-down")
    public Result<Void> moveCategoryDown(
            @RequestAttribute("userId") Long adminId,
            @PathVariable Long id,
            HttpServletRequest request) {
        adminCategoryService.moveCategoryDown(id);

        Map<String, Object> details = new HashMap<>();
        details.put("categoryId", id);
        details.put("action", "move-down");
        adminLogService.logOperation(adminId, "分类排序下移", "CATEGORY", id, details, request);

        return Result.success("排序已更新", null);
    }

    @PostMapping("/{id}/status")
    public Result<CategoryDTO> updateCategoryStatus(
            @RequestAttribute("userId") Long adminId,
            @PathVariable Long id,
            @Valid @RequestBody Map<String, Object> requestBody,
            HttpServletRequest request) {
        Boolean status = (Boolean) requestBody.get("status");
        if (status == null) {
            throw new IllegalArgumentException("状态参数不能为空");
        }

        Category saved = categoryCommandService.toggleCategoryStatus(id, status, adminId);

        Map<String, Object> details = new HashMap<>();
        details.put("categoryId", id);
        details.put("newStatus", status);
        adminLogService.logOperation(adminId, "更新分类状态", "CATEGORY", id, details, request);

        return Result.success("状态更新成功", CategoryDTO.fromEntity(saved));
    }

    @DeleteMapping("/{id}")
    public Result<Void> deleteCategory(
            @RequestAttribute("userId") Long adminId,
            @PathVariable Long id,
            HttpServletRequest request) {
        categoryCommandService.deleteCategory(id, adminId);

        Map<String, Object> details = new HashMap<>();
        details.put("categoryId", id);
        adminLogService.logOperation(adminId, "删除分类", "CATEGORY", id, details, request);

        return Result.success("分类删除成功", null);
    }

    @GetMapping("/feedback")
    public Result<Page<CategoryFeedback>> getCategoryFeedbacks(
            @RequestParam(value = "page", defaultValue = "1") int page,
            @RequestParam(value = "size", defaultValue = "10") int size,
            @RequestParam(value = "status", required = false) String status,
            @RequestParam(value = "feedbackType", required = false) String feedbackType) {
        Pageable pageable = PageRequest.of(page - 1, size, Sort.by(Sort.Direction.DESC, "createdAt"));
        return Result.success(categoryFeedbackService.getAllFeedbacks(status, feedbackType, pageable));
    }

    @PostMapping("/feedback/{id}/review")
    public Result<CategoryFeedback> reviewFeedback(
            @RequestAttribute("userId") Long adminId,
            @PathVariable Long id,
            @Valid @RequestBody Map<String, Object> requestBody,
            HttpServletRequest request) {
        String action = (String) requestBody.get("action");
        String reply = (String) requestBody.get("reply");
        CategoryFeedback feedback = categoryFeedbackService.reviewFeedback(id, action, reply, adminId);

        Map<String, Object> details = new HashMap<>();
        details.put("feedbackId", id);
        details.put("action", action);
        adminLogService.logOperation(adminId, "审核意见反馈", "CATEGORY_FEEDBACK", id, details, request);

        return Result.success("反馈审核成功", feedback);
    }

    @GetMapping("/change-logs")
    public Result<Page<CategoryChangeLog>> getCategoryChangeLogs(
            @RequestParam(value = "page", defaultValue = "1") int page,
            @RequestParam(value = "size", defaultValue = "20") int size,
            @RequestParam(value = "categoryId", required = false) Long categoryId) {
        Pageable pageable = PageRequest.of(page - 1, size, Sort.by(Sort.Direction.DESC, "createdAt"));
        return Result.success(categoryQueryService.getCategoryChangeLogs(categoryId, pageable));
    }

    @GetMapping("/export")
    public ResponseEntity<byte[]> exportCategories() {
        String csv = categoryQueryService.exportCategories();
        // 添加 UTF-8 BOM 以确保 Excel 正确识别编码
        byte[] bom = {(byte) 0xEF, (byte) 0xBB, (byte) 0xBF};
        byte[] csvBytes = csv.getBytes(StandardCharsets.UTF_8);
        byte[] bytes = new byte[bom.length + csvBytes.length];
        System.arraycopy(bom, 0, bytes, 0, bom.length);
        System.arraycopy(csvBytes, 0, bytes, bom.length, csvBytes.length);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=categories.csv")
                .contentType(MediaType.parseMediaType("text/csv;charset=UTF-8"))
                .body(bytes);
    }

    @PostMapping("/import")
    public Result<Map<String, Object>> importCategories(
            @RequestAttribute("userId") Long adminId,
            @RequestParam("file") MultipartFile file,
            HttpServletRequest request) {
        Map<String, Object> result = categoryCommandService.importCategories(file, adminId);

        Map<String, Object> details = new HashMap<>();
        details.put("successCount", result.get("successCount"));
        details.put("failCount", result.get("failCount"));
        adminLogService.logOperation(adminId, "批量导入分类", "CATEGORY", null, details, request);

        return Result.success("导入完成", result);
    }

    @PostMapping("/batch/enable")
    public Result<Void> batchEnableCategories(
            @RequestAttribute("userId") Long adminId,
            @Valid @RequestBody BatchIdListRequest batchReq,
            HttpServletRequest httpRequest) {
        List<Long> categoryIds = batchReq.getIds();
        categoryCommandService.batchEnableCategories(categoryIds);

        Map<String, Object> details = new HashMap<>();
        details.put("count", categoryIds.size());
        details.put("action", "enable");
        adminLogService.logOperation(adminId, "批量启用分类", "CATEGORY", null, details, httpRequest);

        return Result.success("批量启用成功", null);
    }

    @PostMapping("/batch/disable")
    public Result<Void> batchDisableCategories(
            @RequestAttribute("userId") Long adminId,
            @Valid @RequestBody BatchIdListRequest batchReq,
            HttpServletRequest httpRequest) {
        List<Long> categoryIds = batchReq.getIds();
        categoryCommandService.batchDisableCategories(categoryIds);

        Map<String, Object> details = new HashMap<>();
        details.put("count", categoryIds.size());
        details.put("action", "disable");
        adminLogService.logOperation(adminId, "批量禁用分类", "CATEGORY", null, details, httpRequest);

        return Result.success("批量禁用成功", null);
    }

    @DeleteMapping("/batch")
    public Result<Void> batchDeleteCategories(
            @RequestAttribute("userId") Long adminId,
            @Valid @RequestBody BatchIdListRequest batchReq,
            HttpServletRequest httpRequest) {
        List<Long> categoryIds = batchReq.getIds();
        categoryCommandService.batchDeleteCategories(categoryIds, adminId);

        Map<String, Object> details = new HashMap<>();
        details.put("categoryIds", categoryIds);
        adminLogService.logOperation(adminId, "批量删除分类", "CATEGORY", null, details, httpRequest);

        return Result.success("批量删除成功", null);
    }
}
