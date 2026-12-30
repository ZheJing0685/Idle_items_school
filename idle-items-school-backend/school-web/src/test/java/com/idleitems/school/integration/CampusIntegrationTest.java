package com.idleitems.school.integration;

import com.idleitems.school.BaseIntegrationTest;
import com.idleitems.school.module.system.service.CampusService;
import com.idleitems.school.module.item.entity.Item;
import com.idleitems.school.module.item.repository.ItemRepository;
import java.math.BigDecimal;
import com.idleitems.school.module.user.entity.User;
import com.idleitems.school.module.user.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.web.servlet.ResultActions;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
class CampusIntegrationTest extends BaseIntegrationTest {
    @Autowired UserRepository users;
    @Autowired PasswordEncoder encoder;
    @Autowired CampusService campus;
    @Autowired ItemRepository items;

    private ResultActions update(String token, String key, String value, String expected) throws Exception {
        var request = objectMapper.createObjectNode().put("key", key).put("value", value).put("expected", expected);
        return mockMvc.perform(put("/api/configs/campus").header("Authorization", bearerToken(token))
                .contentType(MediaType.APPLICATION_JSON).content(toJson(request)));
    }

    @Test
    void publishedContentTracksAdminChanges() throws Exception {
        User admin = new User();
        admin.setUsername("campus_editor");
        admin.setNickname("公告编辑");
        admin.setEmail("editor@campus.example");
        admin.setPhone("13800138201");
        admin.setPassword(encoder.encode("CampusTest@123"));
        admin.setRole(User.Role.ADMIN);
        admin.setStatus(User.UserStatus.ACTIVE);
        users.save(admin);
        String login = mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content(toJson(Map.of("username", admin.getUsername(), "password", "CampusTest@123"))))
                .andExpect(jsonPath("$.code").value(200)).andReturn().getResponse().getContentAsString();
        String token = objectMapper.readTree(login).path("data").path("token").asText();
        String settings = toJson(Map.of("name", "校园集市", "banner", "春季换书", "rules", "校内验货\n当面签收",
                "enabled", true, "words", List.of("VIP", "VIP", "礼品卡")));
        String notices = toJson(List.of(
                notice("01", "首页横幅", "草稿", 8), notice("02", "首页横幅", "已上线", 4),
                notice("03", "站内通知", "已上线", 6), notice("04", "首页横幅", "已下线", 7)));
        update(token, CampusService.SETTINGS, settings, null).andExpect(jsonPath("$.code").value(200));
        update(token, CampusService.ANNOUNCEMENTS, notices, null).andExpect(jsonPath("$.code").value(200));
        mockMvc.perform(get("/api/home/campus")).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.name").value("校园集市"))
                .andExpect(jsonPath("$.data.rules").value("校内验货\n当面签收"))
                .andExpect(jsonPath("$.data.words").doesNotExist())
                .andExpect(jsonPath("$.data.notices.length()").value(2))
                .andExpect(jsonPath("$.data.notices[0].id").value("03"))
                .andExpect(jsonPath("$.data.notices[1].id").value("02"));
        assertEquals(List.of("VIP", "礼品卡"), campus.reviewWords());
        assertEquals(List.of("VIP", "礼品卡"), CampusService.matches(campus.reviewWords(), "ｖｉｐ", "礼品卡出售"));
        Item item = new Item();
        item.setTitle("图书馆纪念册");
        item.setUserId(admin.getId());
        item.setCategoryId(7L);
        item.setPrice(BigDecimal.TEN);
        item.setStatus(Item.ItemStatus.PENDING);
        item.setDescription("附赠礼品卡一张");
        items.save(item);
        mockMvc.perform(get("/api/admin/items").header("Authorization", bearerToken(token))
                        .param("keyword", "纪念").param("categoryId", "7").param("condition", "GOOD")
                        .param("bargainAllowed", "true").param("status", "PENDING"))
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].reviewMatches[0]").value("礼品卡"));
        mockMvc.perform(get("/api/admin/items").header("Authorization", bearerToken(token))
                        .param("keyword", "纪念").param("bargainAllowed", "false"))
                .andExpect(jsonPath("$.data.totalElements").value(0));
        mockMvc.perform(post("/api/admin/items/{id}/reject", item.getId()).header("Authorization", bearerToken(token))
                        .contentType(MediaType.APPLICATION_JSON).content(toJson(Map.of("reason", "请补充物品来源"))))
                .andExpect(jsonPath("$.code").value(200))
                .andExpect(jsonPath("$.data.status").value("REJECTED"))
                .andExpect(jsonPath("$.data.rejectReason").value("请补充物品来源"));
        String hidden = settings.replace("true", "false");
        update(token, CampusService.SETTINGS, hidden, settings).andExpect(jsonPath("$.code").value(200));
        update(token, CampusService.SETTINGS, settings, settings).andExpect(jsonPath("$.code").value(409));
        update(token, CampusService.SETTINGS, "{}", hidden).andExpect(jsonPath("$.code").value(400));
        mockMvc.perform(get("/api/home/campus")).andExpect(jsonPath("$.data.enabled").value(false))
                .andExpect(jsonPath("$.data.notices.length()").value(1))
                .andExpect(jsonPath("$.data.notices[0].place").value("站内通知"));
        update(token, CampusService.ANNOUNCEMENTS, "[]", notices).andExpect(jsonPath("$.code").value(200));
        assertTrue(campus.publicSite().notices().isEmpty());
    }

    private Map<String, Object> notice(String id, String place, String status, int updated) {
        return Map.of("id", id, "title", "标题" + id, "content", "正文" + id, "place", place,
                "status", status, "updated", updated);
    }
}
