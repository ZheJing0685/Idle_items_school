package com.idleitems.school.controller.admin;

import com.idleitems.school.module.admin.controller.AdminCategoryController;
import com.idleitems.school.module.admin.service.AdminCategoryService;
import com.idleitems.school.module.category.dto.CategoryDTO;
import com.idleitems.school.module.category.entity.Category;
import com.idleitems.school.module.user.entity.User;
import com.idleitems.school.module.category.repository.CategoryRepository;
import com.idleitems.school.module.item.repository.ItemRepository;
import com.idleitems.school.module.user.repository.UserRepository;
import com.idleitems.school.module.admin.service.AdminLogService;
import com.idleitems.school.module.category.service.CategoryCommandService;
import com.idleitems.school.module.category.service.CategoryFeedbackService;
import com.idleitems.school.module.category.service.CategoryQueryService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(AdminCategoryController.class)
@AutoConfigureMockMvc(addFilters = false)
@DisplayName("AdminCategoryController 分类管理接口测试")
class AdminCategoryControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private AdminCategoryService adminCategoryService;

    @MockitoBean
    private CategoryRepository categoryRepository;

    @MockitoBean
    private ItemRepository itemRepository;

    @MockitoBean
    private UserRepository userRepository;

    @MockitoBean
    private CategoryCommandService categoryCommandService;

    @MockitoBean
    private CategoryFeedbackService categoryFeedbackService;

    @MockitoBean
    private CategoryQueryService categoryQueryService;

    @MockitoBean
    private AdminLogService adminLogService;

    @BeforeEach
    void setUp() {
        User adminUser = new User();
        adminUser.setId(99L);
        adminUser.setRole(User.Role.ADMIN);
        when(userRepository.findById(99L)).thenReturn(Optional.of(adminUser));
    }

    @Test
    @DisplayName("测试获取分类列表")
    @SuppressWarnings("unchecked")
    void testGetCategories() throws Exception {
        Category category = buildCategory();
        when(adminCategoryService.getCategories(1, 10, null))
                .thenReturn(new PageImpl<>(List.of(Map.of(
                        "id", category.getId(), "name", category.getName(),
                        "itemCount", 5L)), PageRequest.of(0, 10), 1));

        mockMvc.perform(get("/api/admin/categories")
                        .param("page", "1")
                        .param("size", "10"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(200));
    }

    @Test
    @DisplayName("测试获取分类统计")
    void testGetCategoryStats() throws Exception {
        when(categoryQueryService.getCategoryStats()).thenReturn(Map.of(
                "total", 20L,
                "active", 18L
        ));

        mockMvc.perform(get("/api/admin/categories/stats"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(200))
                .andExpect(jsonPath("$.data.total").value(20));
    }

    @Test
    @DisplayName("测试创建分类")
    void testCreateCategory() throws Exception {
        Category category = buildCategory();
        when(categoryCommandService.createCategory(any(Category.class), any(Long.class))).thenReturn(category);

        mockMvc.perform(post("/api/admin/categories")
                        .requestAttr("userId", 99L)
                        .contentType("application/json")
                        .content("{\"name\":\"测试分类\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(200));
    }

    @Test
    @DisplayName("测试更新分类")
    void testUpdateCategory() throws Exception {
        Category category = buildCategory();
        when(categoryCommandService.updateCategory(any(Long.class), any(Category.class), any(Long.class)))
                .thenReturn(category);

        mockMvc.perform(put("/api/admin/categories/1")
                        .requestAttr("userId", 99L)
                        .contentType("application/json")
                        .content("{\"name\":\"更新后的分类\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(200));
    }

    @Test
    @DisplayName("测试删除分类")
    void testDeleteCategory() throws Exception {
        mockMvc.perform(delete("/api/admin/categories/1")
                        .requestAttr("userId", 99L))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(200));
    }

    @Test
    @DisplayName("按反馈类型和状态获取意见反馈列表")
    void testGetCategoryFeedbacks() throws Exception {
        when(categoryFeedbackService.getAllFeedbacks(eq("PENDING"), eq("BUG"), any(PageRequest.class)))
                .thenReturn(new PageImpl<>(List.of(), PageRequest.of(0, 10), 0));

        mockMvc.perform(get("/api/admin/categories/feedback")
                        .param("feedbackType", "BUG")
                        .param("status", "PENDING")
                        .param("page", "1")
                        .param("size", "10"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(0))
                .andExpect(jsonPath("$.code").value(200));
    }

    @Test
    @DisplayName("测试批量启用分类")
    void testBatchEnableCategories() throws Exception {
        when(categoryCommandService.toggleCategoryStatus(any(), any(), any()))
                .thenReturn(buildCategory());
        doNothing().when(categoryCommandService).batchEnableCategories(any());

        mockMvc.perform(post("/api/admin/categories/batch/enable")
                        .requestAttr("userId", 99L)
                        .contentType("application/json")
                        .content("{\"ids\": [1]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(200));
    }

    private Category buildCategory() {
        Category category = new Category();
        category.setId(1L);
        category.setName("测试分类");
        category.setDescription("测试描述");
        category.setParentId(0L);
        category.setLevel(1);
        category.setSort(1);
        category.setStatus(true);
        category.setCreatedAt(LocalDateTime.now());
        return category;
    }
}
