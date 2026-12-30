package com.greenhouse.backend.sales.document.repository;

import com.greenhouse.backend.sales.document.domain.SalesSlipCorrection;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SalesSlipCorrectionRepository extends JpaRepository<SalesSlipCorrection, Long> {
  Page<SalesSlipCorrection> findBySalesSlipIdOrderByCorrectionNoDesc(
      Long salesSlipId, Pageable page);
}
