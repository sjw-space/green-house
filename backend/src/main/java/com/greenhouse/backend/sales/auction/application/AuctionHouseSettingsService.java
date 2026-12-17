package com.greenhouse.backend.sales.auction.application;

import com.greenhouse.backend.common.exception.ConflictException;
import com.greenhouse.backend.common.exception.NotFoundException;
import com.greenhouse.backend.sales.api.partner.BusinessPartnerQueryApi;
import com.greenhouse.backend.sales.api.partner.PartnerType;
import com.greenhouse.backend.sales.auction.application.port.out.AtOrchidAuctionSource.Market;
import com.greenhouse.backend.sales.auction.domain.FaxSenderNumber;
import com.greenhouse.backend.sales.auction.repository.AuctionHouseAtMarketRepository;
import com.greenhouse.backend.sales.auction.repository.AuctionHouseFaxSenderRepository;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Per auction house links to outside sources: the fax numbers its result sheets come from, which
 * decide the house of collected results, and the aT market its prices are collected from.
 */
@Service
@RequiredArgsConstructor
public class AuctionHouseSettingsService {
  private final BusinessPartnerQueryApi partners;
  private final AuctionHouseFaxSenderRepository senders;
  private final AuctionHouseAtMarketRepository atMarkets;

  public record HouseSettings(long auctionHouseId, List<String> senderNumbers, Market atMarket) {}

  public record UpdateHouseSettings(
      @NotNull @Size(max = 10) List<@NotBlank @Size(max = 40) String> senderNumbers,
      Market atMarket) {}

  @Transactional(readOnly = true)
  public HouseSettings get(long auctionHouseId) {
    requireAuctionHouse(auctionHouseId);
    return read(auctionHouseId);
  }

  @Transactional
  public HouseSettings update(long auctionHouseId, UpdateHouseSettings request) {
    requireAuctionHouse(auctionHouseId);
    var numbers = new LinkedHashSet<String>();
    for (var value : request.senderNumbers()) {
      var number = FaxSenderNumber.normalize(value);
      if (number == null) throw new IllegalArgumentException("팩스 번호는 숫자 7~20자리로 입력해주세요: " + value);
      numbers.add(number);
    }
    rejectTakenNumbers(auctionHouseId, numbers);
    var market = request.atMarket();
    if (market != null) {
      var owner = atMarkets.houses().get(market.name());
      if (owner != null && owner != auctionHouseId)
        throw new ConflictException(
            "AT_MARKET_TAKEN", "aT 시장이 이미 '" + name(owner) + "' 경매장에 연결돼 있습니다.");
    }
    senders.replace(auctionHouseId, List.copyOf(numbers));
    atMarkets.assign(auctionHouseId, market == null ? null : market.name());
    return read(auctionHouseId);
  }

  private void rejectTakenNumbers(long auctionHouseId, Set<String> numbers) {
    for (var registration : senders.registrations()) {
      if (registration.auctionHouseId() != auctionHouseId
          && numbers.contains(registration.senderNumber()))
        throw new ConflictException(
            "FAX_SENDER_NUMBER_TAKEN",
            registration.senderNumber()
                + "은 '"
                + name(registration.auctionHouseId())
                + "' 경매장에 등록된 번호입니다.");
    }
  }

  private HouseSettings read(long auctionHouseId) {
    var market = atMarkets.marketOf(auctionHouseId).map(Market::valueOf).orElse(null);
    return new HouseSettings(auctionHouseId, senders.numbers(auctionHouseId), market);
  }

  private void requireAuctionHouse(long auctionHouseId) {
    var identity = partners.getIdentities(List.of(auctionHouseId)).get(auctionHouseId);
    if (identity == null || identity.partnerType() != PartnerType.AUCTION_HOUSE)
      throw new NotFoundException("경매장을 찾을 수 없습니다.");
  }

  private String name(long partnerId) {
    var identity = partners.getIdentities(List.of(partnerId)).get(partnerId);
    return identity == null ? "#" + partnerId : identity.name();
  }
}
