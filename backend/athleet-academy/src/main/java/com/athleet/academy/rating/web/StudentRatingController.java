package com.athleet.academy.rating.web;

import com.athleet.academy.rating.dto.RatingDtos.RateRequest;
import com.athleet.academy.rating.dto.RatingDtos.StudentRatings;
import com.athleet.academy.rating.service.StudentRatingService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/orgs/{orgId}/students/{studentId}/ratings")
@Tag(name = "Student ratings")
public class StudentRatingController {

    private final StudentRatingService ratings;

    public StudentRatingController(StudentRatingService ratings) {
        this.ratings = ratings;
    }

    @Operation(summary = "Current rating and history per category")
    @GetMapping
    public StudentRatings get(@PathVariable UUID orgId, @PathVariable UUID studentId) {
        return ratings.get(orgId, studentId);
    }

    @Operation(summary = "Rate a student in one or more categories (Student manage)")
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public StudentRatings rate(@PathVariable UUID orgId, @PathVariable UUID studentId,
                               @Valid @RequestBody RateRequest request) {
        return ratings.rate(orgId, studentId, request);
    }

    @Operation(summary = "Remove a rating entered by mistake (Student manage)")
    @DeleteMapping("/{ratingId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID orgId, @PathVariable UUID studentId, @PathVariable UUID ratingId) {
        ratings.delete(orgId, studentId, ratingId);
    }
}
