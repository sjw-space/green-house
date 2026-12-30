package com.greenhouse.backend.ai.tool.application;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.greenhouse.backend.ai.RegisteredNames;
import com.greenhouse.backend.ai.api.AgentException;
import java.time.*;
import java.util.List;
import org.junit.jupiter.api.Test;

class AgentToolGatewayTest {
  @Test
  void acceptsThreeHundredCallsAndRejectsLargerConfiguredOrExecutedBudgets() {
    var varieties = RegisteredNames.varieties();
    var partners = RegisteredNames.partners();
    var clock = Clock.fixed(Instant.parse("2026-10-15T00:00:00Z"), ZoneOffset.UTC);
    assertThatThrownBy(() -> new AgentToolGateway(varieties, partners, clock, 301, 60))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> new AgentToolGateway(varieties, partners, clock, 0, 60))
        .isInstanceOf(IllegalArgumentException.class);
    var gateway = new AgentToolGateway(varieties, partners, clock, 300, 60);
    try (var scope = gateway.open("large-budget", "worker")) {
      String authorization = "Bearer " + scope.token();
      var args = new AgentToolGateway.Arguments("난", null, null);
      for (int i = 0; i < 300; i++)
        assertThat(gateway.execute(authorization, "search_varieties", args)).isEmpty();
      assertThatThrownBy(() -> gateway.execute(authorization, "search_varieties", args))
          .isInstanceOf(AgentException.class)
          .extracting("code")
          .isEqualTo("AI_TOOL_LIMIT");
    }
    verify(varieties).openNameIndex();
  }

  @Test
  void summariesUseExecutionAuthorizationAndDoNotConsumeTheLookupBudget() {
    var gateway =
        new AgentToolGateway(
            RegisteredNames.varieties(), RegisteredNames.partners(), Clock.systemUTC(), 1, 60);
    assertThatThrownBy(() -> gateway.reportSummary("Bearer invalid", "요약"))
        .isInstanceOf(AgentException.class);
    var scope = gateway.open("r", "worker");
    var authorization = "Bearer " + scope.token();
    gateway.reportSummary(authorization, " 품종을 확인합니다. ");
    assertThat(scope.activity().summary()).isEqualTo("품종을 확인합니다.");
    assertThat(scope.calls()).isZero();
    assertThatThrownBy(() -> gateway.reportSummary(authorization, "x".repeat(2001)))
        .isInstanceOf(AgentException.class);
    assertThatThrownBy(
            () ->
                gateway.reportStep(
                    authorization, AgentToolGateway.StepKind.CHECKING_STARTED, List.of("p")))
        .isInstanceOf(AgentException.class);
    assertThatThrownBy(
            () ->
                gateway.reportStep(
                    authorization, AgentToolGateway.StepKind.REREAD_STARTED, List.of("<p>")))
        .isInstanceOf(AgentException.class);
    for (int i = 0; i < 50; i++)
      gateway.reportStep(authorization, AgentToolGateway.StepKind.REREAD_STARTED, List.of("p"));
    assertThat(scope.steps()).hasSize(40);
    assertThat(scope.steps().getLast().sequence()).isEqualTo(50);
    scope.close();
    assertThatThrownBy(() -> gateway.reportSummary(authorization, "종료 이후"))
        .isInstanceOf(AgentException.class);
  }

  @Test
  void deniesUnknownExpiredAndClosedScopesAndEnforcesToolBudget() {
    var clock = mock(Clock.class);
    var now = Instant.parse("2026-10-15T00:00:00Z");
    when(clock.instant()).thenReturn(now);
    var varieties = RegisteredNames.varieties();
    var partners = RegisteredNames.partners();
    var gateway = new AgentToolGateway(varieties, partners, clock, 1, 60);
    var args = new AgentToolGateway.Arguments("난", null, null);
    assertThatThrownBy(() -> gateway.execute("Bearer invalid", "search_varieties", args))
        .isInstanceOf(AgentException.class);
    var scope = gateway.open("r", "worker");
    String authorization = "Bearer " + scope.token();
    assertThatThrownBy(() -> gateway.execute(authorization, "execute_sql", args))
        .isInstanceOf(AgentException.class);
    assertThat(gateway.execute(authorization, "search_varieties", args)).isEmpty();
    assertThatThrownBy(() -> gateway.execute(authorization, "search_varieties", args))
        .isInstanceOf(AgentException.class)
        .extracting("code")
        .isEqualTo("AI_TOOL_LIMIT");
    var expired = gateway.open("expired", "worker");
    when(clock.instant()).thenReturn(now.plusSeconds(61));
    assertThatThrownBy(() -> gateway.execute("Bearer " + expired.token(), "search_varieties", args))
        .isInstanceOf(AgentException.class);
    when(clock.instant()).thenReturn(now);
    scope.close();
    assertThatThrownBy(() -> gateway.execute(authorization, "search_varieties", args))
        .isInstanceOf(AgentException.class);
    expired.close();
    verify(varieties).openNameIndex();
    verifyNoInteractions(partners);
  }
}
