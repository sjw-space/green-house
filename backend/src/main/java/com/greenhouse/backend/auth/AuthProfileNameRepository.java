package com.greenhouse.backend.auth;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface AuthProfileNameRepository extends JpaRepository<AuthProfileName, Long> {

  Optional<AuthProfileName> findByProfileId(String profileId);

  List<AuthProfileName> findByProfileIdIn(Collection<String> profileIds);

  /** Frees a name still held by a profile that is no longer configured. */
  @Modifying
  @Query(
      "delete from AuthProfileName n where n.displayName = :displayName"
          + " and n.profileId not in :configuredIds")
  int releaseUnconfigured(String displayName, Collection<String> configuredIds);
}
