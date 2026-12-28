package com.greenhouse.backend.sales.auction.repository;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.greenhouse.backend.common.exception.NotFoundException;
import com.greenhouse.backend.sales.auction.domain.CollectedAuctionRow;
import com.greenhouse.backend.sales.auction.domain.matching.AutomaticReviewReason;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class CollectedAuctionResultRepository {

  private static final String CURRENT =
      """
      WITH current_rows AS (
        SELECT r.id, r.auction_date, r.market, r.auction_number, r.confirmed_observation_id,
               r.auction_house_id, r.link_revision, r.auto_match_excluded,
               source.id AS observation_id, source.document_id, source.source_version,
               source.page_number, source.row_number, source.original_path, source.raw,
               (r.auction_date IS DISTINCT FROM CAST(source.raw ->> 'auctionDate' AS date)
                OR r.market IS DISTINCT FROM source.raw ->> 'market'
                OR r.auction_number IS DISTINCT FROM source.raw ->> 'auctionNumber') AS identity_changed,
               CASE
                 WHEN r.confirmed_observation_id IS NOT NULL AND source.fingerprint <> confirmed.fingerprint
                   THEN 'CORRECTION_REQUIRED'
                 WHEN r.confirmed_observation_id IS NOT NULL THEN 'CONFIRMED'
                 WHEN (source.raw ->> 'needsReview')::boolean OR EXISTS (
                   SELECT 1 FROM auction_collected_observations history
                   WHERE history.result_id = r.id AND history.fingerprint <> source.fingerprint
                 ) THEN 'REVIEW_REQUIRED'
                 ELSE 'MATCH_PENDING'
               END AS status,
               CASE WHEN r.confirmed_observation_id IS NULL
                      AND (r.automatic_match_review ->> 'observationId')::bigint = source.id
                      AND (r.automatic_match_review ->> 'rulesVersion')::bigint =
                          (SELECT max(version) FROM auction_matching_rules)
                      AND (r.automatic_match_review ->> 'correctionId')::bigint IS NOT DISTINCT FROM (
                          SELECT max(id) FROM auction_collected_corrections WHERE observation_id = source.id
                      )
                    THEN NULLIF((r.automatic_match_review -> 'reasons') - 'INHERITED_MEMO', '[]'::jsonb)
               END AS automatic_review_reasons,
               -- Display only: the printed variety cell (e.g. 양재 `CA15/03`). Matching reads it
               -- separately in matchingRows, so this column never feeds fingerprints or rules.
               CASE WHEN jsonb_exists(source.original_row, 'table') THEN (
                      SELECT CASE WHEN count(*) = 1 THEN
                               min(cell ->> 'raw') FILTER (WHERE cell ->> 'state' = 'value')
                             END
                      FROM jsonb_array_elements(coalesce(source.original_row -> 'columns', '[]'::jsonb))
                           WITH ORDINALITY AS raw_column(definition, column_number)
                      CROSS JOIN LATERAL (
                        SELECT source.original_row -> 'cells'
                               -> CAST(raw_column.column_number - 1 AS integer) AS cell
                      ) reading
                      WHERE raw_column.definition ->> 'field' = 'variety'
                         OR regexp_replace(raw_column.definition ->> 'label', '[[:space:]]+', '', 'g')
                            IN ('품종','품종명'))
                    ELSE NULLIF(source.original_row ->> 'variety', '') END AS printed_variety
          FROM auction_collected_results r
          CROSS JOIN LATERAL (
            SELECT * FROM auction_collected_observations o WHERE o.result_id = r.id
            ORDER BY o.observed_at DESC, o.id DESC LIMIT 1
          ) source
          LEFT JOIN auction_collected_observations confirmed ON confirmed.id = r.confirmed_observation_id
      )
      """;

  private static final String LISTED =
      CURRENT
          + """
      , listed_rows AS (
        SELECT c.*, CASE WHEN automatic_review_reasons IS NOT NULL THEN 'REVIEW_REQUIRED'
                         ELSE status END AS listed_status
        FROM current_rows c
      )
      """;

  private final JdbcClient jdbc;
  private final ObjectMapper mapper =
      new ObjectMapper()
          .findAndRegisterModules()
          .disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);

  public CollectedAuctionResultRepository(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  public record Source(
      String documentId, String path, int version, int page, int row, Instant observedAt) {}

  public record Group(
      LocalDate auctionDate,
      Long auctionHouseId,
      long resultCount,
      long pendingCount,
      long reviewCount,
      long confirmedCount,
      Long totalSaleAmount) {}

  public record Current(
      long id,
      long observationId,
      Long confirmedObservationId,
      String documentId,
      String path,
      int version,
      int page,
      int row,
      CollectedAuctionRow raw,
      String status,
      boolean identityChanged,
      List<AutomaticReviewReason> automaticReviewReasons,
      String printedVariety,
      Long auctionHouseId,
      long linkRevision,
      boolean autoMatchExcluded) {}

  public record Allocation(long lotId, long lineId, int quantity) {}

  public record WorkspaceRow(Current current, Long correctionId, CollectedAuctionRow values) {}

  public record WorkspaceConnection(long collectedResultId, long lotId, int quantity) {}

  public record DatedWorkspaceConnection(
      long resultId,
      long lotId,
      long shipmentId,
      LocalDate shipmentDate,
      LocalDate auctionDate,
      String auctionNumber,
      int quantity) {}

  public List<DatedWorkspaceConnection> workspaceRelations(List<Long> ids, boolean shipments) {
    if (ids.isEmpty()) return List.of();
    return jdbc.sql(
            """
            SELECT a.result_id, a.lot_id, s.id, s.shipment_date,
                   r.auction_date, r.auction_number, a.quantity
            FROM auction_collected_allocations a
            JOIN auction_collected_results r ON r.id = a.result_id
            JOIN auction_shipment_lots l ON l.id = a.lot_id
            JOIN auction_shipments s ON s.id = l.shipment_id
            WHERE %s IN (:ids) ORDER BY a.result_id, a.lot_id
            """
                .formatted(shipments ? "a.lot_id" : "a.result_id"))
        .param("ids", ids)
        .query(
            (rs, index) ->
                new DatedWorkspaceConnection(
                    rs.getLong(1),
                    rs.getLong(2),
                    rs.getLong(3),
                    rs.getObject(4, LocalDate.class),
                    rs.getObject(5, LocalDate.class),
                    rs.getString(6),
                    rs.getInt(7)))
        .list();
  }

  // One matching group per auction date and market, regardless of the house's numbering scheme.
  private static final String RESULT_GROUP_KEY = "CAST(auction_date AS text) || '/'";

  public List<String> workspaceGroupKeys(
      long marketId,
      String anchor,
      boolean shipments,
      boolean previous,
      boolean inclusive,
      int limit) {
    String source =
        shipments
            ? """
          SELECT CAST(s.shipment_date AS text) || '/' || lpad(CAST(s.id AS text), 19, '0') AS key
          FROM auction_shipments s WHERE s.auction_house_id = :marketId
            AND EXISTS (SELECT 1 FROM auction_shipment_lots l WHERE l.shipment_id = s.id)
          """
            : """
          SELECT DISTINCT %s AS key FROM auction_collected_results
          WHERE auction_house_id = :marketId AND auction_date IS NOT NULL
          """
                .formatted(RESULT_GROUP_KEY);
    String comparison = previous ? "<" : inclusive ? ">=" : ">";
    var query =
        jdbc.sql(
                """
        SELECT key FROM (%s) groups WHERE key COLLATE "C" %s :anchor
        ORDER BY key COLLATE "C" %s LIMIT :limit
        """
                    .formatted(source, comparison, previous ? "DESC" : "ASC"))
            .param("anchor", anchor)
            .param("limit", limit);
    return query.param("marketId", marketId).query(String.class).list();
  }

  public List<WorkspaceRow> workspaceRowsForGroups(
      long auctionHouseId, List<String> groups, int limit) {
    if (groups.isEmpty()) return List.of();
    return workspaceRowsQuery(
            "c.auction_house_id = :house AND ("
                + RESULT_GROUP_KEY.replace("auction_date", "c.auction_date")
                + ") IN (:groups)")
        .param("house", auctionHouseId)
        .param("groups", groups)
        .param("limit", limit)
        .query(this::workspaceRow)
        .list();
  }

  public List<WorkspaceRow> workspaceRows(
      long auctionHouseId, LocalDate from, LocalDate to, int limit) {
    return workspaceRowsQuery(
            "c.auction_house_id = :house AND c.auction_date BETWEEN :from AND :to")
        .param("house", auctionHouseId)
        .param("from", from)
        .param("to", to)
        .param("limit", limit)
        .query(this::workspaceRow)
        .list();
  }

  public List<WorkspaceRow> workspaceRowsByIds(List<Long> ids) {
    if (ids.isEmpty()) return List.of();
    return workspaceRowsQuery("c.id IN (:ids)")
        .param("ids", ids)
        .param("limit", ids.size())
        .query(this::workspaceRow)
        .list();
  }

  private JdbcClient.StatementSpec workspaceRowsQuery(String predicate) {
    return jdbc.sql(
        CURRENT
            + """
        SELECT c.*, correction.id AS correction_id,
               COALESCE(r.confirmation -> 'values', correction.corrected)::text AS effective
        FROM current_rows c JOIN auction_collected_results r ON r.id = c.id
        LEFT JOIN LATERAL (
          SELECT id, corrected FROM auction_collected_corrections WHERE observation_id = c.observation_id
          ORDER BY id DESC LIMIT 1
        ) correction ON true
        WHERE %s
        ORDER BY c.auction_date, c.document_id, c.page_number, c.row_number, c.id LIMIT :limit
        """
                .formatted(predicate));
  }

  private WorkspaceRow workspaceRow(ResultSet rs, int index) throws SQLException {
    var current = read(rs, "status");
    var effective = rs.getString("effective");
    return new WorkspaceRow(
        current,
        rs.getObject("correction_id", Long.class),
        effective == null ? current.raw() : decode(effective));
  }

  public List<WorkspaceConnection> workspaceConnections(List<Long> resultIds) {
    if (resultIds.isEmpty()) return List.of();
    return jdbc.sql(
            """
        SELECT result_id, lot_id, quantity FROM auction_collected_allocations
        WHERE result_id IN (:ids) ORDER BY result_id, lot_id
        """)
        .param("ids", resultIds)
        .query((rs, index) -> new WorkspaceConnection(rs.getLong(1), rs.getLong(2), rs.getInt(3)))
        .list();
  }

  /** The auction house already linked to earlier observations of the same fax document. */
  public Optional<Long> documentHouse(String documentId) {
    var houses =
        jdbc.sql(
                """
        SELECT DISTINCT r.auction_house_id FROM auction_collected_observations o
        JOIN auction_collected_results r ON r.id = o.result_id
        WHERE o.document_id = :document AND r.auction_house_id IS NOT NULL
        """)
            .param("document", documentId)
            .query(Long.class)
            .list();
    return houses.size() == 1 ? Optional.of(houses.getFirst()) : Optional.empty();
  }

  /**
   * Stores one observed row and reports whether it created a new result. Rows already observed at
   * this document version, later versions of a known row and rows merged into an existing result
   * are not new.
   */
  public boolean importRow(
      String key, Source source, long auctionHouseId, CollectedAuctionRow row, JsonNode original) {
    if (jdbc.sql(
            """
        SELECT 1 FROM auction_collected_observations WHERE document_id = :document
            AND source_version = :version AND page_number = :page AND row_number = :row
        """)
        .param("document", source.documentId())
        .param("version", source.version())
        .param("page", source.page())
        .param("row", source.row())
        .query(Integer.class)
        .optional()
        .isPresent()) return false;

    var samePosition =
        jdbc.sql(
                """
        SELECT r.identity_key FROM auction_collected_observations o
        JOIN auction_collected_results r ON r.id = o.result_id
        WHERE o.document_id = :document AND o.page_number = :page AND o.row_number = :row
        ORDER BY o.source_version DESC LIMIT 1
        """)
            .param("document", source.documentId())
            .param("page", source.page())
            .param("row", source.row())
            .query(String.class)
            .optional();
    if (samePosition.isPresent() && !samePosition.get().equals(key)) {
      if (samePosition.get().startsWith("source:") && row.hasBusinessIdentity()) {
        jdbc.sql(
                """
            UPDATE auction_collected_results r SET identity_key = :key, auction_date = :date,
                market = :market, auction_number = :number,
                auction_house_id = COALESCE(r.auction_house_id, :house)
            WHERE identity_key = :old AND NOT EXISTS (
                SELECT 1 FROM auction_collected_results WHERE identity_key = :key)
            """)
            .param("key", key)
            .param("old", samePosition.get())
            .param("date", row.auctionDate())
            .param("market", row.market())
            .param("number", row.auctionNumber())
            .param("house", auctionHouseId)
            .update();
      } else {
        key = samePosition.get();
      }
    }

    boolean created =
        jdbc.sql(
                    """
        INSERT INTO auction_collected_results(identity_key, auction_date, market, auction_number,
            auction_house_id)
        VALUES (:key, :date, :market, :number, :house)
        ON CONFLICT (identity_key) DO NOTHING
        """)
                .param("key", key)
                .param("date", row.auctionDate())
                .param("market", row.market())
                .param("number", row.auctionNumber())
                .param("house", auctionHouseId)
                .update()
            == 1;
    // A result linked before houses existed (no matching name) takes the house of this import.
    jdbc.sql(
            """
        UPDATE auction_collected_results SET auction_house_id = :house
        WHERE identity_key = :key AND auction_house_id IS NULL
        """)
        .param("key", key)
        .param("house", auctionHouseId)
        .update();
    String json = encode(row);
    var raw = mapper.valueToTree(row);
    ((ObjectNode) raw).put("needsReview", row.needsReview());
    jdbc.sql(
            """
        INSERT INTO auction_collected_observations
           (result_id, document_id, source_version, page_number, row_number, original_path, observed_at, raw, original_row, fingerprint)
        SELECT r.id, :document, :version, :page, :row, :path, :at, CAST(:raw AS jsonb), CAST(:original AS jsonb), :fingerprint
        FROM auction_collected_results r WHERE r.identity_key = :key
        ON CONFLICT (document_id, source_version, page_number, row_number) DO NOTHING
        """)
        .param("key", key)
        .param("document", source.documentId())
        .param("version", source.version())
        .param("page", source.page())
        .param("row", source.row())
        .param("path", source.path())
        .param("at", OffsetDateTime.ofInstant(source.observedAt(), ZoneOffset.UTC))
        .param("raw", raw.toString())
        .param("original", original.toString())
        .param("fingerprint", json)
        .update();
    return created;
  }

  public record GroupPage(List<Group> items, long totalElements) {}

  private static final String GROUP_COLUMNS =
      """
      auction_date, auction_house_id, count(*) AS total,
          count(*) FILTER (WHERE listed_status = 'MATCH_PENDING') AS pending,
          count(*) FILTER (WHERE listed_status IN ('REVIEW_REQUIRED','CORRECTION_REQUIRED')) AS review,
          count(*) FILTER (WHERE listed_status = 'CONFIRMED') AS confirmed,
          CAST(sum(CAST(raw ->> 'saleAmount' AS bigint)) AS bigint) AS total_sale_amount
      """;

  private static Group group(ResultSet rs) throws SQLException {
    return new Group(
        rs.getObject("auction_date", LocalDate.class),
        rs.getObject("auction_house_id", Long.class),
        rs.getLong("total"),
        rs.getLong("pending"),
        rs.getLong("review"),
        rs.getLong("confirmed"),
        rs.getObject("total_sale_amount", Long.class));
  }

  /**
   * One group by its key (a null date or house matches results without one) and its 0-based
   * position in the unfiltered group list, ordered as {@link #groups} orders it.
   */
  public Optional<LocatedGroup> group(LocalDate date, Long auctionHouseId) {
    return jdbc.sql(
            LISTED
                + """
        , result_groups AS (
        """
                + " SELECT "
                + GROUP_COLUMNS
                + """
          FROM listed_rows
          GROUP BY auction_date, auction_house_id
        )
        SELECT * FROM (
          SELECT result_groups.*, row_number() OVER (
              ORDER BY auction_date DESC NULLS LAST, auction_house_id NULLS LAST) - 1 AS position
          FROM result_groups
        ) ranked
        WHERE auction_date IS NOT DISTINCT FROM CAST(:date AS date)
          AND auction_house_id IS NOT DISTINCT FROM CAST(:house AS bigint)
        """)
        .param("date", date)
        .param("house", auctionHouseId)
        .query((rs, row) -> new LocatedGroup(group(rs), rs.getLong("position")))
        .optional();
  }

  public record LocatedGroup(Group group, long position) {}

  public GroupPage groups(
      LocalDate from,
      LocalDate to,
      Long auctionHouseId,
      String number,
      boolean review,
      long offset,
      int limit) {
    return jdbc.sql(
            LISTED
                + """
        , result_groups AS (
        """
                + " SELECT "
                + GROUP_COLUMNS
                + """
          FROM listed_rows
          WHERE (CAST(:from AS date) IS NULL OR auction_date >= :from)
            AND (CAST(:to AS date) IS NULL OR auction_date <= :to)
            AND (CAST(:house AS bigint) IS NULL OR auction_house_id = :house)
          GROUP BY auction_date, auction_house_id
          HAVING (CAST(:number AS text) IS NULL OR bool_or(auction_number = :number))
            AND (NOT :review OR bool_or(listed_status IN ('REVIEW_REQUIRED','CORRECTION_REQUIRED')))
        )
        SELECT totals.group_count, page.*
        FROM (SELECT count(*) AS group_count FROM result_groups) totals
        LEFT JOIN LATERAL (
          SELECT * FROM result_groups
          ORDER BY auction_date DESC NULLS LAST, auction_house_id NULLS LAST
          LIMIT :limit OFFSET :offset
        ) page ON true
        ORDER BY page.auction_date DESC NULLS LAST, page.auction_house_id NULLS LAST
        """)
        .param("from", from)
        .param("to", to)
        .param("house", auctionHouseId)
        .param("number", number)
        .param("review", review)
        .param("limit", limit)
        .param("offset", offset)
        .query(
            (ResultSet rs) -> {
              rs.next();
              long totalElements = rs.getLong("group_count");
              var items = new ArrayList<Group>();
              do {
                rs.getLong("total");
                if (!rs.wasNull()) items.add(group(rs));
              } while (rs.next());
              return new GroupPage(List.copyOf(items), totalElements);
            });
  }

  public List<Current> rows(
      LocalDate date, Long auctionHouseId, String number, String status, long offset, int limit) {
    return jdbc.sql(
            LISTED
                + """
        SELECT * FROM listed_rows WHERE auction_date IS NOT DISTINCT FROM CAST(:date AS date)
          AND auction_house_id IS NOT DISTINCT FROM CAST(:house AS bigint)
          AND (CAST(:number AS text) IS NULL OR auction_number = :number)
          AND (CAST(:status AS text) IS NULL OR listed_status = :status
            OR (:status = 'REVIEW_REQUIRED' AND listed_status = 'CORRECTION_REQUIRED'))
        ORDER BY document_id, page_number, row_number, id LIMIT :limit OFFSET :offset
        """)
        .param("date", date)
        .param("house", auctionHouseId)
        .param("number", number)
        .param("status", status)
        .param("limit", limit)
        .param("offset", offset)
        .query((rs, index) -> read(rs, "listed_status"))
        .list();
  }

  public Current get(long id) {
    return jdbc.sql(CURRENT + "SELECT * FROM current_rows WHERE id = :id")
        .param("id", id)
        .query((rs, index) -> read(rs, "status"))
        .optional()
        .orElseThrow(() -> new NotFoundException("수집 경매 결과를 찾을 수 없습니다."));
  }

  public long countUnconfirmed() {
    return jdbc.sql(
            "SELECT count(*) FROM auction_collected_results WHERE confirmed_observation_id IS NULL")
        .query(Long.class)
        .single();
  }

  public record MatchingRow(
      Current current,
      Corrected correction,
      String printedVariety,
      boolean varietyUnreadable,
      String section,
      int sourceLine) {}

  public record HouseDay(long auctionHouseId, LocalDate auctionDate) {}

  /** Result-sheet auction days of the given auction houses within a date range. */
  public List<HouseDay> resultDays(Collection<Long> houses, LocalDate from, LocalDate through) {
    if (houses.isEmpty()) return List.of();
    return jdbc.sql(
            """
        SELECT DISTINCT auction_house_id, auction_date FROM auction_collected_results
        WHERE auction_house_id IN (:houses) AND auction_date BETWEEN :from AND :through
        ORDER BY auction_house_id, auction_date
        """)
        .param("houses", List.copyOf(houses))
        .param("from", from)
        .param("through", through)
        .query(
            (rs, row) ->
                new HouseDay(
                    rs.getLong("auction_house_id"), rs.getObject("auction_date", LocalDate.class)))
        .list();
  }

  public List<MatchingRow> matchingRows(long auctionHouseId, int limit) {
    return jdbc.sql(
            CURRENT
                + """
        SELECT c.*, revision.id AS correction_id, revision.reason AS correction_reason,
               revision.corrected::text AS corrected,
               CASE WHEN jsonb_exists(o.original_row, 'table') THEN cultivar.reading
                    ELSE NULLIF(o.original_row ->> 'variety', '') END AS printed_variety,
               cultivar.unreadable AS variety_unreadable,
               coalesce(o.original_row ->> 'table', '1') AS section,
               coalesce(CAST(o.original_row ->> 'rowInTable' AS integer), c.row_number) AS source_line
        FROM current_rows c
        JOIN auction_collected_observations o ON o.id = c.observation_id
        LEFT JOIN LATERAL (
          SELECT CASE WHEN count(*) = 1 THEN
                   min(cell ->> 'raw') FILTER (WHERE cell ->> 'state' = 'value')
                 END AS reading,
                 count(*) > 1 OR coalesce(bool_or(cell ->> 'state' = 'unreadable'), false) AS unreadable
          FROM jsonb_array_elements(coalesce(o.original_row -> 'columns', '[]'::jsonb))
               WITH ORDINALITY AS raw_column(definition, column_number)
          CROSS JOIN LATERAL (
            SELECT o.original_row -> 'cells' -> CAST(raw_column.column_number - 1 AS integer) AS cell
          ) reading
          WHERE raw_column.definition ->> 'field' = 'variety'
             OR regexp_replace(raw_column.definition ->> 'label', '[[:space:]]+', '', 'g') IN ('품종','품종명')
        ) cultivar ON true
        LEFT JOIN LATERAL (
          SELECT id, reason, corrected FROM auction_collected_corrections
          WHERE observation_id = o.id ORDER BY id DESC LIMIT 1
        ) revision ON true
        WHERE c.auction_house_id = :house AND c.auction_date IS NOT NULL
          AND c.confirmed_observation_id IS NULL
        ORDER BY c.auction_date, c.id LIMIT :limit
        """)
        .param("house", auctionHouseId)
        .param("limit", limit)
        .query(
            (rs, index) -> {
              var id = rs.getObject("correction_id", Long.class);
              var corrected =
                  id == null
                      ? null
                      : new Corrected(
                          id, rs.getString("correction_reason"), decode(rs.getString("corrected")));
              return new MatchingRow(
                  read(rs, "status"),
                  corrected,
                  rs.getString("printed_variety"),
                  rs.getBoolean("variety_unreadable"),
                  rs.getString("section"),
                  rs.getInt("source_line"));
            })
        .list();
  }

  public boolean lock(long id) {
    return jdbc.sql("SELECT id FROM auction_collected_results WHERE id = :id FOR UPDATE")
        .param("id", id)
        .query(Long.class)
        .optional()
        .isPresent();
  }

  public record DocumentRow(
      long observationId,
      String document,
      int version,
      int page,
      int row,
      CollectedAuctionRow values,
      JsonNode original) {}

  public List<DocumentRow> documentRows(List<Long> observationIds, int limit) {
    if (observationIds.isEmpty()) return List.of();
    return jdbc.sql(
            """
            WITH pages AS (
              SELECT DISTINCT document_id, source_version, page_number
              FROM auction_collected_observations WHERE id IN (:ids)
            )
            SELECT o.id, o.document_id, o.source_version, o.page_number, o.row_number,
                   o.raw::text AS raw, o.original_row::text AS original
            FROM pages p JOIN auction_collected_observations o
              USING (document_id, source_version, page_number)
            ORDER BY o.document_id, o.source_version, o.page_number, o.row_number
            LIMIT :limit
            """)
        .param("ids", observationIds)
        .param("limit", limit)
        .query(
            (rs, index) ->
                new DocumentRow(
                    rs.getLong("id"),
                    rs.getString("document_id"),
                    rs.getInt("source_version"),
                    rs.getInt("page_number"),
                    rs.getInt("row_number"),
                    decode(rs.getString("raw")),
                    readTree(rs.getString("original"))))
        .list();
  }

  public List<Allocation> allocations(long id) {
    return jdbc.sql(
            "SELECT lot_id, line_id, quantity FROM auction_collected_allocations WHERE result_id = :id ORDER BY lot_id")
        .param("id", id)
        .query((rs, index) -> new Allocation(rs.getLong(1), rs.getLong(2), rs.getInt(3)))
        .list();
  }

  public Corrected latestCorrection(long observationId) {
    return jdbc.sql(
            """
        SELECT id, reason, corrected::text FROM auction_collected_corrections
        WHERE observation_id = :id ORDER BY id DESC LIMIT 1
        """)
        .param("id", observationId)
        .query(
            (rs, index) -> new Corrected(rs.getLong(1), rs.getString(2), decode(rs.getString(3))))
        .optional()
        .orElse(null);
  }

  public record Corrected(long id, String reason, CollectedAuctionRow values) {}

  public void correct(
      Current current, LocalDateTime at, String actor, String reason, CollectedAuctionRow values) {
    jdbc.sql(
            """
        INSERT INTO auction_collected_corrections(result_id, observation_id, corrected_at, corrected_by, reason, corrected)
        VALUES (:result, :observation, :at, :actor, :reason, CAST(:values AS jsonb))
        """)
        .param("result", current.id())
        .param("observation", current.observationId())
        .param("at", at)
        .param("actor", actor)
        .param("reason", reason)
        .param("values", encode(values))
        .update();
  }

  public void allocate(long resultId, long lotId, long lineId, int quantity) {
    jdbc.sql(
            """
        INSERT INTO auction_collected_allocations(result_id, lot_id, line_id, quantity)
        VALUES (:result, :lot, :line, :quantity)
        """)
        .param("result", resultId)
        .param("lot", lotId)
        .param("line", lineId)
        .param("quantity", quantity)
        .update();
  }

  /** Frees the result lines of a link, so they can be taken off their lots. */
  public void deleteAllocations(long resultId) {
    jdbc.sql("DELETE FROM auction_collected_allocations WHERE result_id = :result")
        .param("result", resultId)
        .update();
  }

  /**
   * Returns a linked result to the unlinked rows and keeps the link it had. {@code released} is
   * what was taken off the lots.
   */
  public void unlink(
      Current current,
      LocalDateTime at,
      String actor,
      String reason,
      boolean forCorrection,
      Object released) {
    jdbc.sql(
            """
        INSERT INTO auction_collected_unlinks(result_id, unlinked_at, unlinked_by, reason, for_correction,
            observation_id, correction_id, confirmed_at, confirmed_by, confirmation, released)
        SELECT r.id, :at, :actor, :reason, :correction, r.confirmed_observation_id,
               -- A linked observation takes no correction, so its latest one is the one it was linked with.
               (SELECT max(c.id) FROM auction_collected_corrections c
                 WHERE c.observation_id = r.confirmed_observation_id),
               r.confirmed_at, r.confirmed_by, r.confirmation, CAST(:released AS jsonb)
        FROM auction_collected_results r WHERE r.id = :id
        """)
        .param("id", current.id())
        .param("at", at)
        .param("actor", actor)
        .param("reason", reason)
        .param("correction", forCorrection)
        .param("released", encode(released))
        .update();
    jdbc.sql(
            """
        UPDATE auction_collected_results SET confirmed_observation_id = NULL, confirmed_at = NULL,
            confirmed_by = NULL, confirmation = NULL, automatic_match_review = NULL,
            link_revision = link_revision + 1, auto_match_excluded = true WHERE id = :id
        """)
        .param("id", current.id())
        .update();
  }

  public record Unlink(LocalDateTime at, String actor, String reason) {}

  public Optional<Unlink> latestUnlink(long resultId) {
    return jdbc.sql(
            """
        SELECT unlinked_at, unlinked_by, reason FROM auction_collected_unlinks
        WHERE result_id = :id ORDER BY id DESC LIMIT 1
        """)
        .param("id", resultId)
        .query(
            (rs, index) ->
                new Unlink(rs.getObject(1, LocalDateTime.class), rs.getString(2), rs.getString(3)))
        .optional();
  }

  private record MatchReview(
      long observationId,
      Long correctionId,
      long rulesVersion,
      List<AutomaticReviewReason> reasons) {}

  public boolean recordMatchReview(
      Current current, Long correctionId, long rulesVersion, List<AutomaticReviewReason> reasons) {
    var review = new MatchReview(current.observationId(), correctionId, rulesVersion, reasons);
    return jdbc.sql(
                """
            UPDATE auction_collected_results SET automatic_match_review = CAST(:review AS jsonb)
            WHERE id = :id AND :version = (SELECT max(version) FROM auction_matching_rules)
            """)
            .param("id", current.id())
            .param("version", rulesVersion)
            .param("review", reasons.isEmpty() ? null : encode(review))
            .update()
        == 1;
  }

  public void confirm(Current current, LocalDateTime at, String actor, Object values) {
    jdbc.sql(
            """
        UPDATE auction_collected_results SET confirmed_observation_id = :observation, confirmed_at = :at,
            confirmed_by = :actor, confirmation = CAST(:confirmation AS jsonb),
            automatic_match_review = NULL, link_revision = link_revision + 1,
            auto_match_excluded = false WHERE id = :id
        """)
        .param("observation", current.observationId())
        .param("at", at)
        .param("actor", actor)
        .param("confirmation", encode(values))
        .param("id", current.id())
        .update();
  }

  private Current read(ResultSet rs, String statusColumn) throws SQLException {
    var reasons = new ArrayList<AutomaticReviewReason>();
    var review = rs.getString("automatic_review_reasons");
    if (review != null)
      readTree(review).forEach(value -> reasons.add(AutomaticReviewReason.valueOf(value.asText())));
    return new Current(
        rs.getLong("id"),
        rs.getLong("observation_id"),
        rs.getObject("confirmed_observation_id", Long.class),
        rs.getString("document_id"),
        rs.getString("original_path"),
        rs.getInt("source_version"),
        rs.getInt("page_number"),
        rs.getInt("row_number"),
        decode(rs.getString("raw")),
        rs.getString(statusColumn),
        rs.getBoolean("identity_changed"),
        List.copyOf(reasons),
        rs.getString("printed_variety"),
        rs.getObject("auction_house_id", Long.class),
        rs.getLong("link_revision"),
        rs.getBoolean("auto_match_excluded"));
  }

  private String encode(Object value) {
    try {
      return mapper.writeValueAsString(value);
    } catch (JsonProcessingException error) {
      throw new IllegalStateException(error);
    }
  }

  private JsonNode readTree(String json) {
    try {
      return mapper.readTree(json);
    } catch (JsonProcessingException error) {
      throw new IllegalStateException(error);
    }
  }

  private CollectedAuctionRow decode(String json) {
    try {
      var node = (ObjectNode) mapper.readTree(json);
      node.remove("needsReview");
      // 품질(quality)은 제거된 항목이다. 이전 판독·정정·확정 JSON에 남은 키는 읽을 때 버린다.
      node.remove("quality");
      return mapper.treeToValue(node, CollectedAuctionRow.class);
    } catch (JsonProcessingException error) {
      throw new IllegalStateException(error);
    }
  }
}
