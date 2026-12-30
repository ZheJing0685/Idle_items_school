package com.idleitems.school.module.category.service;

import com.idleitems.school.common.BusinessException;
import com.idleitems.school.common.ErrorCode;
import com.idleitems.school.module.category.dto.SubmitFeedbackRequest;
import com.idleitems.school.module.category.entity.CategoryFeedback;
import com.idleitems.school.module.category.entity.CategoryFeedback.FeedbackStatus;
import com.idleitems.school.module.category.entity.CategoryFeedback.FeedbackType;
import com.idleitems.school.module.category.entity.FeedbackImage;
import com.idleitems.school.module.category.repository.CategoryFeedbackRepository;
import com.idleitems.school.module.category.repository.FeedbackImageRepository;
import com.idleitems.school.util.FileValidationService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class CategoryFeedbackService {

    private static final Set<FeedbackType> CATEGORY_TYPES = Set.of(FeedbackType.CATEGORY, FeedbackType.INVALID, FeedbackType.MISSING);

    private final CategoryFeedbackRepository categoryFeedbackRepository;
    private final FeedbackImageRepository imageRepository;
    private final FileValidationService fileValidationService;

    @Transactional
    public void submitFeedback(Long userId, SubmitFeedbackRequest request, List<MultipartFile> images) {
        if (images.size() > 3) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "最多可添加 3 张截图");
        }
        FeedbackType type = parseType(request.getFeedbackType());
        CategoryFeedback feedback = new CategoryFeedback();
        feedback.setUserId(userId);
        feedback.setFeedbackType(type);
        feedback.setCategoryId(CATEGORY_TYPES.contains(type) ? request.getCategoryId() : null);
        feedback.setDescription(request.getDescription().strip());
        categoryFeedbackRepository.save(feedback);

        // 截图和反馈在同一事务中保存，避免在公开的商品图片目录中留下附件。
        for (int index = 0; index < images.size(); index++) {
            saveImage(feedback.getId(), index, images.get(index));
        }
    }

    private void saveImage(Long feedbackId, int index, MultipartFile file) {
        if (file.getSize() > 5 * 1024 * 1024) {
            throw new BusinessException(ErrorCode.FILE_SIZE_EXCEEDED, "每张截图不能超过 5 MB");
        }
        try {
            String extension = fileValidationService.validateImage(file).getExtension();
            String contentType = switch (extension) {
                case "png" -> "image/png";
                case "jpg", "jpeg" -> "image/jpeg";
                default -> throw new BusinessException(ErrorCode.FILE_TYPE_NOT_ALLOWED, "请上传 PNG 或 JPG 截图");
            };
            FeedbackImage image = new FeedbackImage();
            image.setFeedbackId(feedbackId);
            image.setImageIndex(index);
            image.setContentType(contentType);
            image.setImageData(file.getBytes());
            imageRepository.save(image);
        } catch (IllegalArgumentException | IOException e) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "无法读取截图，请选择有效的 PNG 或 JPG 图片");
        }
    }

    public FeedbackImage getImage(Long feedbackId, int index, Long userId, boolean admin) {
        return imageRepository.findVisibleImage(feedbackId, index, userId, admin)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND, "找不到对应的反馈截图"));
    }

    private FeedbackType parseType(String type) {
        try {
            return FeedbackType.valueOf(type);
        } catch (IllegalArgumentException e) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "请选择有效的反馈类型");
        }
    }

    public Page<CategoryFeedback> getMyFeedbacks(Long userId, Pageable pageable) {
        return categoryFeedbackRepository.findByUserIdOrderByCreatedAtDesc(userId, pageable);
    }

    public Page<CategoryFeedback> getAllFeedbacks(String status, String type, Pageable pageable) {
        FeedbackStatus filter = status == null || status.isBlank() ? null : FeedbackStatus.valueOf(status);
        if (type != null && !type.isBlank()) {
            FeedbackType selected = parseType(type);
            Set<FeedbackType> types = selected == FeedbackType.CATEGORY ? CATEGORY_TYPES : Set.of(selected);
            return categoryFeedbackRepository.findByTypesAndStatus(types, filter, pageable);
        }
        if (filter != null) {
            return categoryFeedbackRepository.findByStatus(filter, pageable);
        }
        return categoryFeedbackRepository.findAllByOrderByCreatedAtDesc(pageable);
    }

    @Transactional
    public CategoryFeedback reviewFeedback(Long feedbackId, String action, String reply, Long adminId) {
        CategoryFeedback feedback = categoryFeedbackRepository.findById(feedbackId)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND, "Feedback not found"));

        try {
            feedback.setStatus(CategoryFeedback.FeedbackStatus.valueOf(action));
        } catch (IllegalArgumentException e) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "Invalid action: " + action);
        }
        feedback.setAdminReply(reply);
        feedback.setReviewedBy(adminId);
        feedback.setReviewedAt(LocalDateTime.now());
        return categoryFeedbackRepository.save(feedback);
    }
}
