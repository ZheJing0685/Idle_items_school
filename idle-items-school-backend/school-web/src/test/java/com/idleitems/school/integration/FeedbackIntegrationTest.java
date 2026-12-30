package com.idleitems.school.integration;

import com.idleitems.school.BaseIntegrationTest;
import com.idleitems.school.module.category.entity.Category;
import com.idleitems.school.module.category.repository.CategoryRepository;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.transaction.annotation.Transactional;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Map;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@Transactional
class FeedbackIntegrationTest extends BaseIntegrationTest {
    private static final String FEEDBACK = "/api/categories/feedback";
    private static final String ADMIN_FEEDBACK = "/api/admin/categories/feedback";

    @Autowired
    private EntityManager entityManager;
    @Autowired
    private CategoryRepository categories;

    @Test
    @WithMockUser
    void screenshotsAreAvailableToTheAuthorAndReviewerOnly() throws Exception {
        byte[] json = toJson(Map.of("feedbackType", "BUG", "description", "发布时图片一直在加载"))
                .getBytes(StandardCharsets.UTF_8);
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(16, 16, BufferedImage.TYPE_INT_RGB), "png", bytes);
        MockMultipartFile image = new MockMultipartFile("images", "screen.png", "image/png", bytes.toByteArray());
        mockMvc.perform(multipart(FEEDBACK)
                        .file(new MockMultipartFile("feedback", "feedback.json", "application/json", json))
                        .file(image).requestAttr("userId", 701L))
                .andExpect(status().isOk()).andExpect(jsonPath("$.code").value(200));
        entityManager.flush();
        entityManager.clear();

        String result = mockMvc.perform(get(FEEDBACK + "/my").requestAttr("userId", 701L))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].feedbackType").value("BUG"))
                .andExpect(jsonPath("$.data.content[0].imageCount").value(1))
                .andExpect(jsonPath("$.data.content[0].imageData").doesNotExist())
                .andReturn().getResponse().getContentAsString();
        long id = objectMapper.readTree(result).at("/data/content/0/id").asLong();
        String path = FEEDBACK + "/" + id + "/images/0";
        mockMvc.perform(get(path).requestAttr("userId", 701L))
                .andExpect(status().isOk()).andExpect(content().contentType("image/png"))
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(content().bytes(bytes.toByteArray()));
        mockMvc.perform(get(path).requestAttr("userId", 702L))
                .andExpect(status().isNotFound());
        mockMvc.perform(get(path).requestAttr("userId", 703L).requestAttr("role", "ADMIN"))
                .andExpect(status().isOk()).andExpect(content().bytes(bytes.toByteArray()));
    }

    @Test
    @WithMockUser(authorities = "ADMIN")
    void categoryFilterIncludesAllSubtypesAndKeepsOtherTopicsSeparate() throws Exception {
        Category category = new Category();
        category.setName("专业教材");
        categories.saveAndFlush(category);
        for (String type : new String[]{"CATEGORY", "INVALID", "MISSING", "SUGGESTION"}) {
            mockMvc.perform(post(FEEDBACK).requestAttr("userId", 701L)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(toJson(Map.of("feedbackType", type, "categoryId", category.getId(),
                                    "description", "建议增加旧版教材子分类"))))
                    .andExpect(status().isOk());
        }
        entityManager.flush();
        entityManager.clear();
        mockMvc.perform(get(ADMIN_FEEDBACK).param("feedbackType", "CATEGORY").param("status", "PENDING"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(3))
                .andExpect(jsonPath("$.data.content[0].categoryName").value("专业教材"));
        mockMvc.perform(get(ADMIN_FEEDBACK).param("feedbackType", "SUGGESTION"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].categoryId").doesNotExist());
    }
}
