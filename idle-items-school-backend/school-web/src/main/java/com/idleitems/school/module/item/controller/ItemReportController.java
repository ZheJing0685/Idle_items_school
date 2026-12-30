package com.idleitems.school.module.item.controller;

import com.idleitems.school.common.Result;
import com.idleitems.school.config.ApiPaths;
import com.idleitems.school.module.item.dto.SubmitItemReportRequest;
import com.idleitems.school.module.item.service.ItemReportService;
import io.swagger.v3.oas.annotations.Operation;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(ApiPaths.Item.BASE)
@RequiredArgsConstructor
public class ItemReportController {
    private final ItemReportService reports;

    @Operation(summary = "举报在售物品")
    @PostMapping(ApiPaths.Item.REPORTS_PATH)
    public Result<Void> submit(@PathVariable Long id, @RequestAttribute("userId") Long userId,
                               @Valid @RequestBody SubmitItemReportRequest request) {
        reports.submit(id, userId, request.reason());
        return Result.success();
    }
}
