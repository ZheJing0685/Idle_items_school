package com.idleitems.school.integration;

import com.idleitems.school.BaseIntegrationTest;
import com.idleitems.school.module.item.entity.Item;
import com.idleitems.school.module.item.repository.ItemRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

import static org.hamcrest.Matchers.contains;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@Transactional
class MarketIntegrationTest extends BaseIntegrationTest {
    @Autowired
    private ItemRepository items;

    private Item onSale(String title, String price) {
        Item item = new Item();
        item.setUserId(700L);
        item.setCategoryId(1L);
        item.setTitle(title);
        item.setPrice(new BigDecimal(price));
        item.setDeliveryMethod("LOCAL_DELIVERY");
        item.setStatus(Item.ItemStatus.ON_SALE);
        return items.saveAndFlush(item);
    }

    @Test
    void guestCanReadPublicHomepageTotalsButCannotReport() throws Exception {
        mockMvc.perform(get("/api/carbon/stats"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.monthlySavingKg").isNumber())
                .andExpect(jsonPath("$.data.participantCount").isNumber());
        mockMvc.perform(post("/api/items/1/reports").contentType(MediaType.APPLICATION_JSON)
                        .content(toJson(Map.of("reason", "图片与描述不符"))))
                .andExpect(status().is4xxClientError());
    }

    @Test
    @WithMockUser
    void galleryFollowsListingEditsAndPreservesImagesWhenOmitted() throws Exception {
        Map<String, Object> listing = Map.of("title", "图片测试教材", "description", "教材全套，附练习册和配套试卷。",
                "price", "25", "categoryId", 1, "deliveryMethod", "PICKUP", "images", List.of("/a.png", "/b.png"));
        String response = mockMvc.perform(post("/api/items").requestAttr("userId", 700L)
                        .contentType(MediaType.APPLICATION_JSON).content(toJson(listing)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        long id = objectMapper.readTree(response).at("/data/id").asLong();
        String path = "/api/items/" + id;
        mockMvc.perform(get("/api/items/user").requestAttr("userId", 700L))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].id").value(id))
                .andExpect(jsonPath("$.data.content[0].status").value("PENDING"));
        mockMvc.perform(get(path)).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.images", contains("/a.png", "/b.png")))
                .andExpect(jsonPath("$.data.coverImage").value("/a.png"));
        mockMvc.perform(put(path).requestAttr("userId", 700L).contentType(MediaType.APPLICATION_JSON)
                        .content(toJson(Map.of("images", List.of("/b.png", "/c.png")))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.coverImage").value("/b.png"));
        mockMvc.perform(put(path).requestAttr("userId", 700L).contentType(MediaType.APPLICATION_JSON)
                        .content(toJson(Map.of("price", "24.5"))))
                .andExpect(status().isOk());
        mockMvc.perform(get(path)).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.images", contains("/b.png", "/c.png")))
                .andExpect(jsonPath("$.data.deliveryMethod").value("PICKUP"));
        mockMvc.perform(put(path).requestAttr("userId", 700L).contentType(MediaType.APPLICATION_JSON)
                        .content(toJson(Map.of("images", List.of()))))
                .andExpect(status().isOk());
        mockMvc.perform(get(path)).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.images").isEmpty())
                .andExpect(jsonPath("$.data.coverImage").doesNotExist());
    }

    @Test
    void sharedDetailOnlyRecommendsOnSaleItemsToGuests() throws Exception {
        Item item = onSale("分享教材", "41");
        Item visible = onSale("教材习题集", "42");
        Item hidden = onSale("已下架习题集", "42");
        hidden.setStatus(Item.ItemStatus.OFF_SHELF);
        items.saveAndFlush(hidden);

        mockMvc.perform(get("/api/items/{id}/related", item.getId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.similarItems.length()").value(1))
                .andExpect(jsonPath("$.data.similarItems[0].id").value(visible.getId()))
                .andExpect(jsonPath("$.data.sellerItems.length()").value(1))
                .andExpect(jsonPath("$.data.sellerItems[0].id").value(visible.getId()));
    }

    @Test
    @WithMockUser
    void reportValidatesReasonOwnerAndDuplicateThenAdminCanTakeDownOnce() throws Exception {
        Item item = onSale("举报测试教材", "42");
        String path = "/api/items/" + item.getId() + "/reports";
        for (String reason : new String[]{"  ", "字".repeat(501)}) {
            mockMvc.perform(post(path).requestAttr("userId", 701L).contentType(MediaType.APPLICATION_JSON)
                            .content(toJson(Map.of("reason", reason))))
                    .andExpect(status().isBadRequest());
        }
        String reason = toJson(Map.of("reason", "  图片与描述不符  "));
        mockMvc.perform(post(path).requestAttr("userId", 700L).contentType(MediaType.APPLICATION_JSON).content(reason))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post(path).requestAttr("userId", 701L).contentType(MediaType.APPLICATION_JSON).content(reason))
                .andExpect(status().isOk());
        mockMvc.perform(post(path).requestAttr("userId", 701L).contentType(MediaType.APPLICATION_JSON).content(reason))
                .andExpect(status().isConflict());
        assertEquals(Item.ItemStatus.ON_SALE, item.getStatus());
        mockMvc.perform(get("/api/admin/item-reports")).andExpect(status().isForbidden());
        long reportId = pendingReportId();
        String review = "/api/admin/item-reports/" + reportId + "/review";
        String action = toJson(Map.of("action", "TAKE_DOWN"));
        mockMvc.perform(post(review).contentType(MediaType.APPLICATION_JSON).content(action))
                .andExpect(status().isForbidden());
        mockMvc.perform(post(review).with(user("admin").authorities(() -> "ADMIN")).requestAttr("userId", 703L)
                        .contentType(MediaType.APPLICATION_JSON).content(action))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.status").value("TAKEN_DOWN"));
        assertEquals(Item.ItemStatus.OFF_SHELF, items.findById(item.getId()).orElseThrow().getStatus());
        mockMvc.perform(post(review).with(user("admin").authorities(() -> "ADMIN")).requestAttr("userId", 703L)
                        .contentType(MediaType.APPLICATION_JSON).content(action))
                .andExpect(status().isConflict());
    }

    private long pendingReportId() throws Exception {
        String result = mockMvc.perform(get("/api/admin/item-reports").param("status", "PENDING")
                        .with(user("admin").authorities(() -> "ADMIN")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].reason").value("图片与描述不符"))
                .andReturn().getResponse().getContentAsString();
        return objectMapper.readTree(result).at("/data/content/0/id").asLong();
    }

    @Test
    @WithMockUser
    void adminCanDismissWithoutChangingTheListing() throws Exception {
        Item item = onSale("待核验商品", "27");
        mockMvc.perform(post("/api/items/{id}/reports", item.getId()).requestAttr("userId", 701L)
                        .contentType(MediaType.APPLICATION_JSON).content(toJson(Map.of("reason", "图片与描述不符"))))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/admin/item-reports/{id}/review", pendingReportId())
                        .with(user("admin").authorities(() -> "ADMIN")).requestAttr("userId", 703L)
                        .contentType(MediaType.APPLICATION_JSON).content(toJson(Map.of("action", "DISMISS"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.status").value("DISMISSED"));
        assertEquals(Item.ItemStatus.ON_SALE, item.getStatus());
    }

    @Test
    @WithMockUser
    void aSaleBetweenReportAndReviewCannotBeOverwrittenByModeration() throws Exception {
        Item item = onSale("已成交商品", "15.50");
        mockMvc.perform(post("/api/items/{id}/reports", item.getId()).requestAttr("userId", 701L)
                        .contentType(MediaType.APPLICATION_JSON).content(toJson(Map.of("reason", "图片与描述不符"))))
                .andExpect(status().isOk());
        item.setStatus(Item.ItemStatus.SOLD);
        items.saveAndFlush(item);
        mockMvc.perform(post("/api/admin/item-reports/{id}/review", pendingReportId())
                        .with(user("admin").authorities(() -> "ADMIN")).requestAttr("userId", 703L)
                        .contentType(MediaType.APPLICATION_JSON).content(toJson(Map.of("action", "TAKE_DOWN"))))
                .andExpect(status().isConflict());
        assertEquals(Item.ItemStatus.SOLD, item.getStatus());
    }

    @Test
    void priceBoundsApplyToTheWholeResultBeforePaginationAndCombineWithOtherFilters() throws Exception {
        onSale("筛选教材一", "9.99");
        onSale("筛选教材二", "10");
        onSale("筛选教材三", "10.50");
        onSale("筛选教材四", "10.51");
        onSale("参考书", "10.20");

        mockMvc.perform(get("/api/items").param("keyword", "筛选教材").param("size", "1")
                        .param("page", "2").param("sortBy", "priceAsc")
                        .param("minPrice", "10").param("maxPrice", "10.50"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(2))
                .andExpect(jsonPath("$.data.content[0].title").value("筛选教材三"));
        mockMvc.perform(get("/api/items").param("categoryId", "1").param("condition", "GOOD")
                        .param("deliveryMethod", "LOCAL_DELIVERY").param("maxPrice", "9.99"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].title").value("筛选教材一"));
        mockMvc.perform(get("/api/items").param("minPrice", "10.51"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].title").value("筛选教材四"));
    }

    @Test
    void rejectsInvalidPrices() throws Exception {
        mockMvc.perform(get("/api/items").param("minPrice", "10").param("maxPrice", "0"))
                .andExpect(status().isBadRequest());
        for (String value : new String[]{"-1", "0.001", "abc", "100000000"}) {
            mockMvc.perform(get("/api/items").param("maxPrice", value))
                    .andExpect(status().isBadRequest());
        }
    }

    @Test
    @WithMockUser
    void favoriteStatusesAreLimitedToTheCurrentAccountAndRequestedItems() throws Exception {
        Long first = onSale("高数上册", "12.50").getId();
        Long second = onSale("高数下册", "15.00").getId();
        mockMvc.perform(post("/api/favorites/{id}", first).requestAttr("userId", 701L))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/favorites").requestAttr("userId", 701L).param("page", "2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content").isEmpty())
                .andExpect(jsonPath("$.data.totalElements").value(1));

        mockMvc.perform(get("/api/favorites/statuses").requestAttr("userId", 701L)
                        .param("itemIds", first + "," + second))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data['" + first + "']").value(true))
                .andExpect(jsonPath("$.data['" + second + "']").value(false));
        mockMvc.perform(get("/api/favorites/statuses").requestAttr("userId", 702L)
                        .param("itemIds", first.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data['" + first + "']").value(false))
                .andExpect(jsonPath("$.data['" + second + "']").doesNotExist());
    }
}
