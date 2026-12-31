package com.greenhouse.backend.farm.variety.repository;

import com.greenhouse.backend.farm.variety.domain.VarietyMerge;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface VarietyMergeRepository extends JpaRepository<VarietyMerge, Long> {

  List<VarietyMerge> findTop100ByVarietyIdOrderByIdDesc(Long varietyId);

  boolean existsByVarietyId(Long varietyId);

  /** Earlier merges into a variety that is itself merged now belong to the kept one. */
  @Modifying(flushAutomatically = true)
  @Query("update VarietyMerge m set m.varietyId = :keptId where m.varietyId = :mergedId")
  int follow(Long mergedId, Long keptId);
}
