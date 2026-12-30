package com.idleitems.school.module.admin.service;

import com.idleitems.school.module.category.entity.Category;
import com.idleitems.school.module.category.repository.CategoryRepository;
import com.idleitems.school.module.item.repository.ItemRepository;
import com.idleitems.school.module.category.service.CategoryCommandService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class AdminCategoryService {

    private final CategoryRepository categoryRepository;
    private final ItemRepository itemRepository;
    private final CategoryCommandService categoryCommandService;

    public Page<Map<String, Object>> getCategories(int page, int size, Boolean status) {
        Pageable pageable = PageRequest.of(page - 1, size, Sort.by(Sort.Direction.ASC, "sort"));
        Page<Category> categories = status == null
                ? categoryRepository.findAll(pageable)
                : categoryRepository.findByStatus(status, pageable);

        return categories.map(category -> {
            Map<String, Object> result = new HashMap<>();
            result.put("id", category.getId());
            result.put("name", category.getName());
            result.put("description", category.getDescription());
            result.put("parentId", category.getParentId());
            result.put("level", category.getLevel());
            result.put("sort", category.getSort());
            result.put("status", category.getStatus());
            result.put("createdAt", category.getCreatedAt());
            result.put("updatedAt", category.getUpdatedAt());
            List<Long> categoryIds = new ArrayList<>();
            collectCategoryIds(category.getId(), categoryIds);
            result.put("itemCount", itemRepository.countByCategoryIds(categoryIds));
            return result;
        });
    }

    @Transactional
    public void moveCategoryUp(Long categoryId) {
        Category category = findCategory(categoryId);
        int currentSort = category.getSort() == null ? 0 : category.getSort();
        Page<Category> nextPage = categoryRepository.findBySortGreaterThan(currentSort,
                PageRequest.of(0, 1, Sort.by(Sort.Direction.ASC, "sort")));
        if (nextPage.hasContent()) {
            Category nextCategory = nextPage.getContent().get(0);
            Integer nextSort = nextCategory.getSort();
            nextCategory.setSort(currentSort);
            category.setSort(nextSort != null ? nextSort : currentSort + 1);
            categoryRepository.save(nextCategory);
            categoryRepository.save(category);
        } else {
            category.setSort(currentSort + 1);
            categoryRepository.save(category);
        }
        categoryCommandService.normalizeSortValues(category.getParentId());
    }

    @Transactional
    public void moveCategoryDown(Long categoryId) {
        Category category = findCategory(categoryId);
        int currentSort = category.getSort() == null ? 0 : category.getSort();
        Page<Category> previousPage = categoryRepository.findBySortLessThan(currentSort,
                PageRequest.of(0, 1, Sort.by(Sort.Direction.DESC, "sort")));
        if (previousPage.hasContent()) {
            Category previousCategory = previousPage.getContent().get(0);
            Integer previousSort = previousCategory.getSort();
            previousCategory.setSort(currentSort);
            category.setSort(previousSort != null ? previousSort : currentSort - 1);
            categoryRepository.save(previousCategory);
            categoryRepository.save(category);
        } else if (currentSort > 0) {
            category.setSort(currentSort - 1);
            categoryRepository.save(category);
        }
        categoryCommandService.normalizeSortValues(category.getParentId());
    }

    private Category findCategory(Long categoryId) {
        return categoryRepository.findById(categoryId)
                .orElseThrow(() -> new IllegalArgumentException("分类不存在"));
    }

    private void collectCategoryIds(Long categoryId, List<Long> categoryIds) {
        categoryIds.add(categoryId);
        for (Category child : categoryRepository.findByParentId(categoryId)) {
            collectCategoryIds(child.getId(), categoryIds);
        }
    }
}
