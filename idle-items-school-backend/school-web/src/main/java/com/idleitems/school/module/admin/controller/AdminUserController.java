package com.idleitems.school.module.admin.controller;

import com.idleitems.school.common.annotation.RequireRole;
import com.idleitems.school.common.BusinessException;
import com.idleitems.school.common.ErrorCode;
import com.idleitems.school.common.Result;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import com.idleitems.school.module.user.dto.UserDTO;
import com.idleitems.school.module.admin.dto.CreateUserRequest;
import com.idleitems.school.util.DataMaskUtil;
import com.idleitems.school.module.admin.dto.UpdateUserRequest;
import com.idleitems.school.module.user.entity.User;
import com.idleitems.school.module.admin.service.AdminLogService;
import com.idleitems.school.module.user.service.UserService;
import com.idleitems.school.config.ApiPaths;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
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

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;

@Slf4j
@RestController
@RequestMapping(ApiPaths.Admin.USERS)
@RequiredArgsConstructor
@RequireRole(value = {User.Role.ADMIN}, message = "需要管理员权限")
@Tag(name = "管理员-用户管理", description = "管理员用户管理相关接口")
public class AdminUserController {

    private final AdminLogService adminLogService;
    private final UserService userService;

    @GetMapping
    @Operation(summary = "获取用户列表", description = "分页查询所有用户，支持按角色和状态筛选")
    public Result<Page<User>> getUsers(
            @RequestParam(value = "page", defaultValue = "1") int page,
            @RequestParam(value = "size", defaultValue = "10") int size,
            @RequestParam(value = "role", required = false) User.Role role,
            @RequestParam(value = "status", required = false) User.UserStatus userStatus,
            @RequestParam(value = "sortBy", defaultValue = "createdAt") String sortBy,
            @RequestParam(value = "sortOrder", defaultValue = "desc") String sortOrder) {
        if (size > 100) {
            size = 100;
        }
        Sort.Direction direction = "asc".equalsIgnoreCase(sortOrder)
                ? Sort.Direction.ASC : Sort.Direction.DESC;
        String sortField = switch (sortBy) {
            case "id" -> "id";
            case "username" -> "username";
            default -> "createdAt";
        };
        Pageable pageable = PageRequest.of(page - 1, size, Sort.by(direction, sortField));
        Page<User> users = userService.getAdminUsers(role, userStatus, pageable);
        return Result.success(users);
    }

    @GetMapping("/stats")
    @Operation(summary = "获取用户统计", description = "获取用户总数、活跃用户数、认证用户数等统计信息")
    public Result<Map<String, Object>> getUserStats() {
        try {
            return Result.success(userService.getAdminUserStats());
        } catch (Exception e) {
            log.error("获取用户统计失败", e);
            return Result.error("获取用户统计失败");
        }
    }

    @GetMapping("/{id}")
    @Operation(summary = "获取用户详情", description = "根据ID获取指定用户的详细信息")
    public Result<UserDTO> getUser(@PathVariable Long id) {
        User user = userService.getUserById(id);
        return Result.success(UserDTO.fromEntity(user));
    }

    @PostMapping("/{id}/status")
    @Operation(summary = "更新用户状态", description = "启用或禁用指定用户")
    public Result<UserDTO> updateUserStatus(
            @RequestAttribute("userId") Long adminId,
            @PathVariable Long id,
            @RequestParam User.UserStatus status,
            HttpServletRequest request) {
        User.UserStatus oldStatus = userService.getUserById(id).getStatus();
        User savedUser = userService.updateUserStatus(id, status);
        
        Map<String, Object> details = new HashMap<>();
        details.put("userId", id);
        details.put("oldStatus", oldStatus);
        details.put("newStatus", status);
        adminLogService.logOperation(adminId, "更新用户状态", "USER", id, details, request);
        
        return Result.success("用户状态已更新", UserDTO.fromEntity(savedUser));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "删除用户", description = "根据ID删除指定用户")
    public Result<Void> deleteUser(
            @RequestAttribute("userId") Long adminId,
            @PathVariable Long id,
            HttpServletRequest request) {
        userService.deleteUser(id);

        Map<String, Object> details = new HashMap<>();
        details.put("userId", id);
        adminLogService.logOperation(adminId, "删除用户", "USER", id, details, request);

        return Result.success("用户已删除", null);
    }

    @PostMapping
    @Operation(summary = "创建用户", description = "管理员创建新用户，可指定角色和状态")
    public Result<UserDTO> createUser(
            @RequestAttribute("userId") Long adminId,
            @RequestBody @Valid CreateUserRequest request,
            HttpServletRequest httpRequest) {
        try {
            User.Role role = User.Role.valueOf(request.getRole());
            User.UserStatus status = User.UserStatus.valueOf(request.getStatus());
            
            User user = userService.createUser(
                request.getUsername(),
                request.getEmail(),
                request.getPassword(),
                request.getPhone(),
                role,
                status,
                request.getNickname(),
                request.getStudentId()
            );

            Map<String, Object> details = new HashMap<>();
            details.put("userId", user.getId());
            details.put("username", user.getUsername());
            details.put("email", user.getEmail());
            details.put("role", user.getRole());
            adminLogService.logOperation(adminId, "创建用户", "USER", user.getId(), details, httpRequest);

            return Result.success("用户创建成功", UserDTO.fromEntity(user));
        } catch (IllegalArgumentException e) {
            log.warn("创建用户参数错误: {}", e.getMessage());
            return Result.error("参数错误，请检查角色或状态值");
        }
    }

    @PutMapping("/{id}")
    @Operation(summary = "更新用户信息", description = "管理员更新指定用户的信息")
    public Result<UserDTO> updateUser(
            @RequestAttribute("userId") Long adminId,
            @PathVariable Long id,
            @RequestBody @Valid UpdateUserRequest request,
            HttpServletRequest httpRequest) {
        try {
            User.Role role = request.getRole() != null ? User.Role.valueOf(request.getRole()) : null;
            User.UserStatus status = request.getStatus() != null ? User.UserStatus.valueOf(request.getStatus()) : null;
            
            User user = userService.updateUserAdmin(
                id,
                request.getEmail(),
                request.getPhone(),
                role,
                status,
                request.getNickname(),
                request.getStudentId(),
                request.getGender(),
                request.getBio(),
                request.getSchoolName(),
                request.getDepartment(),
                request.getMajor(),
                request.getGrade()
            );

            Map<String, Object> details = new HashMap<>();
            details.put("userId", user.getId());
            details.put("username", user.getUsername());
            details.put("email", user.getEmail());
            details.put("role", user.getRole());
            details.put("status", user.getStatus());
            adminLogService.logOperation(adminId, "更新用户", "USER", user.getId(), details, httpRequest);

            return Result.success("用户更新成功", UserDTO.fromEntity(user));
        } catch (IllegalArgumentException e) {
            log.warn("更新用户参数错误: {}", e.getMessage());
            return Result.error("参数错误，请检查角色或状态值");
        }
    }

    @GetMapping("/export")
    @Operation(summary = "导出用户", description = "导出用户列表为CSV文件")
    public void exportUsers(
            @RequestParam(value = "keyword", required = false) String keyword,
            @RequestParam(value = "role", required = false) String role,
            @RequestParam(value = "status", required = false) String status,
            HttpServletResponse response) throws IOException {
        User.Role userRole = null;
        User.UserStatus userStatus = null;
        try {
            userRole = role != null ? User.Role.valueOf(role) : null;
            userStatus = status != null ? User.UserStatus.valueOf(status) : null;
        } catch (IllegalArgumentException e) {
            log.warn("导出用户参数错误: role={}, status={}", role, status);
            throw new BusinessException(ErrorCode.BAD_REQUEST, "角色或状态参数无效");
        }
        
        List<User> users = userService.getUsersForExport(keyword, userRole, userStatus);
        
        response.setContentType("text/csv;charset=UTF-8");
        response.setHeader("Content-Disposition", 
            "attachment;filename=users_" + LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMdd_HHmmss")) + ".csv");
        
        StringBuilder csv = new StringBuilder();
        csv.append("ID,用户名,邮箱,手机,昵称,角色,状态,学号,创建时间\n");
        
        for (User user : users) {
            csv.append(user.getId()).append(",")
               .append(user.getUsername()).append(",")
               .append(DataMaskUtil.maskEmail(user.getEmail())).append(",")
               .append(DataMaskUtil.maskPhone(user.getPhone())).append(",")
               .append(user.getNickname() != null ? user.getNickname() : "").append(",")
               .append(user.getRole()).append(",")
               .append(user.getStatus()).append(",")
               .append(user.getStudentId() != null ? "***" : "").append(",")
               .append(user.getCreatedAt() != null ? user.getCreatedAt().format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss")) : "").append("\n");
        }
        
        response.getOutputStream().write(csv.toString().getBytes("UTF-8"));
        response.getOutputStream().flush();
    }

    @PostMapping("/batch/delete")
    @Operation(summary = "批量删除用户", description = "批量删除指定ID列表的用户")
    public Result<Void> batchDeleteUsers(
            @RequestAttribute("userId") Long adminId,
            @RequestBody List<Long> userIds,
            HttpServletRequest request) {
        try {
            userService.deleteUsers(userIds);
            
            Map<String, Object> details = new HashMap<>();
            details.put("userIds", userIds);
            details.put("count", userIds.size());
            adminLogService.logOperation(adminId, "批量删除用户", "USER", null, details, request);
            
            return Result.success("批量删除成功", null);
        } catch (BusinessException e) {
            throw e;
        } catch (IllegalArgumentException e) {
            log.warn("批量删除用户参数错误: {}", e.getMessage());
            return Result.error("参数错误");
        }
    }
}
