package com.idleitems.school.controller.admin;

import com.idleitems.school.module.admin.controller.AdminVerificationController;
import com.idleitems.school.module.admin.service.AdminVerificationService;
import com.idleitems.school.module.user.dto.VerificationRecordDTO;
import com.idleitems.school.module.user.entity.User;
import com.idleitems.school.module.user.entity.VerificationRecord;
import com.idleitems.school.module.user.repository.UserRepository;
import com.idleitems.school.module.user.repository.VerificationRecordRepository;
import com.idleitems.school.module.user.service.VerificationService;
import com.idleitems.school.module.admin.service.AdminLogService;
import com.idleitems.school.module.notification.service.NotificationService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import jakarta.servlet.http.HttpServletRequest;

import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(AdminVerificationController.class)
@AutoConfigureMockMvc(addFilters = false)
@DisplayName("AdminVerificationController 实名认证管理接口测试")
@SuppressWarnings("unchecked")
class AdminVerificationControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private AdminVerificationService adminVerificationService;

    @MockitoBean
    private VerificationRecordRepository verificationRecordRepository;

    @MockitoBean
    private UserRepository userRepository;

    @MockitoBean
    private VerificationService verificationService;

    @MockitoBean
    private AdminLogService adminLogService;

    @MockitoBean
    private NotificationService notificationService;

    @BeforeEach
    void setUp() {
        User adminUser = new User();
        adminUser.setId(99L);
        adminUser.setRole(User.Role.ADMIN);
        when(userRepository.findById(99L)).thenReturn(Optional.of(adminUser));
    }

    @Test
    @DisplayName("测试获取认证列表")
    void testGetVerifications() throws Exception {
        VerificationRecord record = buildVerificationRecord();
        when(adminVerificationService.getVerifications(1, 10, null))
                .thenReturn(new PageImpl<>(List.of(VerificationRecordDTO.fromEntity(record)),
                        PageRequest.of(0, 10), 1));

        mockMvc.perform(get("/api/admin/verifications")
                        .param("page", "1")
                        .param("size", "10"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(200));
    }

    @Test
    @DisplayName("测试获取认证统计")
    void testGetVerificationStats() throws Exception {
        when(adminVerificationService.getVerificationStats())
                .thenReturn(Map.of("total", 100L, "pending", 10L, "approved", 80L,
                        "rejected", 10L, "newThisWeek", 5L));

        mockMvc.perform(get("/api/admin/verifications/stats"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(200))
                .andExpect(jsonPath("$.data.total").value(100));
    }

    @Test
    @DisplayName("测试通过认证")
    void testApproveVerification() throws Exception {
        VerificationRecord record = buildVerificationRecord();
        when(adminVerificationService.approve(any(Long.class), any(Long.class), any(HttpServletRequest.class)))
                .thenReturn(VerificationRecordDTO.fromEntity(record));

        mockMvc.perform(post("/api/admin/verifications/1/approve")
                        .requestAttr("userId", 99L))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(200));
    }

    @Test
    @DisplayName("测试拒绝认证")
    void testRejectVerification() throws Exception {
        VerificationRecord record = buildVerificationRecord();
        when(adminVerificationService.reject(any(Long.class), any(Long.class),
                any(String.class), any(HttpServletRequest.class)))
                .thenReturn(VerificationRecordDTO.fromEntity(record));

        mockMvc.perform(post("/api/admin/verifications/1/reject")
                        .requestAttr("userId", 99L)
                        .param("reason", "证件照片模糊"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(200));
    }

    @Test
    @DisplayName("测试批量通过认证")
    void testBatchApproveVerifications() throws Exception {
        VerificationRecord record = buildVerificationRecord();
        mockMvc.perform(post("/api/admin/verifications/batch/approve")
                        .requestAttr("userId", 99L)
                        .contentType("application/json")
                        .content("[1]"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(200));
    }

    @Test
    @DisplayName("测试批量拒绝认证")
    void testBatchRejectVerifications() throws Exception {
        VerificationRecord record = buildVerificationRecord();
        mockMvc.perform(post("/api/admin/verifications/batch/reject")
                        .requestAttr("userId", 99L)
                        .contentType("application/json")
                        .content("{\"verificationIds\":[1],\"reason\":\"照片模糊\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(200));
    }

    private VerificationRecord buildVerificationRecord() {
        VerificationRecord record = new VerificationRecord();
        record.setId(1L);
        record.setUserId(1L);
        record.setRealName("张三");
        record.setIdCard("110101199901011234");
        record.setType(VerificationRecord.Type.ID_CARD);
        record.setStatus(VerificationRecord.Status.PENDING);
        record.setCreatedAt(LocalDateTime.now());
        return record;
    }
}
