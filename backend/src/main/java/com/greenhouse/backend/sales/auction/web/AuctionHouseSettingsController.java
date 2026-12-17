package com.greenhouse.backend.sales.auction.web;

import com.greenhouse.backend.common.api.ApiResponse;
import com.greenhouse.backend.sales.auction.application.AuctionHouseSettingsService;
import com.greenhouse.backend.sales.auction.application.AuctionHouseSettingsService.HouseSettings;
import com.greenhouse.backend.sales.auction.application.AuctionHouseSettingsService.UpdateHouseSettings;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auction-house-settings")
@RequiredArgsConstructor
public class AuctionHouseSettingsController {
  private final AuctionHouseSettingsService settings;

  @GetMapping("/{auctionHouseId}")
  public ApiResponse<HouseSettings> getAuctionHouseSettings(@PathVariable long auctionHouseId) {
    return ApiResponse.ok(settings.get(auctionHouseId));
  }

  @PutMapping("/{auctionHouseId}")
  public ApiResponse<HouseSettings> updateAuctionHouseSettings(
      @PathVariable long auctionHouseId, @Valid @RequestBody UpdateHouseSettings request) {
    return ApiResponse.ok(settings.update(auctionHouseId, request));
  }
}
