package com.greenhouse.backend.auth;

import com.greenhouse.backend.demo.DemoProperties;
import java.util.Set;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;

/** Evaluated after application beans so a supplied account provider replaces the default. */
@AutoConfiguration
@ConditionalOnWebApplication(type = ConditionalOnWebApplication.Type.SERVLET)
@EnableConfigurationProperties({AuthProperties.class, DemoProperties.class})
public class DefaultAccountsAutoConfiguration {

  /** Local defaults and the placeholder of the Kubernetes Secret template. */
  private static final Set<String> KNOWN_PASSWORDS = Set.of("admin", "worker", "change-me");

  @Bean
  @ConditionalOnMissingBean(UserDetailsService.class)
  UserDetailsService userDetailsService(
      AuthProperties properties,
      DemoProperties demo,
      PasswordEncoder passwordEncoder,
      @Value("${app.environment:prod}") String environment) {
    if (properties.enabled() && !demo.enabled() && !"dev".equals(environment)) {
      requireChanged("ADMIN_PASSWORD", properties.adminPassword());
      requireChanged("WORKER_PASSWORD", properties.workerPassword());
    }
    return new InMemoryUserDetailsManager(
        User.withUsername(properties.adminUsername())
            .password(passwordEncoder.encode(properties.adminPassword()))
            .roles(AuthRole.ADMIN.name())
            .build(),
        User.withUsername(properties.workerUsername())
            .password(passwordEncoder.encode(properties.workerPassword()))
            .roles(AuthRole.WORKER.name())
            .build());
  }

  private static void requireChanged(String variable, String password) {
    if (password == null || password.isBlank() || KNOWN_PASSWORDS.contains(password.strip()))
      throw new IllegalStateException(
          variable + "가 비어 있거나 기본값입니다. 운영 비밀번호를 지정하세요. 로컬 개발은 APP_ENV=dev로 실행합니다.");
  }
}
