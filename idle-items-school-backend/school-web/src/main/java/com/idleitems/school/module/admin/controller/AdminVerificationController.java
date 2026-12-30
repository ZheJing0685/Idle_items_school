package com.idleitems.school.module.admin.controller;

import com.idleitems.school.common.annotation.RequireRole;
import com.idleitems.school.common.Result;
import com.idleitems.school.module.admin.service.AdminVerificationService;
import com.idleitems.school.module.user.dto.VerificationRecordDTO;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import com.idleitems.school.module.user.entity.User;
import com.idleitems.school.module.user.entity.VerificationRecord;
import com.idleitems.school.config.ApiPaths;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.constraints.Min;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@Slf4j
@RestController
@RequestMapping(ApiPaths.Admin.VERIFICATIONS)
@RequiredArgsConstructor
@RequireRole(value = {User.Role.ADMIN}, message = "需要管理员权限")
@Tag(name = "管理员-认证管理", description = "管理员实名认证审核相关接口")
public class AdminVerificationController {

    private final AdminVerificationService adminVerificationService;

    @GetMapping
    @Operation(summary = "获取认证记录列表", description = "分页查询实名认证记录，支持按状态筛选")
    public Result<Page<VerificationRecordDTO>> getVerifications(
            @RequestParam(value = "page", defaultValue = "1") @Min(1) int page,
            @RequestParam(value = "size", defaultValue = "10") int size,
            @RequestParam(value = "status", required = false) VerificationRecord.Status status) {
        return Result.success(adminVerificationService.getVerifications(page, size, status));
    }

    @GetMapping("/stats")
    @Operation(summary = "获取认证统计", description = "获取实名认证的统计数据")
    public Result<Map<String, Object>> getVerificationStats() {
        return Result.success(adminVerificationService.getVerificationStats());
    }

    @PostMapping("/{id}/approve")
    @Operation(summary = "通过实名认证", description = "审核通过指定用户的实名认证申请")
    public Result<VerificationRecordDTO> approveVerification(
            @RequestAttribute("userId") Long adminId,
            @PathVariable Long id,
            HttpServletRequest request) {
        return Result.success("认证已通过", adminVerificationService.approve(adminId, id, request));
    }

    @PostMapping("/{id}/reject")
    @Operation(summary = "拒绝实名认证", description = "拒绝指定用户的实名认证申请")
    public Result<VerificationRecordDTO> rejectVerification(
            @RequestAttribute("userId") Long adminId,
            @PathVariable Long id,
            @RequestParam String reason,
            HttpServletRequest request) {
        return Result.success("认证已拒绝", adminVerificationService.reject(adminId, id, reason, request));
    }

    @PostMapping("/batch/approve")
    @Operation(summary = "批量通过实名认证", description = "批量通过指定ID列表的实名认证申请，单次最多50条")
    public Result<Void> batchApproveVerifications(
            @RequestAttribute("userId") Long adminId,
            @RequestBody List<Long> verificationIds,
            HttpServletRequest request) {
        adminVerificationService.batchApprove(adminId, verificationIds, request);
        return Result.success("批量审批成功", null);
    }

    @PostMapping("/batch/reject")
    @Operation(summary = "批量拒绝实名认证", description = "批量拒绝指定ID列表的实名认证申请，单次最多50条")
    public Result<Void> batchRejectVerifications(
            @RequestAttribute("userId") Long adminId,
            @RequestBody BatchRejectRequest requestBody,
            HttpServletRequest request) {
        adminVerificationService.batchReject(adminId, requestBody.getVerificationIds(),
                requestBody.getReason(), request);
        return Result.success("批量拒绝成功", null);
    }

    @lombok.Data
    public static class BatchRejectRequest {
        private List<Long> verificationIds;
        private String reason;
    }
}
