package com.idleitems.school.module.item.service;

import com.idleitems.school.module.system.service.CampusService;
import com.idleitems.school.common.BusinessException;
import com.idleitems.school.common.ErrorCode;
import com.idleitems.school.module.category.entity.Category;
import com.idleitems.school.module.category.repository.CategoryRepository;
import com.idleitems.school.module.item.dto.CreateItemRequest;
import com.idleitems.school.module.item.dto.UpdateItemRequest;
import com.idleitems.school.module.item.entity.Item;
import com.idleitems.school.module.item.entity.ItemImage;
import com.idleitems.school.module.item.repository.ItemImageRepository;
import com.idleitems.school.module.item.repository.ItemRepository;
import com.idleitems.school.module.notification.entity.Notification;
import com.idleitems.school.module.notification.service.NotificationService;
import com.idleitems.school.module.user.entity.User;
import com.idleitems.school.module.user.repository.UserRepository;
import com.idleitems.school.util.SensitiveWordFilter;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class ItemCommandService {

    private final ItemRepository itemRepository;
    private final CampusService campusService;
    private final ItemImageRepository itemImageRepository;
    private final CategoryRepository categoryRepository;
    private final ItemCacheInvalidator itemCache;
    private final NotificationService notificationService;
    private final UserRepository userRepository;

    @Transactional
    public Item createItem(Long userId, CreateItemRequest req) {
        checkSensitiveWords(req.getTitle(), req.getDescription());

        Item item = new Item();
        item.setUserId(userId);
        item.setStatus(Item.ItemStatus.PENDING);
        item.setTitle(req.getTitle());
        item.setDescription(req.getDescription());
        item.setPrice(req.getPrice());
        item.setOriginalPrice(req.getOriginalPrice());
        item.setMinPrice(req.getMinPrice());
        validateCategory(req.getCategoryId());
        item.setCategoryId(req.getCategoryId());
        if (req.getCondition() != null) {
            try {
                item.setCondition(Item.ItemCondition.valueOf(req.getCondition()));
            } catch (IllegalArgumentException e) {
                throw new BusinessException(ErrorCode.BAD_REQUEST, "成色值无效: " + req.getCondition());
            }
        } else {
            item.setCondition(Item.ItemCondition.GOOD);
        }
        item.setDeliveryMethod(req.getDeliveryMethod());
        item.setContactType(req.getContactType());
        item.setIsBargainAllowed(req.getIsBargainAllowed() != null ? req.getIsBargainAllowed() : true);
        item.setLocation(req.getLocation());
        item.setBrand(req.getBrand());
        item.setWarrantyInfo(req.getWarrantyInfo());
        item.setTags(req.getTags());
        item.setContactName(req.getContactName());
        item.setContactPhone(req.getContactPhone());
        item.setContactInfo(req.getContactInfo());

        List<String> images = req.getImages();
        item.setCoverImage(coverImage(images, req.getCoverImage()));

        Item savedItem = itemRepository.save(item);

        if (images != null && !images.isEmpty()) {
            saveItemImages(savedItem, images, List.of());
        }

        notifyReviewers(savedItem, needsReview(savedItem));
        itemCache.inventoryChanged(savedItem.getId(), userId);
        return savedItem;
    }

    @Transactional
    public Item updateItem(Long userId, Long itemId, UpdateItemRequest req) {
        // 修改图片集合时锁住物品，避免同时编辑产生两套图片。
        var current = req.getImages() == null ? itemRepository.findById(itemId)
                : itemRepository.findItemByIdWithLock(itemId);
        Item existingItem = current.orElseThrow(() -> new BusinessException(ErrorCode.ITEM_NOT_FOUND));

        if (!existingItem.getUserId().equals(userId)) {
            throw new BusinessException(ErrorCode.OPERATION_NOT_ALLOWED, "No permission");
        }
        if (existingItem.getStatus() == Item.ItemStatus.SOLD) {
            throw new BusinessException(ErrorCode.CONFLICT, "物品已售出，无法编辑");
        }

        String title = req.getTitle() != null ? req.getTitle() : existingItem.getTitle();
        String description = req.getDescription() != null ? req.getDescription() : existingItem.getDescription();
        checkSensitiveWords(title, description);

        if (req.getTitle() != null) existingItem.setTitle(req.getTitle());
        if (req.getDescription() != null) existingItem.setDescription(req.getDescription());
        if (req.getPrice() != null) existingItem.setPrice(req.getPrice());
        if (req.getOriginalPrice() != null) existingItem.setOriginalPrice(req.getOriginalPrice());
        if (req.getMinPrice() != null) existingItem.setMinPrice(req.getMinPrice());
        if (req.getCategoryId() != null) {
            validateCategory(req.getCategoryId());
            existingItem.setCategoryId(req.getCategoryId());
        }
        if (req.getCondition() != null) {
            try {
                existingItem.setCondition(Item.ItemCondition.valueOf(req.getCondition()));
            } catch (IllegalArgumentException e) {
                throw new BusinessException(ErrorCode.BAD_REQUEST, "成色值无效: " + req.getCondition());
            }
        }
        if (req.getDeliveryMethod() != null) existingItem.setDeliveryMethod(req.getDeliveryMethod());
        if (req.getContactType() != null) existingItem.setContactType(req.getContactType());
        if (req.getIsBargainAllowed() != null) existingItem.setIsBargainAllowed(req.getIsBargainAllowed());
        if (req.getLocation() != null) existingItem.setLocation(req.getLocation());
        if (req.getBrand() != null) existingItem.setBrand(req.getBrand());
        if (req.getWarrantyInfo() != null) existingItem.setWarrantyInfo(req.getWarrantyInfo());
        if (req.getTags() != null) existingItem.setTags(req.getTags());
        if (req.getContactName() != null) existingItem.setContactName(req.getContactName());
        if (req.getContactPhone() != null) existingItem.setContactPhone(req.getContactPhone());
        if (req.getContactInfo() != null) existingItem.setContactInfo(req.getContactInfo());

        List<String> images = req.getImages();
        if (images != null) {
            existingItem.setCoverImage(coverImage(images, req.getCoverImage()));
            saveItemImages(existingItem, images,
                    itemImageRepository.findByItemIdAndDeletedFalseOrderBySortOrderAscIdAsc(itemId));
        }

        existingItem.setStatus(Item.ItemStatus.PENDING);
        existingItem.setRejectReason(null);
        Item updatedItem = itemRepository.save(existingItem);
        if (needsReview(updatedItem)) notifyReviewers(updatedItem, true);
        itemCache.invalidate(itemId);
        return updatedItem;
    }

    @Transactional
    public Item offShelfItem(Long userId, Long itemId) {
        Item item = itemRepository.findById(itemId)
                .orElseThrow(() -> new BusinessException(ErrorCode.ITEM_NOT_FOUND));

        if (!item.getUserId().equals(userId)) {
            throw new BusinessException(ErrorCode.OPERATION_NOT_ALLOWED, "No permission");
        }

        item.setStatus(Item.ItemStatus.OFF_SHELF);
        Item updatedItem = itemRepository.save(item);
        itemCache.invalidate(itemId);
        return updatedItem;
    }

    @Transactional
    public Item onShelfItem(Long userId, Long itemId) {
        Item item = itemRepository.findById(itemId)
                .orElseThrow(() -> new BusinessException(ErrorCode.ITEM_NOT_FOUND));

        if (!item.getUserId().equals(userId)) {
            throw new BusinessException(ErrorCode.OPERATION_NOT_ALLOWED, "No permission");
        }

        if (item.getStatus() != Item.ItemStatus.OFF_SHELF && item.getStatus() != Item.ItemStatus.DRAFT) {
            throw new BusinessException(ErrorCode.OPERATION_NOT_ALLOWED, "Only off-shelf or draft items can be listed");
        }

        checkSensitiveWords(item.getTitle(), item.getDescription());
        boolean flagged = needsReview(item);
        item.setStatus(flagged ? Item.ItemStatus.PENDING : Item.ItemStatus.ON_SALE);
        Item updatedItem = itemRepository.save(item);
        if (flagged) notifyReviewers(updatedItem, true);
        itemCache.invalidate(itemId);
        return updatedItem;
    }

    @Transactional
    public void deleteItemByUser(Long userId, Long itemId) {
        Item item = itemRepository.findById(itemId)
                .orElseThrow(() -> new BusinessException(ErrorCode.ITEM_NOT_FOUND, "物品不存在"));

        if (!item.getUserId().equals(userId)) {
            throw new BusinessException(ErrorCode.OPERATION_NOT_ALLOWED, "无权操作");
        }

        if (item.getStatus() == Item.ItemStatus.SOLD) {
            throw new BusinessException(ErrorCode.OPERATION_NOT_ALLOWED, "Cannot delete sold items");
        }

        itemRepository.delete(item);
        itemCache.inventoryChanged(itemId, userId);
    }

    private boolean needsReview(Item item) {
        return !CampusService.matches(campusService.reviewWords(), item.getTitle(), item.getDescription()).isEmpty();
    }

    private void notifyReviewers(Item savedItem, boolean flagged) {
        try {
            List<User> admins = userRepository.findByRole(User.Role.ADMIN, Pageable.unpaged()).getContent();
            for (User admin : admins) {
                notificationService.createNotification(
                        admin.getId(),
                        Notification.NotificationType.ITEM.getCode(),
                        flagged ? "商品命中审核词" : "新物品待审核",
                        "用户发布了新物品《" + savedItem.getTitle() + "》，等待审核",
                        savedItem.getId(),
                        "ITEM"
                );
            }
        } catch (Exception e) {
            log.warn("发送物品审核通知失败: itemId={}, error={}", savedItem.getId(), e.getMessage());
        }
    }

    private String coverImage(List<String> images, String requested) {
        if (images == null || images.isEmpty()) return null;
        return requested != null ? requested : images.get(0);
    }

    private void saveItemImages(Item item, List<String> imageUrls, List<ItemImage> previous) {
        // 复用已有图片行，保留原上传时间和存储信息。只标记本次移除的图片。
        List<ItemImage> removed = new ArrayList<>(previous);
        List<ItemImage> active = new ArrayList<>();
        for (int i = 0; i < imageUrls.size(); i++) {
            String url = imageUrls.get(i);
            ItemImage image = removed.stream().filter(row -> url.equals(row.getImageUrl()))
                    .findFirst().orElseGet(ItemImage::new);
            removed.remove(image);
            image.setItemId(item.getId());
            image.setImageUrl(url);
            image.setIsCover(url.equals(item.getCoverImage()));
            image.setSortOrder(i);
            active.add(image);
        }
        removed.forEach(image -> {
            image.setDeleted(true);
            image.setIsCover(false);
        });
        itemImageRepository.saveAll(active);
    }

    private void checkSensitiveWords(String title, String description) {
        List<String> words = new ArrayList<>();
        words.addAll(SensitiveWordFilter.findSensitiveWords(title));
        words.addAll(SensitiveWordFilter.findSensitiveWords(description));
        if (!words.isEmpty()) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, SensitiveWordFilter.getWarningMessage(words));
        }
    }

    private void validateCategory(Long categoryId) {
        Category category = categoryRepository.findById(categoryId)
                .orElseThrow(() -> new BusinessException(ErrorCode.BAD_REQUEST, "分类不存在"));

        if (!category.getStatus()) {
            throw new BusinessException(ErrorCode.OPERATION_NOT_ALLOWED, "该分类目前不可用");
        }

        // 强制叶子节点：如果该分类有子分类，则不允许选它
        List<Category> children = categoryRepository.findByParentId(categoryId);
        if (!children.isEmpty()) {
            throw new BusinessException(ErrorCode.BAD_REQUEST,
                    "请选择具体子分类而非「" + category.getName() + "」");
        }
    }
}
