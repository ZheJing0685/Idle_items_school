package com.idleitems.school.module.admin.controller;

import com.idleitems.school.common.Result;
import com.idleitems.school.config.ApiPaths;
import com.idleitems.school.module.admin.service.AdminLogService;
import com.idleitems.school.module.item.dto.ReviewItemReportRequest;
import com.idleitems.school.module.item.entity.ItemReport;
import com.idleitems.school.module.item.service.ItemReportService;
import io.swagger.v3.oas.annotations.Operation;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping(ApiPaths.Admin.ITEM_REPORTS)
@RequiredArgsConstructor
public class AdminItemReportController {
    private final ItemReportService reports;
    private final AdminLogService adminLogService;

    @Operation(summary = "查询物品举报")
    @GetMapping
    public Result<Page<ItemReport>> list(@RequestParam(required = false) ItemReport.Status status,
                                         @RequestParam(defaultValue = "1") @Min(1) int page,
                                         @RequestParam(defaultValue = "10") @Min(1) @Max(100) int size) {
        Sort sort = Sort.by(Sort.Direction.DESC, "createdAt", "id");
        return Result.success(reports.list(status, PageRequest.of(page - 1, size, sort)));
    }

    @Operation(summary = "处理物品举报")
    @PostMapping("/{id}/review")
    public Result<ItemReport> review(@PathVariable Long id, @RequestAttribute("userId") Long adminId,
                                     @Valid @RequestBody ReviewItemReportRequest body, HttpServletRequest request) {
        ItemReport report = reports.review(id, adminId, body.action());
        adminLogService.logOperation(adminId, "处理物品举报", "ITEM", report.getItemId(),
                Map.of("reportId", id, "status", report.getStatus()), request);
        return Result.success(report);
    }
}
