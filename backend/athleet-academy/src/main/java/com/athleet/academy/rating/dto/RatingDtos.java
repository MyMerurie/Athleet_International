package com.athleet.academy.rating.dto;

import com.athleet.academy.center.dto.CenterDtos;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class RatingDtos {

    public static final int MAX_CATEGORIES = 30;
    public static final int STARS = 5;

    private RatingDtos() {
    }

    public record CategoryRequest(
            @NotBlank @Size(max = 60) @Pattern(regexp = CenterDtos.TEXT, message = "contains invalid characters") String name,
            @NotNull Boolean active) {
    }

    /** @param ids every category, in the new order */
    public record OrderRequest(@NotNull @Size(max = MAX_CATEGORIES) List<@NotNull UUID> ids) {
    }

    /** @param labels the wording for 1, 2, 3, 4 and 5 stars */
    public record LabelsRequest(
            @NotNull @Size(min = STARS, max = STARS)
            List<@NotBlank @Size(max = 40) @Pattern(regexp = CenterDtos.TEXT, message = "contains invalid characters") String> labels) {
    }

    public record Category(UUID id, String name, boolean active, long ratings) {
    }

    /** @param labels the wording for 1 to 5 stars */
    public record Setup(List<Category> categories, List<String> labels, boolean canChange) {
    }

    public record RatingItem(
            @NotNull UUID categoryId,
            @NotNull @Min(1) @Max(STARS) Integer stars,
            @Size(max = 500) String comment) {
    }

    /** @param ratedOn today when left out */
    public record RateRequest(
            LocalDate ratedOn,
            @NotEmpty @Size(max = MAX_CATEGORIES) List<@NotNull @Valid RatingItem> ratings) {
    }

    public record Rating(UUID id, int stars, String comment, LocalDate ratedOn, String ratedBy) {
    }

    /** @param current the newest rating, if any; @param history the older ones, newest first */
    public record CategoryRatings(UUID categoryId, String name, boolean active, Rating current, List<Rating> history) {
    }

    /** @param overall the average of the current stars of the active categories, to one decimal */
    public record StudentRatings(List<CategoryRatings> categories, BigDecimal overall, int rated, List<String> labels) {
    }
}
