package com.greenhouse.backend;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.greenhouse.backend.farm.orchid.domain.OrchidGroup;
import com.greenhouse.backend.farm.structure.domain.BedZone;
import com.greenhouse.backend.farm.structure.domain.BedZoneSide;
import com.greenhouse.backend.farm.structure.domain.House;
import com.greenhouse.backend.farm.structure.domain.PhysicalBed;
import com.greenhouse.backend.farm.variety.domain.Variety;
import com.greenhouse.backend.work.api.operation.WorkTypeTemplate;
import com.greenhouse.backend.work.effect.repository.WorkAppliedEffectRepository;
import com.greenhouse.backend.work.effect.repository.WorkEffectOrchidGroupRepository;
import com.greenhouse.backend.work.operation.domain.WorkType;
import com.greenhouse.backend.work.operation.domain.WorkTypeDefinition;
import com.greenhouse.backend.work.operation.repository.WorkOperationRepository;
import com.greenhouse.backend.work.target.repository.WorkOperationTargetRepository;
import com.greenhouse.backend.work.target.repository.WorkTargetExecutionRepository;
import java.math.BigDecimal;
import org.assertj.core.api.Assertions;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;

@org.springframework.test.context.TestPropertySource(
    properties =
        "spring.datasource.url=jdbc:h2:mem:worktypesettingsintegrationtests;MODE=PostgreSQL;DB_CLOSE_DELAY=-1")
class WorkTypeSettingsIntegrationTests extends AbstractBackendIntegrationTest {

  @Autowired private WorkOperationRepository workOperationRepository;
  @Autowired private WorkOperationTargetRepository workOperationTargetRepository;
  @Autowired private WorkTargetExecutionRepository workTargetExecutionRepository;
  @Autowired private WorkAppliedEffectRepository workAppliedEffectRepository;
  @Autowired private WorkEffectOrchidGroupRepository workEffectOrchidGroupRepository;

  private WorkType inbound;
  private WorkType pesticide;
  private WorkType repot;
  private WorkType fertilizer;
  private WorkType memo;
  private OrchidGroup targetGroup;

  @BeforeEach
  void setUp() {
    workEffectOrchidGroupRepository.deleteAll();
    workAppliedEffectRepository.deleteAll();
    workTargetExecutionRepository.deleteAll();
    workOperationTargetRepository.deleteAll();
    workCommandReceiptRepository.deleteAll();
    workOperationRepository.deleteAll();
    orchidGroupRepository.deleteAll();
    varietyRepository.deleteAll();
    bedZoneRepository.deleteAll();
    physicalBedRepository.deleteAll();
    houseRepository.deleteAll();
    workTypeRepository.deleteAll();

    inbound =
        workTypeRepository.save(
            new WorkType(
                WorkTypeDefinition.INBOUND.name(),
                "입고",
                WorkTypeTemplate.MEMO,
                true,
                false,
                true,
                1));
    pesticide =
        workTypeRepository.save(
            new WorkType("PESTICIDE", "농약", WorkTypeTemplate.PESTICIDE, true, false, true, 2));
    repot =
        workTypeRepository.save(
            new WorkType(
                WorkTypeDefinition.REPOT.name(),
                "분갈이",
                WorkTypeTemplate.REPOT,
                true,
                true,
                true,
                3));
    fertilizer =
        workTypeRepository.save(
            new WorkType("FERTILIZER", "비료", WorkTypeTemplate.FERTILIZER, true, false, true, 4));
    memo =
        workTypeRepository.save(
            new WorkType("MEMO", "일반 메모", WorkTypeTemplate.MEMO, true, false, true, 5));

    House house = new House(3, "3동");
    PhysicalBed bed = new PhysicalBed(1, 1);
    BedZone zone = new BedZone("좌측", BedZoneSide.LEFT, 1);
    bed.addBedZone(zone);
    house.addPhysicalBed(bed);
    houseRepository.save(house);
    Variety variety =
        varietyRepository.save(
            new Variety("TEST-001", "팔레놉시스", "테스트 난", null, "3.5치", true, null, null));
    OrchidGroup group =
        new OrchidGroup(
            zone,
            variety.getGenus(),
            variety.getName(),
            100,
            "3.5치",
            2,
            "정상",
            1,
            BigDecimal.ONE,
            BigDecimal.TEN);
    group.assignVariety(variety);
    targetGroup = saveOrchidGroup(group);
  }

  @Test
  void listGroupsTypesLikeRegistrationAndReportsUsage() throws Exception {
    Long planId = planPesticide();

    mockMvc
        .perform(get("/api/work-types?includeInactive=true"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data[0].category").value("NOT_REGISTERED"))
        .andExpect(jsonPath("$.data[0].templateEditable").value(false))
        .andExpect(jsonPath("$.data[1].category").value("GENERAL"))
        .andExpect(jsonPath("$.data[1].templateEditable").value(false))
        .andExpect(jsonPath("$.data[1].openOperationCount").value(1))
        .andExpect(jsonPath("$.data[2].category").value("STRUCTURE_CHANGE"))
        .andExpect(jsonPath("$.data[2].templateEditable").value(false))
        .andExpect(jsonPath("$.data[3].category").value("GENERAL"))
        .andExpect(jsonPath("$.data[3].templateEditable").value(true))
        .andExpect(jsonPath("$.data[3].openOperationCount").value(0));

    mockMvc
        .perform(
            post("/api/work-operations/{id}/cancel", planId)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"idempotencyKey\":\"cancel-plan\",\"reason\":\"계획 취소\"}"))
        .andExpect(status().isOk());
    mockMvc
        .perform(get("/api/work-types?includeInactive=true"))
        .andExpect(jsonPath("$.data[1].openOperationCount").value(0))
        .andExpect(jsonPath("$.data[1].templateEditable").value(false));
  }

  @Test
  void inactiveGeneralTypeStaysGeneral() throws Exception {
    updateWorkType(fertilizer.getId(), "비료", "FERTILIZER", false)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.category").value("GENERAL"))
        .andExpect(jsonPath("$.data.registrationModes.length()").value(0));
  }

  @Test
  void usedTypeKeepsTemplateButMayBeRenamedAndTurnedOff() throws Exception {
    Long planId = planPesticide();

    updateWorkType(pesticide.getId(), "농약", "MEMO", true)
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.error.code").value("WORK_TYPE_TEMPLATE_LOCKED"));

    updateWorkType(pesticide.getId(), "농약 살포", "PESTICIDE", false)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.name").value("농약 살포"))
        .andExpect(jsonPath("$.data.active").value(false))
        .andExpect(jsonPath("$.data.templateEditable").value(false))
        .andExpect(jsonPath("$.data.openOperationCount").value(1));

    // An inactive type leaves new plans but its existing plans still run.
    mockMvc
        .perform(post("/api/work-operations/{id}/start", planId))
        .andExpect(status().isOk());
  }

  @Test
  void unusedTypeMayChangeTemplate() throws Exception {
    updateWorkType(fertilizer.getId(), "비료", "MEMO", true)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.template").value("MEMO"))
        .andExpect(jsonPath("$.data.templateEditable").value(true));
  }

  @Test
  void rejectsDuplicateNamesAndSystemTypeChangesWithStableCodes() throws Exception {
    updateWorkType(fertilizer.getId(), "농약", "FERTILIZER", true)
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.error.code").value("WORK_TYPE_NAME_DUPLICATE"));
    updateWorkType(repot.getId(), "분갈이", "MEMO", true)
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.error.code").value("WORK_TYPE_NOT_EDITABLE"));
  }

  @Test
  void reorderMovesGeneralTypesWithinTheirOwnPositions() throws Exception {
    reorder(memo.getId(), fertilizer.getId(), pesticide.getId()).andExpect(status().isOk());

    Assertions.assertThat(sortOrder(memo)).isEqualTo(2);
    Assertions.assertThat(sortOrder(fertilizer)).isEqualTo(4);
    Assertions.assertThat(sortOrder(pesticide)).isEqualTo(5);
    Assertions.assertThat(sortOrder(inbound)).isEqualTo(1);
    Assertions.assertThat(sortOrder(repot)).isEqualTo(3);
  }

  @Test
  void reorderRejectsMixedOrPartialLists() throws Exception {
    reorder(memo.getId(), pesticide.getId())
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.error.code").value("WORK_TYPE_REORDER_INVALID"));
    reorder(memo.getId(), fertilizer.getId(), pesticide.getId(), repot.getId())
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.error.code").value("WORK_TYPE_REORDER_INVALID"));
    reorder(memo.getId(), memo.getId(), pesticide.getId())
        .andExpect(status().isConflict());
  }

  private Long planPesticide() throws Exception {
    mockMvc
        .perform(
            post("/api/work-operations")
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
				{
				  "workTypeId": %d,
				  "title": "농약 계획",
				  "plannedStartDate": "2026-07-16",
				  "sourceScopeType": "MANUAL_SELECTION",
				  "sourceOrchidGroupIds": [%d]
				}
				"""
                        .formatted(pesticide.getId(), targetGroup.getId())))
        .andExpect(status().isCreated());
    return workOperationRepository.findAll().getFirst().getId();
  }

  private org.springframework.test.web.servlet.ResultActions updateWorkType(
      Long id, String name, String template, boolean active) throws Exception {
    return mockMvc.perform(
        patch("/api/work-types/{id}", id)
            .contentType(MediaType.APPLICATION_JSON)
            .content(
                """
				{"name":"%s","template":"%s","active":%s}
				"""
                    .formatted(name, template, active)));
  }

  private org.springframework.test.web.servlet.ResultActions reorder(Long... ids)
      throws Exception {
    return mockMvc.perform(
        patch("/api/work-types/reorder")
            .contentType(MediaType.APPLICATION_JSON)
            .content(
                "{\"orderedIds\":["
                    + String.join(",", java.util.Arrays.stream(ids).map(String::valueOf).toList())
                    + "]}"));
  }

  private int sortOrder(WorkType workType) {
    return workTypeRepository.findById(workType.getId()).orElseThrow().getSortOrder();
  }
}
