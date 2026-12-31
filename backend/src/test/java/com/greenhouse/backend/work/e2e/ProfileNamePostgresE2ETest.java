package com.greenhouse.backend.work.e2e;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.greenhouse.backend.auth.AuthProfile;
import com.greenhouse.backend.auth.ProfileNames;
import com.greenhouse.backend.common.exception.ConflictException;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.TestPropertySource;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/** Names chosen in the app (V75). */
@Tag("work-e2e")
@TestPropertySource(properties = "app.auth.profiles=user-a:사용자 A,user-b:사용자 B")
class ProfileNamePostgresE2ETest extends WorkE2ETestBase {
  @Autowired ProfileNames names;
  @Autowired PlatformTransactionManager transactions;
  @Autowired JdbcTemplate jdbc;

  @BeforeEach
  void restoreConfiguredNames() {
    jdbc.update("DELETE FROM auth_profile_names");
  }

  @Test
  void onlyOneOfTwoPeopleGetsANameTakenAtTheSameTime() throws Exception {
    var second =
        new TransactionTemplate(transactions)
            .execute(
                status -> {
                  names.rename("user-a", "같은 이름");
                  // It cannot see the open rename, so only the unique constraint stops it.
                  var request =
                      CompletableFuture.supplyAsync(() -> renameResult("user-b", "같은 이름"));
                  awaitBlockedInsert();
                  return request;
                });

    assertThat(second.get(30, TimeUnit.SECONDS)).isEqualTo("PROFILE_NAME_TAKEN");
    assertThat(names.all())
        .containsExactly(new AuthProfile("user-a", "같은 이름"), new AuthProfile("user-b", "사용자 B"));
    assertThat(
            jdbc.queryForObject(
                "SELECT count(*) FROM audit_events WHERE source = 'PROFILE_MANAGEMENT'"
                    + " AND after_data ->> 'displayName' = '같은 이름'",
                Long.class))
        .isEqualTo(1);
  }

  @Test
  void aNameHeldByARemovedProfileCanBeUsedAgain() {
    jdbc.update(
        "INSERT INTO auth_profile_names (profile_id, display_name, updated_at)"
            + " VALUES ('removed', '옛 이름', now())");

    names.rename("user-b", "옛 이름");

    assertThat(names.all())
        .containsExactly(new AuthProfile("user-a", "사용자 A"), new AuthProfile("user-b", "옛 이름"));
    assertThatThrownBy(() -> names.rename("user-a", "옛 이름"))
        .isInstanceOfSatisfying(
            ConflictException.class,
            exception -> assertThat(exception.getCode()).isEqualTo("PROFILE_NAME_TAKEN"));
  }

  private String renameResult(String profileId, String displayName) {
    try {
      names.rename(profileId, displayName);
      return "RENAMED";
    } catch (ConflictException exception) {
      return exception.getCode();
    }
  }

  private void awaitBlockedInsert() {
    for (int i = 0; i < 200; i++) {
      // This transaction would otherwise keep seeing its first look at the activity.
      jdbc.execute("SELECT pg_stat_clear_snapshot()");
      Long waiting =
          jdbc.queryForObject(
              "SELECT count(*) FROM pg_stat_activity WHERE wait_event_type = 'Lock' "
                  + "AND query ILIKE 'insert into auth_profile_names%'",
              Long.class);
      if (waiting != null && waiting > 0) return;
      try {
        Thread.sleep(50);
      } catch (InterruptedException exception) {
        throw new IllegalStateException(exception);
      }
    }
    throw new IllegalStateException("The second rename did not wait for the open transaction");
  }
}
