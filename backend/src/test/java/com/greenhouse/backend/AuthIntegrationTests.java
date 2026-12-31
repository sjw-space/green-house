package com.greenhouse.backend;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.ResultActions;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestPropertySource(
    properties = {
      "app.auth.enabled=true",
      "app.environment=dev",
      "app.cors.frontend-origin-patterns=http://localhost:*,http://192.168.0.*:*"
    })
@Import(AuthIntegrationTests.FixedClockConfig.class)
class AuthIntegrationTests {

  @Autowired MockMvc mockMvc;

  @Test
  void partnerUpdatePutPassesCorsForLocalAndLanOriginsButStillRequiresLogin() throws Exception {
    for (String origin : new String[] {"http://localhost:3000", "http://192.168.0.2:3000"}) {
      mockMvc
          .perform(
              options("/api/business-partners/1")
                  .header("Origin", origin)
                  .header("Access-Control-Request-Method", "PUT")
                  .header("Access-Control-Request-Headers", "content-type,x-client-instance-id"))
          .andExpect(status().isOk())
          .andExpect(header().string("Access-Control-Allow-Origin", origin))
          .andExpect(
              header().string("Access-Control-Allow-Methods", Matchers.containsString("PUT")))
          .andExpect(header().string("Access-Control-Allow-Credentials", "true"));
      mockMvc
          .perform(
              put("/api/business-partners/1")
                  .header("Origin", origin)
                  .contentType(MediaType.APPLICATION_JSON)
                  .content("{}"))
          .andExpect(status().isUnauthorized())
          .andExpect(jsonPath("$.error.code").value("UNAUTHORIZED"));
    }
    mockMvc
        .perform(
            options("/api/business-partners/1")
                .header("Origin", "https://untrusted.invalid")
                .header("Access-Control-Request-Method", "PUT"))
        .andExpect(status().isForbidden());
  }

  @Test
  void exposesFarmBusinessDateWithoutLogin() throws Exception {
    mockMvc
        .perform(get("/api/auth/context"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.businessDate").value("2026-07-22"))
        .andExpect(jsonPath("$.data.timeZone").value("Asia/Seoul"));
  }

  @Test
  void loginCreatesSession() throws Exception {
    mockMvc
        .perform(
            post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
								{"username":"admin","password":"admin"}
				"""))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.username").value("admin"))
        .andExpect(jsonPath("$.data.role").value("ADMIN"))
        .andExpect(
            result -> {
              if (result.getRequest().getSession(false) == null) {
                throw new AssertionError("No session created");
              }
              String setCookie = result.getResponse().getHeader("Set-Cookie");
              if (setCookie == null || !setCookie.contains("Max-Age=604800")) {
                throw new AssertionError("Session cookie max age is not seven days");
              }
            });
  }

  @Test
  void doesNotAuthenticateInvalidCredentials() throws Exception {
    mockMvc
        .perform(
            post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
				{"username":"admin","password":"wrong-password"}
				"""))
        .andExpect(status().isUnauthorized())
        .andExpect(jsonPath("$.error.code").value("UNAUTHORIZED"))
        .andExpect(
            result -> {
              var session = result.getRequest().getSession(false);
              if (session != null)
                assertThat(session.getAttribute("SPRING_SECURITY_CONTEXT")).isNull();
            });
  }

  @Test
  void refusesFurtherSignInsFromOneAddressOnly() throws Exception {
    for (int attempt = 0; attempt < 10; attempt++) {
      loginFrom("203.0.113.7", "wrong-password").andExpect(status().isUnauthorized());
    }

    loginFrom("203.0.113.7", "admin")
        .andExpect(status().isTooManyRequests())
        .andExpect(header().string("Retry-After", "600"))
        .andExpect(jsonPath("$.error.code").value("LOGIN_ATTEMPTS_EXCEEDED"))
        .andExpect(jsonPath("$.error.message").value("로그인 시도가 너무 많습니다. 10분 뒤에 다시 시도해 주세요."));
    loginFrom("203.0.113.8", "admin").andExpect(status().isOk());
  }

  private ResultActions loginFrom(String address, String password) throws Exception {
    return mockMvc.perform(
        post("/api/auth/login")
            .with(
                request -> {
                  request.setRemoteAddr(address);
                  return request;
                })
            .contentType(MediaType.APPLICATION_JSON)
            .content("{\"username\":\"admin\",\"password\":\"%s\"}".formatted(password)));
  }

  @Test
  void refreshesTheSessionAndExpiresItOnLogout() throws Exception {
    var login =
        mockMvc
            .perform(
                post("/api/auth/login")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(
                        """
				{"username":"admin","password":"admin"}
				"""))
            .andExpect(status().isOk())
            .andReturn();
    var session = (MockHttpSession) login.getRequest().getSession(false);
    session.setMaxInactiveInterval(1);

    mockMvc
        .perform(get("/api/auth/me").session(session))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.username").value("admin"))
        .andExpect(
            result -> {
              assertThat(session.getMaxInactiveInterval()).isEqualTo(604800);
              assertThat(result.getResponse().getHeaders("Set-Cookie"))
                  .singleElement()
                  .asString()
                  .contains(
                      "JSESSIONID=" + session.getId(),
                      "Path=/",
                      "Max-Age=604800",
                      "HttpOnly",
                      "SameSite=Lax");
            });

    mockMvc
        .perform(post("/api/auth/logout").session(session))
        .andExpect(status().isOk())
        .andExpect(
            result ->
                assertThat(result.getResponse().getHeaders("Set-Cookie"))
                    .singleElement()
                    .asString()
                    .contains("JSESSIONID=;", "Path=/", "Max-Age=0", "HttpOnly", "SameSite=Lax"));
    assertThat(session.isInvalid()).isTrue();
    mockMvc
        .perform(get("/api/auth/me"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data").doesNotExist());
  }

  @Test
  void apiRequiresLogin() throws Exception {
    mockMvc
        .perform(get("/api/dashboard/overview"))
        .andExpect(status().isUnauthorized())
        .andExpect(jsonPath("$.error.code").value("UNAUTHORIZED"));
  }

  @Test
  void workerCannotUseAdminWorkTypeApi() throws Exception {
    MvcResult loginResult =
        mockMvc
            .perform(
                post("/api/auth/login")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(
                        """
					{"username":"worker","password":"worker"}
					"""))
            .andExpect(status().isOk())
            .andReturn();
    MockHttpSession session = (MockHttpSession) loginResult.getRequest().getSession(false);

    mockMvc
        .perform(get("/api/work-types?includeInactive=true").session(session))
        .andExpect(status().isForbidden())
        .andExpect(jsonPath("$.error.code").value("FORBIDDEN"));
    mockMvc
        .perform(get("/api/work-types/metadata").session(session))
        .andExpect(status().isForbidden());
    mockMvc
        .perform(
            post("/api/work-types")
                .session(session)
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
					{"name":"작업자 유형","template":"MEMO"}
					"""))
        .andExpect(status().isForbidden());
  }

  @Test
  void workerCanReadActiveWorkTypesForRegistration() throws Exception {
    MvcResult loginResult =
        mockMvc
            .perform(
                post("/api/auth/login")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(
                        """
					{"username":"worker","password":"worker"}
					"""))
            .andExpect(status().isOk())
            .andReturn();
    MockHttpSession session = (MockHttpSession) loginResult.getRequest().getSession(false);

    mockMvc.perform(get("/api/work-types").session(session)).andExpect(status().isOk());
    mockMvc
        .perform(get("/api/work-types?includeInactive=false").session(session))
        .andExpect(status().isOk());
  }

  @TestConfiguration
  static class FixedClockConfig {

    @Bean
    @Primary
    Clock fixedClock() {
      return Clock.fixed(Instant.parse("2026-07-21T16:02:03Z"), ZoneOffset.UTC);
    }
  }
}
