package com.greenhouse.backend.work.e2e;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.greenhouse.backend.common.exception.ConflictException;
import com.greenhouse.backend.common.exception.NotFoundException;
import com.greenhouse.backend.sales.api.partner.PartnerType;
import com.greenhouse.backend.sales.auction.application.AuctionHouseSettingsService;
import com.greenhouse.backend.sales.auction.application.AuctionHouseSettingsService.UpdateHouseSettings;
import com.greenhouse.backend.sales.auction.application.port.out.AtOrchidAuctionSource.Market;
import com.greenhouse.backend.sales.partner.domain.BusinessPartner;
import com.greenhouse.backend.sales.partner.repository.BusinessPartnerRepository;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

@Tag("work-e2e")
class AuctionHouseSettingsPostgresE2ETest extends WorkE2ETestBase {

  @Autowired AuctionHouseSettingsService settings;
  @Autowired BusinessPartnerRepository partners;

  @Test
  void storesNormalizedSenderNumbersAndTheAtMarketOfAHouse() {
    long house = partner("김해-" + UUID.randomUUID(), PartnerType.AUCTION_HOUSE);

    var saved =
        settings.update(
            house,
            new UpdateHouseSettings(
                List.of("0505-111-2222", "05051112222", "+82 505 333 4444"), Market.GOYANG));

    assertThat(saved.senderNumbers()).containsExactly("05051112222", "825053334444");
    assertThat(saved.atMarket()).isEqualTo(Market.GOYANG);
    assertThat(settings.get(house)).isEqualTo(saved);

    var cleared = settings.update(house, new UpdateHouseSettings(List.of(), null));
    assertThat(cleared.senderNumbers()).isEmpty();
    assertThat(cleared.atMarket()).isNull();
  }

  @Test
  void rejectsNumbersAndMarketsOwnedByAnotherHouse() {
    long first = partner("광주-" + UUID.randomUUID(), PartnerType.AUCTION_HOUSE);
    long second = partner("대구-" + UUID.randomUUID(), PartnerType.AUCTION_HOUSE);
    settings.update(first, new UpdateHouseSettings(List.of("0505-777-8888"), Market.BUSAN));

    assertThatThrownBy(
            () -> settings.update(second, new UpdateHouseSettings(List.of("05057778888"), null)))
        .isInstanceOfSatisfying(
            ConflictException.class,
            conflict -> assertThat(conflict.getCode()).isEqualTo("FAX_SENDER_NUMBER_TAKEN"));
    assertThatThrownBy(
            () -> settings.update(second, new UpdateHouseSettings(List.of(), Market.BUSAN)))
        .isInstanceOfSatisfying(
            ConflictException.class,
            conflict -> assertThat(conflict.getCode()).isEqualTo("AT_MARKET_TAKEN"));
    assertThat(settings.get(second).senderNumbers()).isEmpty();

    settings.update(first, new UpdateHouseSettings(List.of(), null));
  }

  @Test
  void rejectsInvalidNumbersAndPartnersThatAreNotAuctionHouses() {
    long house = partner("부천-" + UUID.randomUUID(), PartnerType.AUCTION_HOUSE);
    long retail = partner("꽃집-" + UUID.randomUUID(), PartnerType.RETAIL);

    assertThatThrownBy(
            () -> settings.update(house, new UpdateHouseSettings(List.of("12-34"), null)))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> settings.get(retail)).isInstanceOf(NotFoundException.class);
  }

  private long partner(String name, PartnerType type) {
    return partners.saveAndFlush(new BusinessPartner(name, type, null, null, null, null)).getId();
  }
}
