package com.idleitems.school.module.system.controller;

import com.idleitems.school.common.Result;
import com.idleitems.school.config.ApiPaths;
import com.idleitems.school.module.system.service.CampusService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class CampusController {
    private final CampusService campusService;

    @GetMapping(ApiPaths.Home.BASE + "/campus")
    public Result<CampusService.PublicSite> campus() {
        return Result.success(campusService.publicSite());
    }
}
