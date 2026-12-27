package com.greenhouse.backend.sales.partner.web.dto;

import com.greenhouse.backend.sales.api.partner.BusinessPartnerInfo;
import com.greenhouse.backend.sales.api.partner.PartnerType;
import com.greenhouse.backend.sales.partner.domain.BusinessPartner;

public record BusinessPartnerResponse(
    Long id,
    String name,
    String alias,
    PartnerType partnerType,
    String ownerName,
    String phone,
    String address,
    String memo,
    boolean active) {
  public static BusinessPartnerResponse from(BusinessPartnerInfo partner) {
    return new BusinessPartnerResponse(
        partner.id(),
        partner.name(),
        partner.alias(),
        partner.partnerType(),
        partner.ownerName(),
        partner.phone(),
        partner.address(),
        partner.memo(),
        partner.active());
  }

  public static BusinessPartnerResponse from(BusinessPartner partner) {
    return new BusinessPartnerResponse(
        partner.getId(),
        partner.getName(),
        partner.getAlias(),
        partner.getPartnerType(),
        partner.getOwnerName(),
        partner.getPhone(),
        partner.getAddress(),
        partner.getMemo(),
        partner.isActive());
  }
}
