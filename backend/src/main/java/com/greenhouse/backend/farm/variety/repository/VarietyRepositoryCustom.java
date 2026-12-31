package com.greenhouse.backend.farm.variety.repository;

import com.greenhouse.backend.farm.variety.domain.Variety;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface VarietyRepositoryCustom {

  Page<Variety> search(String keyword, String genus, Boolean active, Pageable pageable);

  /** Every variety with its alias, active ones first, then by name. */
  List<VarietySearchNameProjection> findSearchNames();

  /** Every variety whose name or alias contains the keyword, inactive ones included. */
  List<Long> findIdsByNameContaining(String keyword);

  List<String> findDistinctGenera();

  List<VarietyNameProjection> findActiveNames();
}
