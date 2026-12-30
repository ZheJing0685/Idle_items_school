package com.idleitems.school.module.category.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
@Schema(description = "提交意见反馈")
public class SubmitFeedbackRequest {

    @NotBlank(message = "反馈类型不能为空")
    @Schema(description = "反馈类型，分类反馈细分为缺少分类、分类无效和调整分类",
            allowableValues = {"BUG", "SUGGESTION", "TRADE", "ACCOUNT", "MISSING", "INVALID", "CATEGORY", "OTHER"})
    private String feedbackType;

    @Schema(description = "关联分类ID")
    private Long categoryId;

    @NotBlank(message = "反馈描述不能为空")
    @Size(max = 500, message = "反馈描述不能超过 500 个字符")
    @Schema(description = "反馈描述")
    private String description;
}
