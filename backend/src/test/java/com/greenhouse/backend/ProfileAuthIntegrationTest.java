package com.greenhouse.backend;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.greenhouse.backend.audit.domain.AuditSource;
import com.greenhouse.backend.audit.repository.AuditEventRepository;
import com.greenhouse.backend.auth.AuthProfileNameRepository;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** A shared sign-in picks a profile before using the API, and then acts as that profile. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestPropertySource(
    properties = {
      "app.auth.enabled=true",
      "app.environment=dev",
      "app.auth.profiles=user-a:사용자 A\\nuser-b:사용자 B"
    })
class ProfileAuthIntegrationTest {

  @Autowired MockMvc mockMvc;
  @Autowired AuthProfileNameRepository names;
  @Autowired AuditEventRepository auditEvents;

  @AfterEach
  void restoreConfiguredNames() {
    names.deleteAll();
  }

  @Test
  void theApiWaitsForAProfile() throws Exception {
    var session = login();

    mockMvc
        .perform(get("/api/auth/me").session(session))
        .andExpect(jsonPath("$.data.username").value("admin"))
        .andExpect(jsonPath("$.data.profileRequired").value(true));
    mockMvc
        .perform(get("/api/notifications/summary").session(session))
        .andExpect(status().isForbidden())
        .andExpect(jsonPath("$.error.code").value("PROFILE_REQUIRED"));
    mockMvc
        .perform(get("/api/auth/profiles").session(session))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data[0].id").value("user-a"))
        .andExpect(jsonPath("$.data[1].displayName").value("사용자 B"));
  }

  @Test
  void aChosenProfileIsTheUserAndCanBeSwitched() throws Exception {
    var session = login();

    select(session, "user-a")
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.username").value("user-a"))
        .andExpect(jsonPath("$.data.displayName").value("사용자 A"))
        .andExpect(jsonPath("$.data.role").value("ADMIN"))
        .andExpect(jsonPath("$.data.profileRequired").value(false));
    mockMvc.perform(get("/api/notifications/summary").session(session)).andExpect(status().isOk());

    select(session, "user-b").andExpect(jsonPath("$.data.username").value("user-b"));
    mockMvc
        .perform(get("/api/auth/me").session(session))
        .andExpect(jsonPath("$.data.username").value("user-b"))
        .andExpect(jsonPath("$.data.role").value("ADMIN"));
  }

  @Test
  void rejectsUnknownProfilesAndAnonymousRequests() throws Exception {
    select(login(), "user-c").andExpect(status().isNotFound());
    mockMvc
        .perform(
            put("/api/auth/profile")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"profileId\":\"user-a\"}"))
        .andExpect(status().isUnauthorized());
  }

  @Test
  void aPersonRenamesTheirOwnProfile() throws Exception {
    var session = login();
    select(session, "user-a");
    var other = login();
    select(other, "user-b");
    long audited = nameChanges();

    rename(session, "  새 이름 ")
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.username").value("user-a"))
        .andExpect(jsonPath("$.data.displayName").value("새 이름"))
        .andExpect(jsonPath("$.data.role").value("ADMIN"));

    // The same sessions see it without signing in again.
    mockMvc
        .perform(get("/api/auth/me").session(session))
        .andExpect(jsonPath("$.data.displayName").value("새 이름"));
    mockMvc
        .perform(get("/api/auth/profiles").session(other))
        .andExpect(jsonPath("$.data[0].id").value("user-a"))
        .andExpect(jsonPath("$.data[0].displayName").value("새 이름"))
        .andExpect(jsonPath("$.data[1].displayName").value("사용자 B"));
    mockMvc
        .perform(get("/api/auth/me").session(other))
        .andExpect(jsonPath("$.data.displayName").value("사용자 B"));

    rename(session, "새 이름").andExpect(status().isOk());
    assertThat(nameChanges()).isEqualTo(audited + 1);
    var change =
        auditEvents.findAll().stream()
            .filter(event -> event.getSource() == AuditSource.PROFILE_MANAGEMENT)
            .reduce((first, last) -> last)
            .orElseThrow();
    assertThat(change.getActorId()).isEqualTo("user-a");
    assertThat(change.getBeforeData()).isEqualTo(Map.of("displayName", "사용자 A"));
    assertThat(change.getAfterData()).isEqualTo(Map.of("displayName", "새 이름"));
  }

  @Test
  void aNameInUseByAnotherProfileIsRefused() throws Exception {
    var first = login();
    select(first, "user-a");
    var second = login();
    select(second, "user-b");

    rename(first, "사용자 B")
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.error.code").value("PROFILE_NAME_TAKEN"));

    // A name someone gave up is free again.
    rename(second, "다른 이름").andExpect(status().isOk());
    rename(first, "사용자 B").andExpect(status().isOk());
    rename(second, "사용자 B")
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.error.code").value("PROFILE_NAME_TAKEN"));
  }

  @Test
  void rejectsEmptyAndLongNamesAndSessionsWithoutAProfile() throws Exception {
    var session = login();
    rename(session, "새 이름")
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.error.code").value("PROFILE_UNAVAILABLE"));

    select(session, "user-a");
    rename(session, "   ").andExpect(status().isBadRequest());
    rename(session, "가".repeat(21)).andExpect(status().isBadRequest());
    rename(session, "가".repeat(20)).andExpect(status().isOk());
    mockMvc
        .perform(
            put("/api/auth/profile/name")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"displayName\":\"새 이름\"}"))
        .andExpect(status().isUnauthorized());
  }

  private long nameChanges() {
    return auditEvents.findAll().stream()
        .filter(event -> event.getSource() == AuditSource.PROFILE_MANAGEMENT)
        .count();
  }

  private ResultActions rename(MockHttpSession session, String displayName) throws Exception {
    return mockMvc.perform(
        put("/api/auth/profile/name")
            .session(session)
            .contentType(MediaType.APPLICATION_JSON)
            .content("{\"displayName\":\"" + displayName + "\"}"));
  }

  private MockHttpSession login() throws Exception {
    var result =
        mockMvc
            .perform(
                post("/api/auth/login")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{\"username\":\"admin\",\"password\":\"admin\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.profileRequired").value(true))
            .andReturn();
    return (MockHttpSession) result.getRequest().getSession(false);
  }

  private ResultActions select(MockHttpSession session, String profileId) throws Exception {
    return mockMvc.perform(
        put("/api/auth/profile")
            .session(session)
            .contentType(MediaType.APPLICATION_JSON)
            .content("{\"profileId\":\"" + profileId + "\"}"));
  }
}
