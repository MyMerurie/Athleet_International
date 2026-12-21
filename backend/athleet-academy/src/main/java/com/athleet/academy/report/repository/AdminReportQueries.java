package com.athleet.academy.report.repository;

import com.athleet.core.iam.service.CenterScope;
import com.athleet.academy.report.dto.AdminReportDtos.ClassOption;
import com.athleet.academy.report.dto.AdminReportDtos.Figure;
import com.athleet.academy.report.dto.AdminReportDtos.Named;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.sql.Types;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * The SQL behind the Reports page. Every statement is a constant with bound parameters and starts from one academy;
 * the caller passes the class it has already limited the user to.
 */
@Repository
public class AdminReportQueries {

    /** The bound values of one report run. Everything but the academy may be null. */
    /**
     * @param centers the classes the report covers: the viewer's classes narrowed to the class filter
     * @param own     the viewer's own classes (lesson plans and messages also show what reaches beyond them)
     */
    public record Query(UUID orgId, CenterScope centers, CenterScope own, UUID batchId, LocalDate from, LocalDate to,
                        OffsetDateTime fromTime, OffsetDateTime toTime, String search, String status, String tag,
                        String kitSize, String reason, String channel, String scope, UUID userId, UUID viewerId,
                        boolean allCenters, boolean students, boolean staff, String audience, String role,
                        Boolean loggedIn) {
    }

    /** One page of rows and how many there are in all. */
    public record Rows(List<List<String>> rows, long total) {
    }

    /** Totals for one side of the login report. */
    public record LoginTotals(String audience, long total, long loggedIn) {
    }

    /** Over all picked students and approved sessions: days with attendance, present and absent student-days. */
    public record AttendanceTotals(long students, long days, long present, long absent) {
    }

    // ---------------------------------------------------------------- shared pieces

    /** Students of the academy, narrowed by class, batch and the same search as the student list. */
    private static final String STUDENT_SCOPE = """
            s.organization_id = :orgId
            and (cast(:filterAll as boolean) or s.center_id in (:centerIds))
            and (cast(:batchId as uuid) is null or exists (
                  select 1 from student_batch x where x.student_id = s.id and x.batch_id = cast(:batchId as uuid)))
            and (cast(:search as varchar) is null
                 or lower(concat(s.first_name, ' ', coalesce(s.last_name, ''))) like :search
                 or lower(coalesce(s.email, '')) like :search
                 or coalesce(s.mobile, '') like :search
                 or cast(s.student_no as varchar) like :search)
            """;

    private static final String BATCH_NAMES = """
            (select string_agg(b.name, ', ' order by b.name) from student_batch sb join batch b on b.id = sb.batch_id
             where sb.student_id = s.id)""";

    // ---------------------------------------------------------------- deregistered students

    private static final String DEREGISTERED_FROM = """
             from student s
             join center c on c.id = s.center_id
             left join lateral (
               select h.actor_user_id from student_history h
               where h.student_id = s.id and h.event_type = 'DEREGISTERED' order by h.occurred_at desc limit 1) h on true
             left join app_user u on u.id = h.actor_user_id
             where """ + " " + STUDENT_SCOPE + """
             and s.status = 'DEREGISTERED'
             and (cast(:fromTime as timestamptz) is null or s.deregistered_at >= cast(:fromTime as timestamptz))
             and (cast(:toTime as timestamptz) is null or s.deregistered_at < cast(:toTime as timestamptz))
             and (cast(:reason as varchar) is null or lower(coalesce(s.deregistration_reason, '')) like :reason)
            """;

    private static final String DEREGISTERED_ROWS = """
            select s.student_no, concat_ws(' ', s.first_name, s.last_name) as name, s.gender, s.country_code, s.mobile,
                   c.name as class_name, """ + " " + BATCH_NAMES + """
             as batches, s.deregistered_at, s.deregistration_reason, nullif(concat_ws(' ', u.first_name, u.last_name), '') as by_name
            """ + DEREGISTERED_FROM + " order by s.deregistered_at desc nulls last, s.id limit :limit offset :offset";

    private static final String DEREGISTERED_COUNT = "select count(*)" + DEREGISTERED_FROM;

    // ---------------------------------------------------------------- kit sizes

    private static final String KIT_FROM = """
             from student s
             join center c on c.id = s.center_id
             where """ + " " + STUDENT_SCOPE + """
             and s.status = 'ACTIVE'
             and (cast(:kitSize as varchar) is null
                  or (cast(:kitSize as varchar) = 'NONE' and coalesce(trim(s.kit_size), '') = '')
                  or lower(s.kit_size) = lower(cast(:kitSize as varchar)))
            """;

    private static final String KIT_ROWS = """
            select s.student_no, concat_ws(' ', s.first_name, s.last_name) as name, s.gender, c.name as class_name,
            """ + " " + BATCH_NAMES + " as batches, nullif(trim(s.kit_size), '') as kit_size " + KIT_FROM
            + " order by name, s.id limit :limit offset :offset";

    private static final String KIT_COUNT = "select count(*)" + KIT_FROM;

    private static final String KIT_TOTALS = """
            select coalesce(nullif(trim(s.kit_size), ''), 'Not set') as label, count(*) as n
            from student s
            where """ + " " + STUDENT_SCOPE + """
            and s.status = 'ACTIVE'
            group by 1 order by (coalesce(nullif(trim(s.kit_size), ''), 'Not set') = 'Not set'), 1
            """;

    // ---------------------------------------------------------------- student tags

    private static final String TAGS_FROM = """
             from student s
             join center c on c.id = s.center_id
             where """ + " " + STUDENT_SCOPE + """
             and s.status = 'ACTIVE'
             and exists (select 1 from student_tag t where t.student_id = s.id
                         and (cast(:tag as varchar) is null or lower(t.tag) = lower(cast(:tag as varchar))))
            """;

    private static final String TAGS_ROWS = """
            select s.student_no, concat_ws(' ', s.first_name, s.last_name) as name, c.name as class_name,
            """ + " " + BATCH_NAMES + """
             as batches,
             (select string_agg(t.tag, ', ' order by lower(t.tag)) from student_tag t where t.student_id = s.id) as tags
            """ + TAGS_FROM + " order by name, s.id limit :limit offset :offset";

    private static final String TAGS_COUNT = "select count(*)" + TAGS_FROM;

    private static final String TAGS_TOTALS = """
            select min(t.tag) as label, count(distinct s.id) as n
            from student s join student_tag t on t.student_id = s.id
            where """ + " " + STUDENT_SCOPE + """
            and s.status = 'ACTIVE'
            group by lower(t.tag) order by count(distinct s.id) desc, lower(t.tag) limit 12
            """;

    // ---------------------------------------------------------------- batch allocation

    private static final String BATCH_FROM = """
             from batch b
             join center c on c.id = b.center_id
             left join lateral (
               select count(*) as students,
                      string_agg(concat_ws(' ', s.first_name, s.last_name), '; ' order by s.first_name, s.last_name) as roster
               from student_batch sb join student s on s.id = sb.student_id
               where sb.batch_id = b.id and s.status = 'ACTIVE') r on true
             where b.organization_id = :orgId
             and (cast(:filterAll as boolean) or b.center_id in (:centerIds))
             and (cast(:status as varchar) is null or b.status = cast(:status as varchar))
             and (cast(:search as varchar) is null or lower(b.name) like :search or lower(c.name) like :search)
            """;

    private static final String BATCH_ROWS = """
            select c.name as class_name, b.name as batch_name, b.status,
              (select string_agg(initcap(left(bs.day_of_week, 3)) || ' ' || to_char(bs.start_time, 'HH24:MI') || '-'
                                 || to_char(bs.end_time, 'HH24:MI'), ', '
                                 order by array_position(cast(array['MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY','SATURDAY','SUNDAY'] as varchar[]), bs.day_of_week))
                 from batch_schedule bs where bs.batch_id = b.id) as timing,
              (select string_agg(concat_ws(' ', u.first_name, u.last_name), ', ' order by u.first_name, u.last_name)
                 from batch_coach bc join app_user u on u.id = bc.user_id where bc.batch_id = b.id) as coaches,
              b.capacity, r.students, greatest(b.capacity - r.students, 0) as free, r.roster
            """ + BATCH_FROM + " order by c.name, b.name, b.id limit :limit offset :offset";

    private static final String BATCH_COUNT = "select count(*)" + BATCH_FROM;

    private static final String BATCH_TOTALS = """
            select count(*) as batches, coalesce(sum(r.students), 0) as students, coalesce(sum(b.capacity), 0) as capacity
            """ + BATCH_FROM;

    // ---------------------------------------------------------------- communication history

    /** Without Staff: View (a Coach), only the messages the viewer sent. */
    private static final String COMMUNICATION_FROM = """
             from message_campaign m
             where m.organization_id = :orgId
             and (cast(:staff as boolean) or m.sender_user_id = :viewerId)
             and (cast(:allCenters as boolean) or m.sender_user_id = :viewerId
                  or (m.recipient_scope = 'CENTER' and m.target_id in (:ownCenterIds))
                  or (m.recipient_scope = 'BATCH' and m.target_id in (
                        select b.id from batch b where b.organization_id = :orgId and b.center_id in (:ownCenterIds))))
             and (cast(:channel as varchar) is null or m.channel = cast(:channel as varchar))
             and (cast(:scope as varchar) is null or m.recipient_scope = cast(:scope as varchar))
             and (cast(:fromTime as timestamptz) is null or m.sent_at >= cast(:fromTime as timestamptz))
             and (cast(:toTime as timestamptz) is null or m.sent_at < cast(:toTime as timestamptz))
             and (cast(:search as varchar) is null or lower(coalesce(m.subject, '')) like :search
                  or lower(m.target_label) like :search or lower(m.sender_name) like :search)
            """;

    private static final String COMMUNICATION_ROWS = """
            select m.sent_at, m.channel, m.recipient_scope, m.target_label, m.subject, m.recipient_count,
              (select count(*) from message_recipient x where x.campaign_id = m.id and x.delivery_status = 'FAILED') as failed,
              (select count(*) from message_recipient x where x.campaign_id = m.id and x.read_at is not null) as seen,
              m.sender_name, m.status
            """ + COMMUNICATION_FROM + " order by m.sent_at desc, m.id limit :limit offset :offset";

    private static final String COMMUNICATION_COUNT = "select count(*)" + COMMUNICATION_FROM;

    private static final String COMMUNICATION_TOTALS = """
            select count(*) as messages, coalesce(sum(m.recipient_count), 0) as recipients
            """ + COMMUNICATION_FROM;

    // ---------------------------------------------------------------- staff in / out

    private static final String IN_OUT_FROM = """
             from staff_attendance a
             join app_user u on u.id = a.user_id
             left join center c on c.id = a.center_id
             left join batch b on b.id = a.batch_id
             left join membership mb on mb.user_id = a.user_id and mb.organization_id = a.organization_id
             left join role r on r.id = mb.role_id
             where a.organization_id = :orgId
             and (cast(:filterAll as boolean) or a.center_id in (:centerIds))
             and (cast(:userId as uuid) is null or a.user_id = cast(:userId as uuid))
             and (cast(:from as date) is null or a.work_date >= cast(:from as date))
             and (cast(:to as date) is null or a.work_date <= cast(:to as date))
             and (cast(:status as varchar) is null
                  or (cast(:status as varchar) = 'IN' and a.out_at is null)
                  or (cast(:status as varchar) = 'OUT' and a.out_at is not null))
             and (cast(:search as varchar) is null or lower(concat(u.first_name, ' ', coalesce(u.last_name, ''))) like :search)
            """;

    private static final String IN_OUT_ROWS = """
            select a.work_date, concat_ws(' ', u.first_name, u.last_name) as name, r.name as role_name, c.name as class_name,
              b.name as batch_name, a.in_at, a.out_at,
              cast(floor(extract(epoch from (a.out_at - a.in_at)) / 60) as bigint) as minutes, a.source,
              case when a.in_outside_geofence is null and a.out_outside_geofence is null then null
                   when coalesce(a.in_outside_geofence, false) or coalesce(a.out_outside_geofence, false) then 'Yes'
                   else 'No' end as outside
            """ + IN_OUT_FROM + " order by a.work_date desc, a.in_at desc, a.id limit :limit offset :offset";

    private static final String IN_OUT_COUNT = "select count(*)" + IN_OUT_FROM;

    private static final String IN_OUT_TOTALS = """
            select count(*) as entries, count(distinct a.user_id) as people, count(*) filter (where a.out_at is null) as open
            """ + IN_OUT_FROM;

    // ---------------------------------------------------------------- activity status (lesson plans)

    private static final String ACTIVITY_FROM = """
             from lesson_plan p
             left join center c on c.id = p.center_id
             left join batch b on b.id = p.batch_id
             join app_user u on u.id = p.created_by_user_id
             left join lateral (
               select count(*) as drills, coalesce(sum(i.duration_minutes), 0) as minutes
               from lesson_plan_item i where i.plan_id = p.id) t on true
             where p.organization_id = :orgId
             and (cast(:allCenters as boolean) or p.center_id in (:ownCenterIds)
                  or (p.center_id is null and p.status = 'PUBLISHED'))
             and (cast(:filterAll as boolean) or p.center_id in (:centerIds))
             and (cast(:batchId as uuid) is null or p.batch_id = cast(:batchId as uuid))
             and (cast(:status as varchar) is null or p.status = cast(:status as varchar))
             and (cast(:from as date) is null or p.plan_date >= cast(:from as date))
             and (cast(:to as date) is null or p.plan_date <= cast(:to as date))
             and (cast(:search as varchar) is null or lower(p.name) like :search)
            """;

    private static final String ACTIVITY_ROWS = """
            select p.name, coalesce(c.name, 'All classes') as class_name, b.name as batch_name, p.plan_date, p.status,
              t.drills, t.minutes, concat_ws(' ', u.first_name, u.last_name) as author
            """ + ACTIVITY_FROM + " order by p.plan_date desc nulls last, p.name, p.id limit :limit offset :offset";

    private static final String ACTIVITY_COUNT = "select count(*)" + ACTIVITY_FROM;

    private static final String ACTIVITY_TOTALS = """
            select count(*) as plans, count(*) filter (where p.status = 'PUBLISHED') as published,
              count(*) filter (where p.status = 'DRAFT') as drafts, coalesce(sum(t.minutes), 0) as minutes
            """ + ACTIVITY_FROM;

    // ---------------------------------------------------------------- sign-in status

    /** Active students and active staff, one row each. A student without a sign-in account has never logged in. */
    private static final String PEOPLE = """
            with people as (
              select 'STUDENT' as audience, s.id, concat_ws(' ', s.first_name, s.last_name) as name, s.gender,
                     coalesce(s.email, u.email) as email, s.country_code, s.mobile, 'Student' as role_name, u.last_login_at
              from student s left join app_user u on u.id = s.user_id
              where cast(:students as boolean) and s.organization_id = :orgId and s.status = 'ACTIVE'
                and (cast(:filterAll as boolean) or s.center_id in (:centerIds))
              union all
              select 'STAFF', mb.id, concat_ws(' ', u.first_name, u.last_name), cast(null as varchar),
                     u.email, u.country_code, u.mobile, r.name, u.last_login_at
              from membership mb join app_user u on u.id = mb.user_id join role r on r.id = mb.role_id
              where cast(:staff as boolean) and mb.organization_id = :orgId and mb.status = 'ACTIVE' and r.role_type <> 'STUDENT'
                and (cast(:filterAll as boolean) or mb.center_id in (:centerIds)
                     or exists (select 1 from membership_center mc where mc.membership_id = mb.id and mc.center_id in (:centerIds)))
            )
            """;

    private static final String LOGIN_FILTER = """
             from people q
             where (cast(:audience as varchar) is null or q.audience = cast(:audience as varchar))
             and (cast(:role as varchar) is null or lower(q.role_name) = lower(cast(:role as varchar)))
             and (cast(:loggedIn as boolean) is null or (q.last_login_at is not null) = cast(:loggedIn as boolean))
             and (cast(:search as varchar) is null or lower(q.name) like :search
                  or lower(coalesce(q.email, '')) like :search or coalesce(q.mobile, '') like :search)
            """;

    private static final String LOGIN_ROWS = PEOPLE
            + "select q.name, q.gender, q.email, q.country_code, q.mobile, q.role_name, q.last_login_at" + LOGIN_FILTER
            + " order by q.name, q.id limit :limit offset :offset";

    private static final String LOGIN_COUNT = PEOPLE + "select count(*)" + LOGIN_FILTER;

    private static final String LOGIN_TOTALS = PEOPLE
            + "select q.audience, count(*) as total, count(q.last_login_at) as logged_in from people q group by q.audience";

    // ---------------------------------------------------------------- attendance totals

    private static final String ATTENDANCE_TOTALS = """
            with picked as (
              select s.id from student s where """ + " " + STUDENT_SCOPE + """
              and s.status = cast(:status as varchar)
            ), marked as (
              select m.student_id, a.session_date, bool_or(m.status = 'PRESENT') as present
              from attendance_mark m
              join attendance_session a on a.id = m.session_id
              join picked p on p.id = m.student_id
              where a.organization_id = :orgId and a.status <> 'REJECTED' and m.status is not null
                and a.session_date between cast(:from as date) and cast(:to as date)
              group by m.student_id, a.session_date
            )
            select (select count(*) from picked) as students, count(distinct session_date) as days,
                   count(*) filter (where present) as present, count(*) filter (where not present) as absent
            from marked
            """;

    // ---------------------------------------------------------------- filter choices

    private static final String CLASS_OPTIONS = """
            select c.id as class_id, c.name as class_name, b.id as batch_id, b.name as batch_name
            from center c left join batch b on b.center_id = c.id
            where c.organization_id = :orgId and (cast(:filterAll as boolean) or c.id in (:centerIds))
            order by c.name, c.id, b.name
            """;

    private static final String TAG_OPTIONS = """
            select min(t.tag) from student_tag t join student s on s.id = t.student_id
            where s.organization_id = :orgId and (cast(:filterAll as boolean) or s.center_id in (:centerIds))
            group by lower(t.tag) order by lower(t.tag) limit 500
            """;

    private static final String KIT_OPTIONS = """
            select distinct trim(s.kit_size) from student s
            where s.organization_id = :orgId and coalesce(trim(s.kit_size), '') <> ''
            and (cast(:filterAll as boolean) or s.center_id in (:centerIds))
            order by 1 limit 100
            """;

    private static final String ROLE_OPTIONS = """
            select r.name from role r where r.organization_id = :orgId and r.role_type <> 'STUDENT' order by r.name limit 100
            """;

    private static final String STAFF_OPTIONS = """
            select u.id, concat_ws(' ', u.first_name, u.last_name) as name from app_user u
            where exists (select 1 from staff_attendance a where a.user_id = u.id and a.organization_id = :orgId
                          and (cast(:filterAll as boolean) or a.center_id in (:centerIds)))
            order by name, u.id limit 500
            """;

    private final NamedParameterJdbcTemplate jdbc;

    public AdminReportQueries(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    // ---------------------------------------------------------------- reports

    public Rows deregistered(Query q, int limit, long offset) {
        return rows(DEREGISTERED_ROWS, DEREGISTERED_COUNT, q, limit, offset, (rs, n) -> row(
                studentNo(rs), rs.getString("name"), title(rs.getString("gender")), mobile(rs), rs.getString("class_name"),
                rs.getString("batches"), instant(rs, "deregistered_at"), rs.getString("deregistration_reason"),
                rs.getString("by_name")));
    }

    public Rows kitSizes(Query q, int limit, long offset) {
        return rows(KIT_ROWS, KIT_COUNT, q, limit, offset, (rs, n) -> row(
                studentNo(rs), rs.getString("name"), title(rs.getString("gender")), rs.getString("class_name"),
                rs.getString("batches"), rs.getString("kit_size")));
    }

    public List<Figure> kitTotals(Query q) {
        return jdbc.query(KIT_TOTALS, params(q), (rs, n) -> new Figure(rs.getString("label"), rs.getLong("n")));
    }

    public Rows tags(Query q, int limit, long offset) {
        return rows(TAGS_ROWS, TAGS_COUNT, q, limit, offset, (rs, n) -> row(
                studentNo(rs), rs.getString("name"), rs.getString("class_name"), rs.getString("batches"), rs.getString("tags")));
    }

    public List<Figure> tagTotals(Query q) {
        return jdbc.query(TAGS_TOTALS, params(q), (rs, n) -> new Figure(rs.getString("label"), rs.getLong("n")));
    }

    public Rows batches(Query q, int limit, long offset) {
        return rows(BATCH_ROWS, BATCH_COUNT, q, limit, offset, (rs, n) -> row(
                rs.getString("class_name"), rs.getString("batch_name"), title(rs.getString("status")), rs.getString("timing"),
                rs.getString("coaches"), rs.getString("capacity"), rs.getString("students"), rs.getString("free"),
                rs.getString("roster")));
    }

    public List<Figure> batchTotals(Query q) {
        return jdbc.queryForObject(BATCH_TOTALS, params(q), (rs, n) -> List.of(
                new Figure("Batches", rs.getLong("batches")), new Figure("Students enrolled", rs.getLong("students")),
                new Figure("Total capacity", rs.getLong("capacity"))));
    }

    public Rows communications(Query q, int limit, long offset) {
        return rows(COMMUNICATION_ROWS, COMMUNICATION_COUNT, q, limit, offset, (rs, n) -> row(
                instant(rs, "sent_at"), "SMS".equals(rs.getString("channel")) ? "SMS" : title(rs.getString("channel")),
                scopeLabel(rs.getString("recipient_scope")), rs.getString("target_label"), rs.getString("subject"),
                rs.getString("recipient_count"), rs.getString("failed"), rs.getString("seen"), rs.getString("sender_name"),
                title(rs.getString("status"))));
    }

    public List<Figure> communicationTotals(Query q) {
        return jdbc.queryForObject(COMMUNICATION_TOTALS, params(q), (rs, n) -> List.of(
                new Figure("Messages", rs.getLong("messages")), new Figure("Recipients", rs.getLong("recipients"))));
    }

    public Rows inOut(Query q, int limit, long offset) {
        return rows(IN_OUT_ROWS, IN_OUT_COUNT, q, limit, offset, (rs, n) -> {
            long minutes = rs.getLong("minutes");
            String duration = rs.wasNull() ? null : minutes / 60 + "h " + minutes % 60 + "m";
            return row(date(rs, "work_date"), rs.getString("name"), rs.getString("role_name"), rs.getString("class_name"),
                    rs.getString("batch_name"), instant(rs, "in_at"), instant(rs, "out_at"), duration,
                    title(rs.getString("source")), rs.getString("outside"));
        });
    }

    public List<Figure> inOutTotals(Query q) {
        return jdbc.queryForObject(IN_OUT_TOTALS, params(q), (rs, n) -> List.of(
                new Figure("Entries", rs.getLong("entries")), new Figure("Staff", rs.getLong("people")),
                new Figure("Not punched out", rs.getLong("open"))));
    }

    public Rows activities(Query q, int limit, long offset) {
        return rows(ACTIVITY_ROWS, ACTIVITY_COUNT, q, limit, offset, (rs, n) -> row(
                rs.getString("name"), rs.getString("class_name"), rs.getString("batch_name"), date(rs, "plan_date"),
                title(rs.getString("status")), rs.getString("drills"), rs.getString("minutes"), rs.getString("author")));
    }

    public List<Figure> activityTotals(Query q) {
        return jdbc.queryForObject(ACTIVITY_TOTALS, params(q), (rs, n) -> List.of(
                new Figure("Lesson plans", rs.getLong("plans")), new Figure("Published", rs.getLong("published")),
                new Figure("Drafts", rs.getLong("drafts")), new Figure("Planned minutes", rs.getLong("minutes"))));
    }

    public Rows logins(Query q, int limit, long offset) {
        return rows(LOGIN_ROWS, LOGIN_COUNT, q, limit, offset, (rs, n) -> {
            String last = instant(rs, "last_login_at");
            return row(rs.getString("name"), title(rs.getString("gender")), rs.getString("email"), mobile(rs),
                    rs.getString("role_name"), last == null ? "No" : "Yes", last);
        });
    }

    public List<LoginTotals> loginTotals(Query q) {
        return jdbc.query(LOGIN_TOTALS, params(q),
                (rs, n) -> new LoginTotals(rs.getString("audience"), rs.getLong("total"), rs.getLong("logged_in")));
    }

    public AttendanceTotals attendanceTotals(Query q) {
        return jdbc.queryForObject(ATTENDANCE_TOTALS, params(q), (rs, n) -> new AttendanceTotals(
                rs.getLong("students"), rs.getLong("days"), rs.getLong("present"), rs.getLong("absent")));
    }

    // ---------------------------------------------------------------- filter choices

    public List<ClassOption> classOptions(UUID orgId, CenterScope centers) {
        Map<UUID, ClassOption> classes = new LinkedHashMap<>();
        jdbc.query(CLASS_OPTIONS, scope(orgId, centers), rs -> {
            UUID id = rs.getObject("class_id", UUID.class);
            String name = rs.getString("class_name");
            ClassOption option = classes.computeIfAbsent(id, k -> new ClassOption(k, name, new ArrayList<>()));
            UUID batchId = rs.getObject("batch_id", UUID.class);
            if (batchId != null) {
                option.batches().add(new Named(batchId, rs.getString("batch_name")));
            }
        });
        return List.copyOf(classes.values());
    }

    public List<String> tagOptions(UUID orgId, CenterScope centers) {
        return jdbc.queryForList(TAG_OPTIONS, scope(orgId, centers), String.class);
    }

    public List<String> kitSizeOptions(UUID orgId, CenterScope centers) {
        return jdbc.queryForList(KIT_OPTIONS, scope(orgId, centers), String.class);
    }

    public List<String> roleOptions(UUID orgId) {
        return jdbc.queryForList(ROLE_OPTIONS, scope(orgId, CenterScope.everyCenter()), String.class);
    }

    public List<Named> staffOptions(UUID orgId, CenterScope centers) {
        return jdbc.query(STAFF_OPTIONS, scope(orgId, centers),
                (rs, n) -> new Named(rs.getObject("id", UUID.class), rs.getString("name")));
    }

    // ---------------------------------------------------------------- helpers

    private Rows rows(String select, String count, Query q, int limit, long offset, RowMapper<List<String>> mapper) {
        MapSqlParameterSource p = params(q);
        Long total = jdbc.queryForObject(count, p, Long.class);
        p.addValue("limit", limit).addValue("offset", offset);
        return new Rows(jdbc.query(select, p, mapper), total == null ? 0 : total);
    }

    private static MapSqlParameterSource scope(UUID orgId, CenterScope centers) {
        return new MapSqlParameterSource().addValue("orgId", orgId, Types.OTHER)
                .addValue("filterAll", centers.all(), Types.BOOLEAN)
                .addValue("centerIds", centers.ids());
    }

    private static MapSqlParameterSource params(Query q) {
        return scope(q.orgId(), q.centers())
                .addValue("ownCenterIds", q.own().ids())
                .addValue("batchId", q.batchId(), Types.OTHER)
                .addValue("from", q.from(), Types.DATE)
                .addValue("to", q.to(), Types.DATE)
                .addValue("fromTime", utc(q.fromTime()), Types.TIMESTAMP_WITH_TIMEZONE)
                .addValue("toTime", utc(q.toTime()), Types.TIMESTAMP_WITH_TIMEZONE)
                .addValue("search", q.search(), Types.VARCHAR)
                .addValue("status", q.status(), Types.VARCHAR)
                .addValue("tag", q.tag(), Types.VARCHAR)
                .addValue("kitSize", q.kitSize(), Types.VARCHAR)
                .addValue("reason", q.reason(), Types.VARCHAR)
                .addValue("channel", q.channel(), Types.VARCHAR)
                .addValue("scope", q.scope(), Types.VARCHAR)
                .addValue("userId", q.userId(), Types.OTHER)
                .addValue("viewerId", q.viewerId(), Types.OTHER)
                .addValue("allCenters", q.allCenters(), Types.BOOLEAN)
                .addValue("students", q.students(), Types.BOOLEAN)
                .addValue("staff", q.staff(), Types.BOOLEAN)
                .addValue("audience", q.audience(), Types.VARCHAR)
                .addValue("role", q.role(), Types.VARCHAR)
                .addValue("loggedIn", q.loggedIn(), Types.BOOLEAN);
    }

    private static OffsetDateTime utc(OffsetDateTime t) {
        return t == null ? null : t.withOffsetSameInstant(ZoneOffset.UTC);
    }

    private static List<String> row(String... values) {
        return Arrays.asList(values);
    }

    private static String studentNo(ResultSet rs) throws SQLException {
        return "#" + rs.getLong("student_no");
    }

    private static String mobile(ResultSet rs) throws SQLException {
        String mobile = rs.getString("mobile");
        if (mobile == null || mobile.isBlank()) return null;
        String code = rs.getString("country_code");
        // Bracketed, so that a spreadsheet neither runs the "+" as a formula nor turns the number into a figure.
        return code == null || code.isBlank() ? mobile : "(" + code + ") " + mobile;
    }

    private static String instant(ResultSet rs, String column) throws SQLException {
        Timestamp t = rs.getTimestamp(column);
        return t == null ? null : t.toInstant().toString();
    }

    private static String date(ResultSet rs, String column) throws SQLException {
        LocalDate d = rs.getObject(column, LocalDate.class);
        return d == null ? null : d.toString();
    }

    /** "STUDENT_APP" becomes "Student app". */
    private static String title(String code) {
        if (code == null || code.isEmpty()) return null;
        String words = code.replace('_', ' ').toLowerCase(java.util.Locale.ROOT);
        return Character.toUpperCase(words.charAt(0)) + words.substring(1);
    }

    private static String scopeLabel(String scope) {
        return switch (scope) {
            case "ACADEMY" -> "Academy";
            case "CENTER" -> "Class";
            case "BATCH" -> "Batch";
            default -> "Individual";
        };
    }
}
