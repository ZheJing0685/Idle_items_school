package com.idleitems.school.module.item.dto;

import jakarta.validation.constraints.NotNull;

public record ReviewItemReportRequest(@NotNull(message = "请选择处理方式") Action action) {
    public enum Action { TAKE_DOWN, DISMISS }
}
