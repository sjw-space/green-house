package com.greenhouse.backend.farm.variety.application;

import com.greenhouse.backend.farm.variety.repository.VarietyRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
class VarietyCodes {

  private final VarietyRepository varieties;

  String next() {
    return "VAR-%04d".formatted(varieties.nextCodeValue());
  }
}
