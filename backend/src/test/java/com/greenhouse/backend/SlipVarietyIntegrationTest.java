package com.greenhouse.backend;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.greenhouse.backend.farm.api.variety.VarietySearchApi;
import com.greenhouse.backend.farm.variety.domain.Variety;
import com.greenhouse.backend.sales.api.partner.PartnerType;
import com.greenhouse.backend.sales.partner.domain.BusinessPartner;
import com.greenhouse.backend.sales.partner.repository.BusinessPartnerRepository;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;

/** Slip lines that cannot name one cultivar, and varieties that are kept without a name. */
@Transactional
class SlipVarietyIntegrationTest extends AbstractBackendIntegrationTest {

  @Autowired VarietySearchApi varietySearch;
  @Autowired BusinessPartnerRepository partners;

  private final ObjectMapper json = new ObjectMapper();
  private Variety sunset;

  private record Result(int status, JsonNode body) {
    JsonNode data() {
      assertThat(status).as(body.toString()).isBetween(200, 299);
      return body.path("data");
    }
  }

  @BeforeEach
  void setUp() {
    sunset = variety("시험가속", "저녁놀");
    variety("시험나속", "노을빛");
  }

  @Test
  void everyGenusOffersTheThreeEntriesBeforeAnyIsRegistered() throws Exception {
    var byGenus = search("시험가속");
    assertThat(byGenus.findValuesAsText("name")).containsExactly("시험가속", "혼합", "무명");
    assertThat(byGenus.findValuesAsText("kind"))
        .containsExactly("SLIP_GENUS", "SLIP_MIXED", "SLIP_NAMELESS");
    assertThat(byGenus.get(0).path("id").isNull()).isTrue();

    assertThat(search("혼 합").findValuesAsText("genus")).contains("시험가속", "시험나속");
    assertThat(search("혼합").findValuesAsText("name")).containsOnly("혼합");
    for (var typed : new String[] {"혼합 / 시험가속", "시험가속 혼합"})
      assertThat(search(typed).findValuesAsText("name")).as(typed).containsExactly("혼합");
    assertThat(search("저녁놀")).isEmpty();
  }

  @Test
  void anEntryIsRegisteredOnceAndCountsOnlyWhenASlipUsesIt() throws Exception {
    long id = use("시험가속", "SLIP_MIXED").path("id").asLong();
    assertThat(use(" 시험가속 ", "SLIP_MIXED").path("id").asLong()).isEqualTo(id);
    assertThat(search("시험가속").get(1).path("id").asLong()).isEqualTo(id);

    // Choosing one by mistake leaves nothing behind for name reading, matching or the short list.
    assertThat(ids(search(""))).doesNotContain(id);
    assertThat(ids(genera().path("slipVarieties"))).doesNotContain(id);
    assertThat(namedInIndex("혼합")).doesNotContain(id);

    slip(id, "혼합", "시험가속");

    assertThat(ids(search(""))).contains(id);
    assertThat(ids(genera().path("slipVarieties"))).contains(id);
    assertThat(ids(genera().path("varieties"))).doesNotContain(id);
    assertThat(namedInIndex("혼합")).contains(id);
    assertThat(varietySearch.findRegisteredNames()).contains("혼합");
  }

  @Test
  void anEntryIsNoCultivar() throws Exception {
    long id = use("시험가속", "SLIP_GENUS").path("id").asLong();

    assertThat(ids(list("genus=시험가속"))).containsExactly(sunset.getId());
    assertThat(ids(list("keyword=시험가속"))).containsExactly(sunset.getId());
    assertThat(
            call(patch("/api/varieties/" + id), "{\"genus\":\"시험가속\",\"name\":\"새 이름\"}").status())
        .isEqualTo(400);
    assertThat(call(patch("/api/varieties/" + id + "/deactivate"), "").status()).isEqualTo(400);
    assertThat(call(delete("/api/varieties/" + id), "").status()).isEqualTo(400);
    assertThat(
            call(
                    get(
                        "/api/varieties/%d/merge-preview?otherVarietyId=%d"
                            .formatted(sunset.getId(), id)),
                    "")
                .status())
        .isEqualTo(400);
    for (long merged : new long[] {id, sunset.getId()}) {
      long kept = merged == id ? sunset.getId() : id;
      assertThat(
              call(
                      post("/api/varieties/" + kept + "/merge"),
                      "{\"mergedVarietyId\":%d}".formatted(merged))
                  .status())
          .isEqualTo(400);
    }
    assertThat(
            call(post("/api/varieties/slip-names"), "{\"genus\":\"없는속\",\"kind\":\"SLIP_MIXED\"}")
                .status())
        .isEqualTo(404);
    assertThat(
            call(post("/api/varieties/slip-names"), "{\"genus\":\"시험가속\",\"kind\":\"NAMED\"}")
                .status())
        .isEqualTo(400);
  }

  @Test
  void aVarietyWithoutANameGetsANumberAndLaterAName() throws Exception {
    var first = create("{\"genus\":\"시험가속\",\"unnamed\":true,\"memo\":\"노란 꽃\"}").data();
    var second = create("{\"genus\":\"시험나속\",\"unnamed\":true}").data();
    assertThat(first.path("name").asText()).matches("무명-\\d+");
    assertThat(second.path("name").asText()).isNotEqualTo(first.path("name").asText());
    assertThat(first.path("unnamed").asBoolean()).isTrue();
    long id = first.path("id").asLong();
    assertThat(ids(list("unnamed=true&genus=시험가속"))).containsExactly(id);
    assertThat(ids(list("unnamed=false&genus=시험가속"))).containsExactly(sunset.getId());
    assertThat(ids(list("genus=시험가속"))).containsExactlyInAnyOrder(id, sunset.getId());

    assertThat(call(patch("/api/varieties/" + id), named("시험가속", "저녁놀")).status()).isEqualTo(400);
    assertThat(call(patch("/api/varieties/" + id), named("시험가속", "혼합")).status()).isEqualTo(400);
    var renamed = call(patch("/api/varieties/" + id), named("시험가속", "분홍나래")).data();
    assertThat(renamed.path("unnamed").asBoolean()).isFalse();
    assertThat(renamed.path("alias").asText()).isEqualTo(first.path("name").asText());
    assertThat(ids(list("unnamed=true&genus=시험가속"))).isEmpty();
  }

  @Test
  void anOrdinaryVarietyNeedsAnOrdinaryName() throws Exception {
    assertThat(create("{\"genus\":\"시험가속\"}").status()).isEqualTo(400);
    for (var name : new String[] {"무명", "무명-1", "혼합", "시험가속"})
      assertThat(create(named("시험가속", name)).status()).as(name).isEqualTo(400);
    // Correcting only the genus must not turn the name into the genus itself.
    long id = create(named("시험가속", "시험나속")).data().path("id").asLong();
    assertThat(call(patch("/api/varieties/" + id), named("시험나속", "시험나속")).status()).isEqualTo(400);
  }

  private JsonNode search(String keyword) throws Exception {
    return call(get("/api/varieties/slip-names").param("keyword", keyword), "").data();
  }

  private JsonNode use(String genus, String kind) throws Exception {
    return call(
            post("/api/varieties/slip-names"),
            "{\"genus\":\"%s\",\"kind\":\"%s\"}".formatted(genus, kind))
        .data();
  }

  private JsonNode genera() throws Exception {
    return call(get("/api/varieties/genera"), "").data();
  }

  private JsonNode list(String query) throws Exception {
    return call(get("/api/varieties?" + query), "").data().path("content");
  }

  private Result create(String body) throws Exception {
    return call(post("/api/varieties"), body);
  }

  private static String named(String genus, String name) {
    return "{\"genus\":\"%s\",\"name\":\"%s\"}".formatted(genus, name);
  }

  private List<Long> namedInIndex(String name) {
    return varietySearch.openNameIndex().search(name, v -> true, v -> true, 50).stream()
        .map(VarietySearchApi.Option::id)
        .toList();
  }

  private static List<Long> ids(JsonNode rows) {
    var ids = new ArrayList<Long>();
    rows.forEach(row -> ids.add(row.path("id").asLong()));
    return ids;
  }

  private void slip(long varietyId, String name, String genus) throws Exception {
    var partner =
        partners.saveAndFlush(
            new BusinessPartner(
                "혼합 거래처 " + UUID.randomUUID(), PartnerType.WHOLESALE, null, null, null, null));
    call(
            post("/api/sales-slips").header("Idempotency-Key", "slip-variety-" + UUID.randomUUID()),
            """
            {"saleDate":"2026-08-20","salesType":"DIRECT","partnerId":%d,
             "salesStatus":"출고 완료","recordOnly":true,
             "items":[{"itemName":"%s","genus":"%s","varietyId":%d,"quantity":5,"unitPrice":100,
                       "allocations":[]}]}
            """
                .formatted(partner.getId(), name, genus, varietyId))
        .data();
  }

  private Result call(MockHttpServletRequestBuilder request, String body) throws Exception {
    var response =
        mockMvc
            .perform(request.contentType(MediaType.APPLICATION_JSON).content(body))
            .andReturn()
            .getResponse();
    return new Result(
        response.getStatus(), json.readTree(response.getContentAsString(StandardCharsets.UTF_8)));
  }

  private Variety variety(String genus, String name) {
    return varietyRepository.saveAndFlush(
        new Variety("SV-" + UUID.randomUUID(), genus, name, null, null, true, null, null));
  }
}
