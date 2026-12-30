package com.greenhouse.backend.ai.tool.web;

import com.greenhouse.backend.ai.tool.application.AgentToolGateway;
import com.greenhouse.backend.common.api.ApiResponse;
import io.swagger.v3.oas.annotations.Hidden;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@Hidden
@RestController
@RequestMapping("/internal/ai/tools")
@RequiredArgsConstructor
public class AgentToolController {
  private final AgentToolGateway gateway;

  @PostMapping("/progress")
  public ApiResponse<Void> progress(
      @RequestHeader(value = "Authorization", required = false) String authorization,
      @RequestBody Progress progress) {
    if (progress.step() == null) gateway.reportSummary(authorization, progress.summary());
    else gateway.reportStep(authorization, progress.step(), progress.photoIds());
    return ApiResponse.ok(null);
  }

  /** Either a summary or a step with the photos it concerns. */
  public record Progress(String summary, AgentToolGateway.StepKind step, List<String> photoIds) {}

  @PostMapping("/{name}")
  public ApiResponse<List<?>> execute(
      @RequestHeader(value = "Authorization", required = false) String authorization,
      @PathVariable String name,
      @RequestBody AgentToolGateway.Arguments arguments) {
    return ApiResponse.ok(gateway.execute(authorization, name, arguments));
  }
}
