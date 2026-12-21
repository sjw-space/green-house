package com.greenhouse.backend.notification.application;

import static com.greenhouse.backend.notification.api.NotificationSeverity.INFO;
import static com.greenhouse.backend.notification.api.NotificationTypeDefinition.required;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.greenhouse.backend.notification.api.NotificationAudience;
import com.greenhouse.backend.notification.api.NotificationTypeCatalog;
import com.greenhouse.backend.notification.api.NotificationTypeDefinition;
import java.util.List;
import org.junit.jupiter.api.Test;

class NotificationTypeRegistryTest {

  private static NotificationTypeDefinition type(String code) {
    return NotificationTypeDefinition.of(code, INFO)
        .audience(NotificationAudience.role("ADMIN"))
        .counts("items")
        .build();
  }

  private static NotificationTypeCatalog catalog(NotificationTypeDefinition... types) {
    return () -> List.of(types);
  }

  @Test
  void collectsTheTypesOfEveryCatalogInCodeOrder() {
    var b = type("TEST_B");
    var a = type("TEST_A");
    var registry = new NotificationTypeRegistry(List.of(catalog(b), catalog(a)));

    assertThat(registry.all()).containsExactly(a, b);
    assertThat(registry.find("TEST_A")).containsSame(a);
    assertThat(registry.find("TEST_C")).isEmpty();
    assertThatCode(() -> registry.requireRegistered(a)).doesNotThrowAnyException();
    // The same code defined elsewhere is not the registered definition.
    assertThatThrownBy(() -> registry.requireRegistered(type("TEST_A")))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void refusesACodeDeclaredTwice() {
    assertThatThrownBy(
            () ->
                new NotificationTypeRegistry(
                    List.of(catalog(type("TEST_A")), catalog(type("TEST_A")))))
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("TEST_A");
  }

  @Test
  void definitionsCheckTheirCodeKeysAndAudience() {
    assertThatThrownBy(() -> type("lower_case")).isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(
            () -> NotificationTypeDefinition.of("TEST_A", INFO).counts("items").build())
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(
            () ->
                NotificationTypeDefinition.of("TEST_A", INFO)
                    .audience(NotificationAudience.person())
                    .counts("Items"))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(
            () ->
                NotificationTypeDefinition.of("TEST_A", INFO)
                    .audience(NotificationAudience.person())
                    .attributes(required("id"), required("id")))
        .isInstanceOf(IllegalArgumentException.class);
    assertThat(type("AUCTION_WINDOW_EXPIRED").groupPrefix()).isEqualTo("auction-window-expired");
  }
}
