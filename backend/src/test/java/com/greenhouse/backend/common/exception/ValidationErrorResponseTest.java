package com.greenhouse.backend.common.exception;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

/** The details reach the screen: Korean, and without Java names or the refused value. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@ExtendWith(OutputCaptureExtension.class)
class ValidationErrorResponseTest {

  @Autowired MockMvc mockMvc;

  @Test
  void namesInvalidFieldsInKoreanWhateverTheBrowserLanguage() throws Exception {
    mockMvc
        .perform(
            post("/api/auth/login")
                .header("Accept-Language", "en-US")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\":\"\",\"password\":\"  \"}"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.error.code").value("VALIDATION_ERROR"))
        .andExpect(
            jsonPath(
                "$.error.details", contains("password: 값을 입력해야 합니다", "username: 값을 입력해야 합니다")));
  }

  @Test
  void describesParametersWithoutJavaTypes() throws Exception {
    mockMvc
        .perform(get("/api/work-operations").param("status", "NOPE"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.error.details", contains("status: 값의 형식이 올바르지 않습니다.")))
        .andExpect(content().string(not(containsString("greenhouse"))));
    mockMvc
        .perform(get("/api/physical-beds"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.error.details", contains("houseId: 값이 필요합니다.")));
  }

  @Test
  void keepsTheTextOfBusinessRulesAndLogsLibraryFailures(CapturedOutput output) {
    var handler = new GlobalExceptionHandler();

    var refused = handler.handleIllegalArgument(new IllegalArgumentException("수량이 부족합니다."));
    assertThat(refused.getStatusCode().value()).isEqualTo(400);
    assertThat(refused.getBody().error().details()).containsExactly("수량이 부족합니다.");
    assertThat(output).doesNotContain("수량이 부족합니다.");

    var failed = handler.handleIllegalArgument(libraryFailure());
    assertThat(failed.getStatusCode().value()).isEqualTo(400);
    assertThat(failed.getBody().error().details()).isEmpty();
    assertThat(output).contains("WARN").contains("For input string: \"abc\"");
  }

  private static IllegalArgumentException libraryFailure() {
    try {
      Integer.parseInt("abc");
      throw new AssertionError("The input must not parse");
    } catch (NumberFormatException exception) {
      return exception;
    }
  }
}
