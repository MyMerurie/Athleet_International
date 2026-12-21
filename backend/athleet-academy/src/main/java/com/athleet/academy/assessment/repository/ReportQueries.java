package com.athleet.academy.assessment.repository;

import com.athleet.core.iam.service.CenterScope;
import com.athleet.academy.common.AgeBand;
import com.athleet.academy.student.domain.Gender;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Types;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

/**
 * The figures behind reports, leaderboards and the performance dashboard, computed by the database. Every query is a
 * constant with bound parameters, and starts from the same set of results: values on completed score sheets of one
 * academy, narrowed by {@link Scope}.
 */
@Repository
public class ReportQueries {

    /** Which results count. Everything but the academy is optional. */
    public record Scope(UUID orgId, UUID assessmentId, CenterScope centers, UUID batchId, UUID studentId, Gender gender,
                        AgeBand ageBand, LocalDate from, LocalDate to) {

        public static Scope assessment(UUID orgId, UUID assessmentId, CenterScope centers, UUID batchId, Gender gender,
                                       AgeBand ageBand) {
            return new Scope(orgId, assessmentId, centers, batchId, null, gender, ageBand, null, null);
        }

        public static Scope period(UUID orgId, CenterScope centers, LocalDate from, LocalDate to) {
            return new Scope(orgId, null, centers, null, null, null, null, from, to);
        }

        public static Scope student(UUID orgId, UUID studentId) {
            return new Scope(orgId, null, CenterScope.everyCenter(), null, studentId, null, null, null, null);
        }
    }

    public record Person(UUID studentId, long studentNo, String name, String centerName, String batchName,
                         Gender gender, Integer age, LocalDate assessedOn) {
    }

    public record CellRow(UUID studentId, UUID assessmentId, UUID parameterId, BigDecimal value, String option,
                          String comment, Integer grade) {
    }

    public record Stat(UUID parameterId, long assessed, BigDecimal average, BigDecimal lowest, BigDecimal highest,
                       BigDecimal averageGrade) {
    }

    /** A place on one parameter's leaderboard. */
    public record Placing(long rank, Person person, BigDecimal value, String option, Integer grade) {
    }

    /** A place on an overall leaderboard: the average of the student's percentiles. */
    public record Standing(long rank, Person person, BigDecimal score, long counted, BigDecimal averageGrade) {
    }

    public record AreaGrade(String area, long students, BigDecimal averageGrade) {
    }

    public record ClassCount(UUID centerId, String centerName, long active, long assessed) {
    }

    public record Completed(long assessments, long sheets) {
    }

    public record NormCount(UUID testId, long gradable, long withNorms) {
    }

    /**
     * One row per value on a completed sheet. The grade comes from the band for the student's age on the day (a band
     * for their gender before one for any gender), and is null without such a band.
     */
    private static final String RESULTS = """
            with results as (
              select sc.assessment_id, sc.student_id, sc.parameter_id, sc.numeric_value, sc.option_label, sc.comment,
                     b.center_id, b.batch_id, b.assessed_on, p.test_id, p.area, p.better_when, s.gender,
                     cast(date_part('year', age(b.assessed_on, s.date_of_birth)) as integer) as age_years,
                     case
                       when n.parameter_id is null then null
                       when p.better_when = 'HIGHER' then 1
                            + cast(sc.numeric_value >= n.grade2 as integer) + cast(sc.numeric_value >= n.grade3 as integer)
                            + cast(sc.numeric_value >= n.grade4 as integer) + cast(sc.numeric_value >= n.grade5 as integer)
                       when p.better_when = 'LOWER' then 1
                            + cast(sc.numeric_value <= n.grade2 as integer) + cast(sc.numeric_value <= n.grade3 as integer)
                            + cast(sc.numeric_value <= n.grade4 as integer) + cast(sc.numeric_value <= n.grade5 as integer)
                     end as grade
              from assessment_score sc
              join assessment_batch b on b.id = sc.assessment_batch_id and b.status = 'COMPLETED'
              join assessment_parameter p on p.id = sc.parameter_id
              join student s on s.id = sc.student_id
              left join lateral (
                select x.parameter_id, x.grade2, x.grade3, x.grade4, x.grade5 from assessment_norm x
                where x.parameter_id = sc.parameter_id and sc.numeric_value is not null
                  and (x.gender is null or x.gender = s.gender)
                  and date_part('year', age(b.assessed_on, s.date_of_birth)) between x.age_from and x.age_to
                order by x.gender nulls last
                limit 1
              ) n on true
              where sc.organization_id = :orgId
                and (sc.numeric_value is not null or sc.option_label is not null)
                and (cast(:assessmentId as uuid) is null or sc.assessment_id = cast(:assessmentId as uuid))
                and (cast(:filterAll as boolean) or b.center_id in (:centerIds))
                and (cast(:batchId as uuid) is null or b.batch_id = cast(:batchId as uuid))
                and (cast(:studentId as uuid) is null or sc.student_id = cast(:studentId as uuid))
                and (cast(:gender as varchar) is null or s.gender = cast(:gender as varchar))
                and (cast(:from as date) is null or b.assessed_on >= cast(:from as date))
                and (cast(:to as date) is null or b.assessed_on <= cast(:to as date))
            ),
            chosen as (
              select * from results
              where cast(:ageFrom as integer) is null
                 or age_years between cast(:ageFrom as integer) and cast(:ageTo as integer)
            )
            """;

    /**
     * Numeric, ranked results as percentiles within the chosen group: 100 for the best of a parameter in an
     * assessment, 0 for the last, (field - place) / (field - 1) in between, and 100 for someone measured alone.
     */
    private static final String POINTS = """
            , measured as (
              select r.*, case when r.better_when = 'LOWER' then -r.numeric_value else r.numeric_value end as strength
              from chosen r
              where r.numeric_value is not null and r.better_when <> 'NOT_RANKED'
                and (cast(:testId as uuid) is null or r.test_id = cast(:testId as uuid))
            ),
            placed as (
              select m.*,
                     rank() over (partition by m.assessment_id, m.parameter_id order by m.strength desc) as place,
                     count(*) over (partition by m.assessment_id, m.parameter_id) as field
              from measured m
            ),
            points as (
              select q.*, case when q.field = 1 then 100.0 else (q.field - q.place) * 100.0 / (q.field - 1) end as percentile
              from placed q
            )
            """;

    /** Each student once, with where and how old they were at their latest result. */
    private static final String PEOPLE = """
            , people as (
              select student_id,
                     (array_agg(center_id order by assessed_on desc))[1] as center_id,
                     (array_agg(batch_id order by assessed_on desc))[1] as batch_id,
                     max(gender) as gender, max(age_years) as age_years, max(assessed_on) as assessed_on
              from chosen group by student_id
            )
            """;

    private static final String PERSON_COLUMNS = """
            s.id as student_id, s.student_no, concat_ws(' ', s.first_name, s.last_name) as name,
            c.name as center_name, ba.name as batch_name, pe.gender, pe.age_years, pe.assessed_on
            """;

    private static final String PERSON_JOINS = """
            join student s on s.id = pe.student_id
            join center c on c.id = pe.center_id
            join batch ba on ba.id = pe.batch_id
            """;

    private static final String NAME_MATCHES = """
            (cast(:search as varchar) is null
               or lower(concat_ws(' ', s.first_name, s.last_name)) like cast(:search as varchar) escape '\\'
               or cast(s.student_no as varchar) like cast(:search as varchar) escape '\\')
            """;

    private final NamedParameterJdbcTemplate jdbc;

    public ReportQueries(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    // ---------------------------------------------------------------- one assessment's report

    /** Students with at least one result, by name. */
    public List<Person> students(Scope scope, String search, int limit, long offset) {
        return jdbc.query(RESULTS + PEOPLE + "select " + PERSON_COLUMNS + " from people pe " + PERSON_JOINS
                        + " where " + NAME_MATCHES + """
                         order by lower(concat_ws(' ', s.first_name, s.last_name)), s.student_no
                         limit :limit offset :offset
                        """,
                params(scope).addValue("search", search, Types.VARCHAR).addValue("limit", limit)
                        .addValue("offset", offset),
                (rs, i) -> person(rs));
    }

    public long countStudents(Scope scope, String search) {
        return count(RESULTS + PEOPLE + "select count(*) from people pe " + PERSON_JOINS + " where " + NAME_MATCHES,
                params(scope).addValue("search", search, Types.VARCHAR));
    }

    public List<CellRow> cells(Scope scope) {
        return jdbc.query(RESULTS + """
                select student_id, assessment_id, parameter_id, numeric_value, option_label, comment, grade from chosen
                """, params(scope), cellMapper());
    }

    public List<CellRow> cells(Scope scope, Collection<UUID> studentIds) {
        if (studentIds.isEmpty()) {
            return List.of();
        }
        return jdbc.query(RESULTS + """
                select student_id, assessment_id, parameter_id, numeric_value, option_label, comment, grade from chosen
                where student_id in (:studentIds)
                """, params(scope).addValue("studentIds", studentIds), cellMapper());
    }

    /** Count, average, lowest and highest of each parameter over the chosen group. */
    public List<Stat> parameterStats(Scope scope) {
        return jdbc.query(RESULTS + """
                select parameter_id, count(*) as assessed, round(avg(numeric_value), 3) as average,
                       min(numeric_value) as lowest, max(numeric_value) as highest, round(avg(grade), 1) as average_grade
                from chosen group by parameter_id
                """, params(scope), (rs, i) -> new Stat(uuid(rs, "parameter_id"), rs.getLong("assessed"),
                rs.getBigDecimal("average"), rs.getBigDecimal("lowest"), rs.getBigDecimal("highest"),
                rs.getBigDecimal("average_grade")));
    }

    // ---------------------------------------------------------------- leaderboards

    private static final String PARAMETER_RANKING = """
            , valued as (
              select r.*, coalesce(r.numeric_value, (select cast(o.sort_order as numeric) from assessment_parameter_option o
                       where o.parameter_id = r.parameter_id and o.label = r.option_label)) as strength
              from chosen r
              where r.parameter_id = :parameterId
            ),
            ranked as (
              select v.*, rank() over (order by case when v.better_when = 'LOWER' then -v.strength else v.strength end desc) as place
              from valued v
              where v.strength is not null
            )
            """;

    /** Best first; equal results share a place. A dropdown's options count as a scale in their listed order. */
    public List<Placing> parameterLeaderboard(Scope scope, UUID parameterId, int limit, long offset) {
        return jdbc.query(RESULTS + PARAMETER_RANKING + "select pe.place, pe.numeric_value, pe.option_label, pe.grade, "
                        + PERSON_COLUMNS + " from ranked pe " + PERSON_JOINS
                        + " order by pe.place, lower(concat_ws(' ', s.first_name, s.last_name)), s.student_no"
                        + " limit :limit offset :offset",
                params(scope).addValue("parameterId", parameterId, Types.OTHER).addValue("limit", limit)
                        .addValue("offset", offset),
                (rs, i) -> new Placing(rs.getLong("place"), person(rs), rs.getBigDecimal("numeric_value"),
                        rs.getString("option_label"), integer(rs, "grade")));
    }

    public long countParameterLeaderboard(Scope scope, UUID parameterId) {
        return count(RESULTS + PARAMETER_RANKING + "select count(*) from ranked",
                params(scope).addValue("parameterId", parameterId, Types.OTHER));
    }

    private static final String OVERALL = """
            , totals as (
              select student_id,
                     (array_agg(center_id order by assessed_on desc))[1] as center_id,
                     (array_agg(batch_id order by assessed_on desc))[1] as batch_id,
                     max(gender) as gender, max(age_years) as age_years, max(assessed_on) as assessed_on,
                     round(avg(percentile), 1) as score, count(*) as counted, round(avg(grade), 1) as average_grade
              from points group by student_id
            ),
            ranked as (
              select t.*, rank() over (order by t.score desc) as place from totals t
            )
            """;

    public List<Standing> overallLeaderboard(Scope scope, UUID testId, int limit, long offset) {
        return jdbc.query(RESULTS + POINTS + OVERALL + "select pe.place, pe.score, pe.counted, pe.average_grade, "
                        + PERSON_COLUMNS + " from ranked pe " + PERSON_JOINS
                        + " order by pe.place, pe.counted desc, lower(concat_ws(' ', s.first_name, s.last_name)), s.student_no"
                        + " limit :limit offset :offset",
                params(scope).addValue("testId", testId, Types.OTHER).addValue("limit", limit).addValue("offset", offset),
                (rs, i) -> new Standing(rs.getLong("place"), person(rs), rs.getBigDecimal("score"),
                        rs.getLong("counted"), rs.getBigDecimal("average_grade")));
    }

    public long countOverallLeaderboard(Scope scope, UUID testId) {
        return count(RESULTS + POINTS + OVERALL + "select count(*) from ranked",
                params(scope).addValue("testId", testId, Types.OTHER));
    }

    // ---------------------------------------------------------------- dashboard

    public long countAssessedStudents(Scope scope) {
        return count(RESULTS + "select count(distinct student_id) from chosen", params(scope));
    }

    public List<AreaGrade> gradesByArea(Scope scope) {
        return jdbc.query(RESULTS + """
                select area, count(distinct student_id) as students, round(avg(grade), 1) as average_grade
                from chosen where grade is not null group by area order by lower(area)
                """, params(scope), (rs, i) -> new AreaGrade(rs.getString("area"), rs.getLong("students"),
                rs.getBigDecimal("average_grade")));
    }

    /** Per class: active students, and how many of them have a result in the chosen period. */
    public List<ClassCount> coverageByClass(Scope scope) {
        return jdbc.query(RESULTS + """
                , seen as (select distinct student_id from chosen)
                select c.id, c.name, count(s.id) as active, count(seen.student_id) as assessed
                from center c
                join student s on s.center_id = c.id and s.status = 'ACTIVE'
                left join seen on seen.student_id = s.id
                where c.organization_id = :orgId
                  and (cast(:filterAll as boolean) or c.id in (:centerIds))
                group by c.id, c.name order by lower(c.name)
                """, params(scope), (rs, i) -> new ClassCount(uuid(rs, "id"), rs.getString("name"),
                rs.getLong("active"), rs.getLong("assessed")));
    }

    /** Score sheets completed in the period, and assessments whose every sheet is completed, the last one in it. */
    public Completed completed(Scope scope) {
        return jdbc.queryForObject("""
                with sheets as (
                  select assessment_id, status, assessed_on from assessment_batch
                  where organization_id = :orgId
                    and (cast(:filterAll as boolean) or center_id in (:centerIds))
                ),
                done as (
                  select assessment_id from sheets group by assessment_id
                  having bool_and(status = 'COMPLETED')
                     and (cast(:from as date) is null or max(assessed_on) >= cast(:from as date))
                     and (cast(:to as date) is null or max(assessed_on) <= cast(:to as date))
                )
                select (select count(*) from done) as assessments,
                       (select count(*) from sheets where status = 'COMPLETED'
                          and (cast(:from as date) is null or assessed_on >= cast(:from as date))
                          and (cast(:to as date) is null or assessed_on <= cast(:to as date))) as sheets
                """, params(scope), (rs, i) -> new Completed(rs.getLong("assessments"), rs.getLong("sheets")));
    }

    // ---------------------------------------------------------------- norms

    /** Per test: parameters that can be graded (numeric and ranked), and how many of them have bands. */
    public List<NormCount> normCounts(UUID orgId, Collection<UUID> testIds) {
        if (testIds.isEmpty()) {
            return List.of();
        }
        return jdbc.query("""
                        select p.test_id, count(*) as gradable,
                               count(*) filter (where exists (select 1 from assessment_norm n where n.parameter_id = p.id)) as with_norms
                        from assessment_parameter p
                        where p.organization_id = :orgId and p.test_id in (:testIds)
                          and p.score_type = 'NUMERIC' and p.better_when <> 'NOT_RANKED'
                        group by p.test_id
                        """,
                new MapSqlParameterSource().addValue("orgId", orgId, Types.OTHER).addValue("testIds", testIds),
                (rs, i) -> new NormCount(uuid(rs, "test_id"), rs.getLong("gradable"), rs.getLong("with_norms")));
    }

    // ---------------------------------------------------------------- internals

    private static MapSqlParameterSource params(Scope s) {
        return new MapSqlParameterSource()
                .addValue("orgId", s.orgId(), Types.OTHER)
                .addValue("assessmentId", s.assessmentId(), Types.OTHER)
                .addValue("filterAll", s.centers().all(), Types.BOOLEAN)
                .addValue("centerIds", s.centers().ids())
                .addValue("batchId", s.batchId(), Types.OTHER)
                .addValue("studentId", s.studentId(), Types.OTHER)
                .addValue("gender", s.gender() == null ? null : s.gender().name(), Types.VARCHAR)
                .addValue("ageFrom", s.ageBand() == null ? null : s.ageBand().from(), Types.INTEGER)
                .addValue("ageTo", s.ageBand() == null ? null : s.ageBand().to(), Types.INTEGER)
                .addValue("from", s.from(), Types.DATE)
                .addValue("to", s.to(), Types.DATE);
    }

    private long count(String sql, MapSqlParameterSource params) {
        Long n = jdbc.queryForObject(sql, params, Long.class);
        return n == null ? 0 : n;
    }

    private static RowMapper<CellRow> cellMapper() {
        return (rs, i) -> new CellRow(uuid(rs, "student_id"), uuid(rs, "assessment_id"), uuid(rs, "parameter_id"),
                rs.getBigDecimal("numeric_value"), rs.getString("option_label"), rs.getString("comment"),
                integer(rs, "grade"));
    }

    private static Person person(ResultSet rs) throws SQLException {
        String gender = rs.getString("gender");
        return new Person(uuid(rs, "student_id"), rs.getLong("student_no"), rs.getString("name"),
                rs.getString("center_name"), rs.getString("batch_name"),
                gender == null ? null : Gender.valueOf(gender), integer(rs, "age_years"),
                rs.getObject("assessed_on", LocalDate.class));
    }

    private static UUID uuid(ResultSet rs, String column) throws SQLException {
        return rs.getObject(column, UUID.class);
    }

    private static Integer integer(ResultSet rs, String column) throws SQLException {
        int value = rs.getInt(column);
        return rs.wasNull() ? null : value;
    }
}
