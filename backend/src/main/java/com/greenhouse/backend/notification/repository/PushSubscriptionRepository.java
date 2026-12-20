package com.greenhouse.backend.notification.repository;

import com.greenhouse.backend.notification.domain.PushSubscriptionEntity;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PushSubscriptionRepository extends JpaRepository<PushSubscriptionEntity, Long> {

  Optional<PushSubscriptionEntity> findByEndpoint(String endpoint);

  Optional<PushSubscriptionEntity> findByEndpointAndUsername(String endpoint, String username);

  List<PushSubscriptionEntity> findByUsernameOrderById(String username);
}
