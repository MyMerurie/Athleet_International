package com.athleet.core.settings.web;

import com.athleet.core.common.paging.PageResponse;
import com.athleet.core.settings.dto.TermsDtos.AcceptRequest;
import com.athleet.core.settings.dto.TermsDtos.Acceptance;
import com.athleet.core.settings.dto.TermsDtos.Current;
import com.athleet.core.settings.dto.TermsDtos.Draft;
import com.athleet.core.settings.dto.TermsDtos.DraftRequest;
import com.athleet.core.settings.dto.TermsDtos.Overview;
import com.athleet.core.settings.dto.TermsDtos.PublishRequest;
import com.athleet.core.settings.dto.TermsDtos.Version;
import com.athleet.core.settings.service.TermsService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/orgs/{orgId}/terms")
@Tag(name = "Terms & Conditions")
public class TermsController {

    private final TermsService service;

    public TermsController(TermsService service) {
        this.service = service;
    }

    @Operation(summary = "The draft and the published versions")
    @GetMapping
    public Overview overview(@PathVariable UUID orgId) {
        return service.overview(orgId);
    }

    @Operation(summary = "One published version")
    @GetMapping("/versions/{versionId}")
    public Version version(@PathVariable UUID orgId, @PathVariable UUID versionId) {
        return service.version(orgId, versionId);
    }

    @Operation(summary = "Who accepted a version, and when")
    @GetMapping("/versions/{versionId}/acceptances")
    public PageResponse<Acceptance> acceptances(@PathVariable UUID orgId, @PathVariable UUID versionId,
                                                @RequestParam(defaultValue = "0") int page,
                                                @RequestParam(defaultValue = "20") int size) {
        return service.acceptances(orgId, versionId, page, size);
    }

    @Operation(summary = "Create or change the draft")
    @PutMapping("/draft")
    public Draft saveDraft(@PathVariable UUID orgId, @Valid @RequestBody DraftRequest req) {
        return service.saveDraft(orgId, req);
    }

    @Operation(summary = "Discard the draft")
    @DeleteMapping("/draft")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteDraft(@PathVariable UUID orgId) {
        service.deleteDraft(orgId);
    }

    @Operation(summary = "Publish the draft as the next numbered version")
    @PostMapping("/draft/publish")
    @ResponseStatus(HttpStatus.CREATED)
    public Version publish(@PathVariable UUID orgId, @Valid @RequestBody PublishRequest req) {
        return service.publish(orgId, req.version());
    }

    @Operation(summary = "The version in force (for the apps)")
    @GetMapping("/current")
    public Current current(@PathVariable UUID orgId) {
        return service.current(orgId);
    }

    @Operation(summary = "Accept the version in force (for the apps)")
    @PostMapping("/current/accept")
    public Current accept(@PathVariable UUID orgId, @Valid @RequestBody AcceptRequest req) {
        return service.accept(orgId, req.versionId());
    }
}
