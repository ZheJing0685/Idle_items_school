package com.idleitems.school.module.item.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record SubmitItemReportRequest(
        @NotBlank(message = "请填写举报原因") @Size(max = 500, message = "举报原因最多 500 字") String reason) {
}
