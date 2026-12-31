package com.greenhouse.backend.auth;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.support.StaticListableBeanFactory;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;

class ConfiguredSignInDirectoryTest {

  private final StaticListableBeanFactory factory = new StaticListableBeanFactory();

  ConfiguredSignInDirectoryTest() {
    factory.addBean(
        "users",
        new InMemoryUserDetailsManager(
            User.withUsername("admin").password("{noop}x").roles("ADMIN").build()));
  }

  @Test
  void withoutProfilesChecksTheAccountAndItsRole() {
    var directory = directory("");

    assertThat(directory.holds("admin", "ADMIN")).isTrue();
    assertThat(directory.holds("admin", "WORKER")).isFalse();
    assertThat(directory.holds("user-a", "ADMIN")).isFalse();
  }

  @Test
  void withProfilesAUserIsAConfiguredProfile() {
    var directory = directory("user-a:A");

    assertThat(directory.holds("user-a", "ADMIN")).isTrue();
    assertThat(directory.holds("admin", "ADMIN")).isFalse();
    assertThat(directory.holds("user-b", "ADMIN")).isFalse();
  }

  private ConfiguredSignInDirectory directory(String profiles) {
    var properties =
        new AuthProperties(true, Duration.ofDays(7), false, "admin", "x", "worker", "x", profiles);
    return new ConfiguredSignInDirectory(
        new AuthProfiles(properties), factory.getBeanProvider(UserDetailsService.class));
  }
}
