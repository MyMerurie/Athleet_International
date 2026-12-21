package com.athleet.academy.competition.service;

import com.athleet.academy.center.repository.CenterRepository;
import com.athleet.academy.common.Text;
import com.athleet.academy.competition.domain.CompetitionLevel;
import com.athleet.academy.competition.domain.CompetitionRank;
import com.athleet.academy.competition.dto.CompetitionDtos;
import com.athleet.academy.competition.dto.CompetitionDtos.Level;
import com.athleet.academy.competition.dto.CompetitionDtos.LevelCreateRequest;
import com.athleet.academy.competition.dto.CompetitionDtos.LevelUpdateRequest;
import com.athleet.academy.competition.dto.CompetitionDtos.Master;
import com.athleet.academy.competition.dto.CompetitionDtos.OrderRequest;
import com.athleet.academy.competition.dto.CompetitionDtos.Rank;
import com.athleet.academy.competition.dto.CompetitionDtos.RankCreateRequest;
import com.athleet.academy.competition.dto.CompetitionDtos.RankUpdateRequest;
import com.athleet.academy.competition.repository.CompetitionLevelRepository;
import com.athleet.academy.competition.repository.CompetitionRankRepository;
import com.athleet.academy.competition.repository.StudentCompetitionRepository;
import com.athleet.core.audit.service.AuditService;
import com.athleet.core.common.error.BusinessRuleException;
import com.athleet.core.common.error.ConflictException;
import com.athleet.core.common.error.ForbiddenException;
import com.athleet.core.common.error.NotFoundException;
import com.athleet.core.iam.domain.AccessLevel;
import com.athleet.core.iam.domain.AppModule;
import com.athleet.core.iam.service.AccessService;
import com.athleet.core.iam.service.OrgAccess;
import com.athleet.core.organization.repository.OrganizationRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * The competition / rank master: per sport, the levels a competition can be held at and the results a student can get.
 * Any staff member may read it; changing it is a head-office setting.
 */
@Service
public class CompetitionMasterService {

    private final AccessService access;
    private final CompetitionLevelRepository levels;
    private final CompetitionRankRepository ranks;
    private final StudentCompetitionRepository results;
    private final OrganizationRepository organizations;
    private final CenterRepository centers;
    private final AuditService audit;

    public CompetitionMasterService(AccessService access, CompetitionLevelRepository levels, CompetitionRankRepository ranks,
                                    StudentCompetitionRepository results, OrganizationRepository organizations,
                                    CenterRepository centers, AuditService audit) {
        this.access = access;
        this.levels = levels;
        this.ranks = ranks;
        this.results = results;
        this.organizations = organizations;
        this.centers = centers;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    public Master get(UUID orgId) {
        OrgAccess a = access.resolve(orgId);
        List<CompetitionLevel> allLevels = levels.findByOrganizationIdOrderBySortOrderAscNameAsc(orgId);
        List<CompetitionRank> allRanks = ranks.findByOrganizationIdOrderBySortOrderAscLabelAsc(orgId);
        Map<UUID, Long> byLevel = counts(results.countByLevel(orgId));
        Map<UUID, Long> byRank = counts(results.countByRank(orgId));
        return new Master(
                sports(orgId, allLevels, allRanks),
                allLevels.stream().map(l -> level(l, byLevel.getOrDefault(l.getId(), 0L))).toList(),
                allRanks.stream().map(r -> rank(r, byRank.getOrDefault(r.getId(), 0L))).toList(),
                a.allCenters() && a.can(AppModule.SETTINGS, AccessLevel.MANAGE));
    }

    @Transactional
    public Level createLevel(UUID orgId, LevelCreateRequest req) {
        OrgAccess a = requireChange(orgId);
        List<CompetitionLevel> all = levels.findByOrganizationIdOrderBySortOrderAscNameAsc(orgId);
        requireRoom(all.size());
        String sport = spelledAs(orgId, all, ranks.findByOrganizationIdOrderBySortOrderAscLabelAsc(orgId), req.sport());
        String name = Text.clean(req.name());
        List<CompetitionLevel> ofSport = levelsOf(all, sport);
        requireFreeLevel(ofSport, name, null);
        int next = ofSport.stream().mapToInt(CompetitionLevel::getSortOrder).max().orElse(-1) + 1;
        CompetitionLevel l = levels.save(new CompetitionLevel(orgId, sport, name, next));
        audit.record(orgId, a.userId(), "COMPETITION_LEVEL", l.getId(), "CREATE", null);
        return level(l, 0);
    }

    @Transactional
    public Level updateLevel(UUID orgId, UUID levelId, LevelUpdateRequest req) {
        OrgAccess a = requireChange(orgId);
        CompetitionLevel l = loadLevel(orgId, levelId);
        String name = Text.clean(req.name());
        requireFreeLevel(levelsOf(levels.findByOrganizationIdOrderBySortOrderAscNameAsc(orgId), l.getSport()), name, levelId);
        l.rename(name);
        audit.record(orgId, a.userId(), "COMPETITION_LEVEL", levelId, "UPDATE", null);
        return level(l, counts(results.countByLevel(orgId)).getOrDefault(levelId, 0L));
    }

    @Transactional
    public void deleteLevel(UUID orgId, UUID levelId) {
        OrgAccess a = requireChange(orgId);
        CompetitionLevel l = loadLevel(orgId, levelId);
        if (results.existsByLevelId(levelId)) {
            throw new BusinessRuleException("IN_USE", "Competition results use this level, so it cannot be deleted.");
        }
        levels.delete(l);
        audit.record(orgId, a.userId(), "COMPETITION_LEVEL", levelId, "DELETE", null);
    }

    @Transactional
    public void orderLevels(UUID orgId, OrderRequest req) {
        OrgAccess a = requireChange(orgId);
        List<CompetitionLevel> ofSport = levelsOf(levels.findByOrganizationIdOrderBySortOrderAscNameAsc(orgId), req.sport());
        Map<UUID, CompetitionLevel> byId = ofSport.stream().collect(Collectors.toMap(CompetitionLevel::getId, Function.identity()));
        requireSameIds(byId.keySet().stream().toList(), req.ids());
        for (int i = 0; i < req.ids().size(); i++) {
            byId.get(req.ids().get(i)).moveTo(i);
        }
        audit.record(orgId, a.userId(), "COMPETITION_LEVEL", orgId, "REORDER", null);
    }

    @Transactional
    public Rank createRank(UUID orgId, RankCreateRequest req) {
        OrgAccess a = requireChange(orgId);
        List<CompetitionRank> all = ranks.findByOrganizationIdOrderBySortOrderAscLabelAsc(orgId);
        requireRoom(all.size());
        String sport = spelledAs(orgId, levels.findByOrganizationIdOrderBySortOrderAscNameAsc(orgId), all, req.sport());
        String label = Text.clean(req.label());
        List<CompetitionRank> ofSport = ranksOf(all, sport);
        requireFreeRank(ofSport, label, null);
        int next = ofSport.stream().mapToInt(CompetitionRank::getSortOrder).max().orElse(-1) + 1;
        CompetitionRank r = ranks.save(new CompetitionRank(orgId, sport, label, req.points(), next));
        audit.record(orgId, a.userId(), "COMPETITION_RANK", r.getId(), "CREATE", null);
        return rank(r, 0);
    }

    @Transactional
    public Rank updateRank(UUID orgId, UUID rankId, RankUpdateRequest req) {
        OrgAccess a = requireChange(orgId);
        CompetitionRank r = loadRank(orgId, rankId);
        String label = Text.clean(req.label());
        requireFreeRank(ranksOf(ranks.findByOrganizationIdOrderBySortOrderAscLabelAsc(orgId), r.getSport()), label, rankId);
        r.update(label, req.points());
        audit.record(orgId, a.userId(), "COMPETITION_RANK", rankId, "UPDATE", null);
        return rank(r, counts(results.countByRank(orgId)).getOrDefault(rankId, 0L));
    }

    @Transactional
    public void deleteRank(UUID orgId, UUID rankId) {
        OrgAccess a = requireChange(orgId);
        CompetitionRank r = loadRank(orgId, rankId);
        if (results.existsByRankId(rankId)) {
            throw new BusinessRuleException("IN_USE", "Competition results use this rank, so it cannot be deleted.");
        }
        ranks.delete(r);
        audit.record(orgId, a.userId(), "COMPETITION_RANK", rankId, "DELETE", null);
    }

    @Transactional
    public void orderRanks(UUID orgId, OrderRequest req) {
        OrgAccess a = requireChange(orgId);
        List<CompetitionRank> ofSport = ranksOf(ranks.findByOrganizationIdOrderBySortOrderAscLabelAsc(orgId), req.sport());
        Map<UUID, CompetitionRank> byId = ofSport.stream().collect(Collectors.toMap(CompetitionRank::getId, Function.identity()));
        requireSameIds(byId.keySet().stream().toList(), req.ids());
        for (int i = 0; i < req.ids().size(); i++) {
            byId.get(req.ids().get(i)).moveTo(i);
        }
        audit.record(orgId, a.userId(), "COMPETITION_RANK", orgId, "REORDER", null);
    }

    private OrgAccess requireChange(UUID orgId) {
        OrgAccess a = access.require(orgId, AppModule.SETTINGS, AccessLevel.MANAGE);
        if (!a.allCenters()) {
            throw new ForbiddenException("Only head office can change the competition master.");
        }
        return a;
    }

    private List<String> sports(UUID orgId, List<CompetitionLevel> allLevels, List<CompetitionRank> allRanks) {
        Map<String, String> byKey = new LinkedHashMap<>();
        Stream.of(
                        Stream.concat(allLevels.stream().map(CompetitionLevel::getSport),
                                allRanks.stream().map(CompetitionRank::getSport)).sorted(String.CASE_INSENSITIVE_ORDER),
                        organizations.findById(orgId).stream().map(o -> Text.clean(o.getSport())),
                        centers.findByOrganizationIdInOrderByNameAsc(List.of(orgId)).stream().map(c -> Text.clean(c.getSport())))
                .flatMap(Function.identity())
                .filter(s -> s != null)
                .forEach(s -> byKey.putIfAbsent(key(s), s));
        return new ArrayList<>(byKey.values());
    }

    /** "football" and "Football" are one sport: the spelling already in the master wins. */
    private static String spelledAs(UUID orgId, List<CompetitionLevel> allLevels, List<CompetitionRank> allRanks, String sport) {
        String wanted = Text.clean(sport);
        return Stream.concat(allLevels.stream().map(CompetitionLevel::getSport), allRanks.stream().map(CompetitionRank::getSport))
                .filter(s -> key(s).equals(key(wanted)))
                .findFirst().orElse(wanted);
    }

    private static String key(String s) {
        return s.trim().toLowerCase(Locale.ROOT);
    }

    private static List<CompetitionLevel> levelsOf(List<CompetitionLevel> all, String sport) {
        return all.stream().filter(l -> key(l.getSport()).equals(key(sport))).toList();
    }

    private static List<CompetitionRank> ranksOf(List<CompetitionRank> all, String sport) {
        return all.stream().filter(r -> key(r.getSport()).equals(key(sport))).toList();
    }

    private static void requireFreeLevel(List<CompetitionLevel> ofSport, String name, UUID self) {
        if (ofSport.stream().anyMatch(l -> !l.getId().equals(self) && l.getName().equalsIgnoreCase(name))) {
            throw new ConflictException("There is already a level with this name for this sport.");
        }
    }

    private static void requireFreeRank(List<CompetitionRank> ofSport, String label, UUID self) {
        if (ofSport.stream().anyMatch(r -> !r.getId().equals(self) && r.getLabel().equalsIgnoreCase(label))) {
            throw new ConflictException("There is already a rank with this name for this sport.");
        }
    }

    private static void requireRoom(int size) {
        if (size >= CompetitionDtos.MAX_MASTERS) {
            throw new BusinessRuleException("TOO_MANY",
                    "An academy can have at most " + CompetitionDtos.MAX_MASTERS + " of these.");
        }
    }

    private static void requireSameIds(List<UUID> existing, List<UUID> wanted) {
        if (wanted.size() != existing.size() || !new HashSet<>(wanted).equals(new HashSet<>(existing))) {
            throw new BusinessRuleException("INVALID_ORDER", "The list has changed. Reload and try again.");
        }
    }

    private CompetitionLevel loadLevel(UUID orgId, UUID id) {
        return levels.findByIdAndOrganizationId(id, orgId).orElseThrow(() -> new NotFoundException("Level not found."));
    }

    private CompetitionRank loadRank(UUID orgId, UUID id) {
        return ranks.findByIdAndOrganizationId(id, orgId).orElseThrow(() -> new NotFoundException("Rank not found."));
    }

    private static Map<UUID, Long> counts(List<Object[]> rows) {
        return rows.stream().collect(Collectors.toMap(row -> (UUID) row[0], row -> (Long) row[1]));
    }

    private static Level level(CompetitionLevel l, long results) {
        return new Level(l.getId(), l.getSport(), l.getName(), results);
    }

    private static Rank rank(CompetitionRank r, long results) {
        return new Rank(r.getId(), r.getSport(), r.getLabel(), r.getPoints(), results);
    }
}
