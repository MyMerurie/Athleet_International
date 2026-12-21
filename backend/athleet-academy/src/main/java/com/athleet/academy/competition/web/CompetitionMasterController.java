package com.athleet.academy.competition.web;

import com.athleet.academy.competition.dto.CompetitionDtos.Level;
import com.athleet.academy.competition.dto.CompetitionDtos.LevelCreateRequest;
import com.athleet.academy.competition.dto.CompetitionDtos.LevelUpdateRequest;
import com.athleet.academy.competition.dto.CompetitionDtos.Master;
import com.athleet.academy.competition.dto.CompetitionDtos.OrderRequest;
import com.athleet.academy.competition.dto.CompetitionDtos.Rank;
import com.athleet.academy.competition.dto.CompetitionDtos.RankCreateRequest;
import com.athleet.academy.competition.dto.CompetitionDtos.RankUpdateRequest;
import com.athleet.academy.competition.service.CompetitionMasterService;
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
@RequestMapping("/api/v1/orgs/{orgId}/competition-master")
@Tag(name = "Competition / rank master")
public class CompetitionMasterController {

    private final CompetitionMasterService master;

    public CompetitionMasterController(CompetitionMasterService master) {
        this.master = master;
    }

    @Operation(summary = "Levels and ranks of every sport (any staff)")
    @GetMapping
    public Master get(@PathVariable UUID orgId) {
        return master.get(orgId);
    }

    @Operation(summary = "Add a level to a sport (head office, Settings manage)")
    @PostMapping("/levels")
    @ResponseStatus(HttpStatus.CREATED)
    public Level createLevel(@PathVariable UUID orgId, @Valid @RequestBody LevelCreateRequest request) {
        return master.createLevel(orgId, request);
    }

    @Operation(summary = "Rename a level (head office, Settings manage)")
    @PutMapping("/levels/{levelId}")
    public Level updateLevel(@PathVariable UUID orgId, @PathVariable UUID levelId,
                             @Valid @RequestBody LevelUpdateRequest request) {
        return master.updateLevel(orgId, levelId, request);
    }

    @Operation(summary = "Delete a level no result uses (head office, Settings manage)")
    @DeleteMapping("/levels/{levelId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteLevel(@PathVariable UUID orgId, @PathVariable UUID levelId) {
        master.deleteLevel(orgId, levelId);
    }

    @Operation(summary = "Put the levels of a sport in a new order (head office, Settings manage)")
    @PutMapping("/levels/order")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void orderLevels(@PathVariable UUID orgId, @Valid @RequestBody OrderRequest request) {
        master.orderLevels(orgId, request);
    }

    @Operation(summary = "Add a rank to a sport (head office, Settings manage)")
    @PostMapping("/ranks")
    @ResponseStatus(HttpStatus.CREATED)
    public Rank createRank(@PathVariable UUID orgId, @Valid @RequestBody RankCreateRequest request) {
        return master.createRank(orgId, request);
    }

    @Operation(summary = "Rename a rank or change its points (head office, Settings manage)")
    @PutMapping("/ranks/{rankId}")
    public Rank updateRank(@PathVariable UUID orgId, @PathVariable UUID rankId,
                           @Valid @RequestBody RankUpdateRequest request) {
        return master.updateRank(orgId, rankId, request);
    }

    @Operation(summary = "Delete a rank no result uses (head office, Settings manage)")
    @DeleteMapping("/ranks/{rankId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteRank(@PathVariable UUID orgId, @PathVariable UUID rankId) {
        master.deleteRank(orgId, rankId);
    }

    @Operation(summary = "Put the ranks of a sport in a new order (head office, Settings manage)")
    @PutMapping("/ranks/order")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void orderRanks(@PathVariable UUID orgId, @Valid @RequestBody OrderRequest request) {
        master.orderRanks(orgId, request);
    }
}
