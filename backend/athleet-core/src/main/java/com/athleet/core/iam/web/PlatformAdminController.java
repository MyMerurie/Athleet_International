package com.athleet.core.iam.web;

import com.athleet.core.iam.dto.PlatformAdminDtos.DissolveRequest;
import com.athleet.core.iam.dto.PlatformAdminDtos.DissolveStatus;
import com.athleet.core.iam.dto.PlatformAdminDtos.InviteRequest;
import com.athleet.core.iam.dto.PlatformAdminDtos.PlatformAdminResponse;
import com.athleet.core.iam.service.PlatformAdminService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/platform-admin")
public class PlatformAdminController {

    private final PlatformAdminService service;

    public PlatformAdminController(PlatformAdminService service) {
        this.service = service;
    }

    @GetMapping("/admins")
    public List<PlatformAdminResponse> admins() {
        return service.list();
    }

    @PostMapping("/admins")
    @ResponseStatus(HttpStatus.CREATED)
    public PlatformAdminResponse invite(@Valid @RequestBody InviteRequest req) {
        return service.invite(req);
    }

    @GetMapping("/dissolve-status")
    public DissolveStatus dissolveStatus() {
        return service.dissolveStatus();
    }

    @PostMapping("/dissolve")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void dissolve(@Valid @RequestBody DissolveRequest req) {
        service.dissolve(req.password());
    }
}
