package com.greenhouse.backend.notification.integration;

import static org.assertj.core.api.Assertions.assertThat;

import com.greenhouse.backend.common.application.SignInDirectory;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.support.StaticListableBeanFactory;

class SecurityAccountDirectoryTest {

  @Test
  void asksTheSignInDirectory() {
    var factory = new StaticListableBeanFactory();
    factory.addBean(
        "users",
        (SignInDirectory) (username, role) -> username.equals("user-a") && role.equals("ADMIN"));
    var directory = new SecurityAccountDirectory(factory.getBeanProvider(SignInDirectory.class));

    assertThat(directory.holds("user-a", "ADMIN")).isTrue();
    assertThat(directory.holds("user-b", "ADMIN")).isFalse();
  }

  @Test
  void allowsEveryoneWithoutADirectory() {
    var directory =
        new SecurityAccountDirectory(
            new StaticListableBeanFactory().getBeanProvider(SignInDirectory.class));
    assertThat(directory.holds("anyone", "ADMIN")).isTrue();
  }
}
