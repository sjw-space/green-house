package com.greenhouse.backend;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** Per-person accounts from AUTH_ACCOUNTS replace the default admin/worker pair. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestPropertySource(
    properties = {
      "app.auth.enabled=true",
      // user-a-pass (2b, Python bcrypt) and user-b-pass (2y, htpasswd).
      "app.auth.accounts=user-a:ADMIN:$2b$04$Zasu.pZvsl6I8ol/yio.hupVNnSLOy/oOA8cuo5jn2nqCiNZoWc5K\\n"
          + "user-b:WORKER:$2y$04$4NYov9VTboqx49nbbHboIehyB51Nlz7wqAx8dWGhQBnQFp.j8sRfK"
    })
class ConfiguredAccountsAuthIntegrationTest {

  @Autowired MockMvc mockMvc;

  @Test
  void eachPersonLogsInWithTheirOwnRole() throws Exception {
    login("user-a", "user-a-pass")
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.username").value("user-a"))
        .andExpect(jsonPath("$.data.role").value("ADMIN"));
    login("user-b", "user-b-pass")
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.username").value("user-b"))
        .andExpect(jsonPath("$.data.role").value("WORKER"));
  }

  @Test
  void rejectsWrongPasswordsAndTheDefaultAccounts() throws Exception {
    login("user-a", "user-b-pass").andExpect(status().isUnauthorized());
    login("admin", "admin").andExpect(status().isUnauthorized());
    login("worker", "worker").andExpect(status().isUnauthorized());
  }

  private ResultActions login(String username, String password) throws Exception {
    return mockMvc.perform(
        post("/api/auth/login")
            .contentType(MediaType.APPLICATION_JSON)
            .content("{\"username\":\"" + username + "\",\"password\":\"" + password + "\"}"));
  }
}
