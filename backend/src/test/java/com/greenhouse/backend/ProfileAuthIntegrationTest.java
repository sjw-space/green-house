package com.greenhouse.backend;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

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
