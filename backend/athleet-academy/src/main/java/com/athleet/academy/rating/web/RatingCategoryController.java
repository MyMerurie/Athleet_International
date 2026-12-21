package com.athleet.academy.rating.web;

import com.athleet.academy.rating.dto.RatingDtos.Category;
import com.athleet.academy.rating.dto.RatingDtos.CategoryRequest;
import com.athleet.academy.rating.dto.RatingDtos.LabelsRequest;
import com.athleet.academy.rating.dto.RatingDtos.OrderRequest;
import com.athleet.academy.rating.dto.RatingDtos.Setup;
import com.athleet.academy.rating.service.RatingSetupService;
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
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/orgs/{orgId}/rating-categories")
@Tag(name = "Student rating categories")
public class RatingCategoryController {

    private final RatingSetupService setup;

    public RatingCategoryController(RatingSetupService setup) {
        this.setup = setup;
    }

    @Operation(summary = "Rating categories and the wording of the stars (any staff)")
    @GetMapping
    public Setup get(@PathVariable UUID orgId) {
        return setup.get(orgId);
    }

    @Operation(summary = "Add a category (head office, Settings manage)")
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Category create(@PathVariable UUID orgId, @Valid @RequestBody CategoryRequest request) {
        return setup.create(orgId, request);
    }

    @Operation(summary = "Rename a category or switch it on or off (head office, Settings manage)")
    @PutMapping("/{categoryId}")
    public Category update(@PathVariable UUID orgId, @PathVariable UUID categoryId,
                           @Valid @RequestBody CategoryRequest request) {
        return setup.update(orgId, categoryId, request);
    }

    @Operation(summary = "Delete a category nobody has been rated in (head office, Settings manage)")
    @DeleteMapping("/{categoryId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID orgId, @PathVariable UUID categoryId) {
        setup.delete(orgId, categoryId);
    }

    @Operation(summary = "Put the categories in a new order (head office, Settings manage)")
    @PutMapping("/order")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void order(@PathVariable UUID orgId, @Valid @RequestBody OrderRequest request) {
        setup.order(orgId, request);
    }

    @Operation(summary = "Set the wording for 1 to 5 stars (head office, Settings manage)")
    @PutMapping("/labels")
    public Setup labels(@PathVariable UUID orgId, @Valid @RequestBody LabelsRequest request) {
        return setup.saveLabels(orgId, request);
    }
}
