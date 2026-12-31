package com.greenhouse.backend;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.micrometer.metrics.test.autoconfigure.AutoConfigureMetrics;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
@AutoConfigureMetrics
@ActiveProfiles("test")
@TestPropertySource(properties = {"app.auth.enabled=true", "app.environment=dev"})
class PrometheusEndpointTests {

  @Autowired MockMvc mockMvc;

  @Test
  void exposesJvmPoolAndRequestMetricsWithoutLogin() throws Exception {
    mockMvc.perform(get("/actuator/health")).andExpect(status().isOk());

    mockMvc
        .perform(get("/actuator/prometheus"))
        .andExpect(status().isOk())
        .andExpect(content().string(containsString("jvm_memory_used_bytes")))
        .andExpect(content().string(containsString("hikaricp_connections_active")))
        .andExpect(content().string(containsString("http_server_requests_seconds_count")));
  }

  @Test
  void keepsOtherActuatorEndpointsHidden() throws Exception {
    mockMvc.perform(get("/actuator/env")).andExpect(status().isNotFound());
  }
}
