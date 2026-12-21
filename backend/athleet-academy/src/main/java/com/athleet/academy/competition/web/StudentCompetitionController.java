package com.athleet.academy.competition.web;

import com.athleet.academy.competition.dto.CompetitionDtos.Result;
import com.athleet.academy.competition.dto.CompetitionDtos.ResultRequest;
import com.athleet.academy.competition.dto.CompetitionDtos.StudentResults;
import com.athleet.academy.competition.service.StudentCompetitionService;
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
@RequestMapping("/api/v1/orgs/{orgId}/students/{studentId}/competitions")
@Tag(name = "Student competitions")
public class StudentCompetitionController {

    private final StudentCompetitionService competitions;

    public StudentCompetitionController(StudentCompetitionService competitions) {
        this.competitions = competitions;
    }

    @GetMapping
    public StudentResults list(@PathVariable UUID orgId, @PathVariable UUID studentId) {
        return competitions.list(orgId, studentId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Result create(@PathVariable UUID orgId, @PathVariable UUID studentId, @Valid @RequestBody ResultRequest request) {
        return competitions.create(orgId, studentId, request);
    }

    @PutMapping("/{resultId}")
    public Result update(@PathVariable UUID orgId, @PathVariable UUID studentId, @PathVariable UUID resultId,
                         @Valid @RequestBody ResultRequest request) {
        return competitions.update(orgId, studentId, resultId, request);
    }

    @DeleteMapping("/{resultId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID orgId, @PathVariable UUID studentId, @PathVariable UUID resultId) {
        competitions.delete(orgId, studentId, resultId);
    }
}
