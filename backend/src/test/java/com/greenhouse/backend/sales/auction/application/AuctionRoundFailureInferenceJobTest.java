package com.greenhouse.backend.sales.auction.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.greenhouse.backend.common.observability.ScheduledTaskMetrics;
import com.greenhouse.backend.sales.api.partner.BusinessPartnerQueryApi;
import com.greenhouse.backend.sales.api.partner.BusinessPartnerQueryApi.Identity;
import com.greenhouse.backend.sales.api.partner.PartnerType;
import com.greenhouse.backend.sales.auction.application.AuctionRoundFailureInferenceService.Round;
import com.greenhouse.backend.sales.auction.application.AuctionWindowExpiryService.Expiry;
import com.greenhouse.backend.sales.auction.domain.matching.AuctionMatchingRules;
import com.greenhouse.backend.sales.auction.repository.AtAuctionObservationRepository;
import com.greenhouse.backend.sales.auction.repository.AtAuctionObservationRepository.AuctionDay;
import com.greenhouse.backend.sales.auction.repository.AuctionAttemptRepository;
import com.greenhouse.backend.sales.auction.repository.AuctionShipmentLotRepository;
import com.greenhouse.backend.sales.auction.repository.CollectedAuctionResultRepository;
import com.greenhouse.backend.sales.auction.repository.CollectedAuctionResultRepository.MarketDay;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;

class AuctionRoundFailureInferenceJobTest {

  private static final LocalDate TODAY = LocalDate.of(2026, 9, 20);
  private final Clock clock = Clock.fixed(Instant.parse("2026-09-20T03:00:00Z"), ZoneOffset.UTC);
  private final BusinessPartnerQueryApi partners = mock(BusinessPartnerQueryApi.class);
  private final AtAuctionObservationRepository auctionDays =
      mock(AtAuctionObservationRepository.class);
  private final CollectedAuctionResultRepository collected =
      mock(CollectedAuctionResultRepository.class);

  @Test
  void plansHeldDaysUntilYesterdayWithACommonRoundLimit() {
    var held =
        Stream.of("08-25", "09-01", "09-05", "09-10", "09-13", "09-16", "09-19")
            .map(day -> new AuctionDay(1L, LocalDate.parse("2026-" + day)))
            .toList();
    var through = TODAY.minusDays(1);
    var from = through.minusDays(AuctionRoundFailureInferenceService.LOOKBACK_DAYS - 1);
    var all =
        Stream.concat(
                held.stream(), Stream.of(new AuctionDay(2L, through), new AuctionDay(3L, through)))
            .toList();
    when(auctionDays.confirmedDays(from.minusDays(30), through)).thenReturn(all);
    when(auctionDays.confirmedDays(from, through))
        .thenReturn(all.stream().filter(day -> !day.auctionDate().isBefore(from)).toList());
    when(partners.getIdentities(any()))
        .thenReturn(
            Map.of(
                1L, new Identity(1L, "음성", PartnerType.AUCTION_HOUSE),
                2L, new Identity(2L, "도매상", PartnerType.WHOLESALE)));

    var service =
        new AuctionRoundFailureInferenceService(
            new AuctionRoundWindowReader(partners, auctionDays, collected),
            auctionDays,
            mock(AuctionShipmentLotRepository.class),
            mock(AuctionAttemptRepository.class),
            clock);

    assertThat(service.pendingRounds(3))
        .containsExactly(
            new Round(1L, LocalDate.of(2026, 9, 13), LocalDate.of(2026, 9, 1)),
            new Round(1L, LocalDate.of(2026, 9, 16), LocalDate.of(2026, 9, 5)),
            new Round(1L, LocalDate.of(2026, 9, 19), LocalDate.of(2026, 9, 10)));
  }

  @Test
  void resultSheetDaysCountAsRoundsOfTheSameWindow() {
    var through = TODAY.minusDays(1);
    var from = through.minusDays(AuctionRoundFailureInferenceService.LOOKBACK_DAYS - 1);
    var held =
        Stream.of("09-10", "09-19").map(day -> new AuctionDay(1L, LocalDate.parse("2026-" + day)));
    when(auctionDays.confirmedDays(from.minusDays(30), through)).thenReturn(held.toList());
    when(auctionDays.confirmedDays(from, through))
        .thenReturn(List.of(new AuctionDay(1L, LocalDate.of(2026, 9, 19))));
    when(partners.getIdentities(any()))
        .thenReturn(Map.of(1L, new Identity(1L, "음성", PartnerType.AUCTION_HOUSE)));
    // 09-13 and 09-16 appear only on result sheets; 09-19 is aT-confirmed and on a sheet.
    when(collected.resultDays(Set.of("음성"), from.minusDays(30), through))
        .thenReturn(
            Stream.of("09-13", "09-16", "09-19")
                .map(day -> new MarketDay("음성", LocalDate.parse("2026-" + day)))
                .toList());

    var service =
        new AuctionRoundFailureInferenceService(
            new AuctionRoundWindowReader(partners, auctionDays, collected),
            auctionDays,
            mock(AuctionShipmentLotRepository.class),
            mock(AuctionAttemptRepository.class),
            clock);

    assertThat(service.pendingRounds(3))
        .containsExactly(new Round(1L, LocalDate.of(2026, 9, 19), LocalDate.of(2026, 9, 10)));
  }

  @Test
  void continuesWithLaterExpiryBatchesWhenOneBatchFails() {
    var inference = mock(AuctionRoundFailureInferenceService.class);
    var expiry = mock(AuctionWindowExpiryService.class);
    var rules = mock(AuctionMatchingRulesService.class);
    when(rules.current())
        .thenReturn(
            new AuctionMatchingRules(7, Map.of(), Map.of(), List.of(), List.of(), Set.of(), 6));
    var expiries =
        java.util.stream.LongStream.rangeClosed(1, 150)
            .mapToObj(id -> new Expiry(id, TODAY.minusDays(3)))
            .toList();
    when(expiry.expiredWindows(6)).thenReturn(expiries);
    when(expiry.expire(expiries.subList(0, 100), 7L))
        .thenThrow(new IllegalStateException("lock timeout"));

    var registry = new SimpleMeterRegistry();
    new AuctionRoundFailureInferenceJob(
            inference, expiry, rules, new ScheduledTaskMetrics(registry, clock))
        .infer();

    verify(expiry).expire(expiries.subList(100, 150), 7L);
    assertThat(
            registry
                .get("greenhouse.scheduled.task.runs")
                .tags(
                    "task",
                    AuctionRoundFailureInferenceJob.METRIC_TASK,
                    "outcome",
                    "partial_failure")
                .counter()
                .count())
        .isEqualTo(1);
  }

  @Test
  void continuesWithLaterRoundsWhenOneRoundFails() {
    var service = mock(AuctionRoundFailureInferenceService.class);
    var failing = new Round(1L, TODAY.minusDays(4), TODAY.minusDays(10));
    var next = new Round(1L, TODAY.minusDays(1), TODAY.minusDays(7));
    var rules = mock(AuctionMatchingRulesService.class);
    // The job takes the round limit from the active matching rules shared with matching.
    when(rules.current())
        .thenReturn(
            new AuctionMatchingRules(1, Map.of(), Map.of(), List.of(), List.of(), Set.of(), 4));
    when(service.pendingRounds(4)).thenReturn(List.of(failing, next));
    when(service.infer(failing)).thenThrow(new IllegalStateException("lock timeout"));

    var registry = new SimpleMeterRegistry();
    new AuctionRoundFailureInferenceJob(
            service,
            mock(AuctionWindowExpiryService.class),
            rules,
            new ScheduledTaskMetrics(registry, clock))
        .infer();

    verify(service).infer(next);
    assertThat(
            registry
                .get("greenhouse.scheduled.task.runs")
                .tags(
                    "task",
                    AuctionRoundFailureInferenceJob.METRIC_TASK,
                    "outcome",
                    "partial_failure")
                .counter()
                .count())
        .isEqualTo(1);
  }

  @Test
  void registersTheJobOnlyInAnEnabledNonDemoEnvironment() {
    var runner =
        new ApplicationContextRunner()
            .withUserConfiguration(AuctionRoundFailureInferenceConfiguration.class)
            .withBean(
                AuctionRoundFailureInferenceService.class,
                () -> mock(AuctionRoundFailureInferenceService.class))
            .withBean(
                AuctionWindowExpiryService.class, () -> mock(AuctionWindowExpiryService.class))
            .withBean(
                AuctionMatchingRulesService.class, () -> mock(AuctionMatchingRulesService.class))
            .withBean(
                ScheduledTaskMetrics.class,
                () -> new ScheduledTaskMetrics(new SimpleMeterRegistry(), clock));
    runner.run(
        context -> assertThat(context).doesNotHaveBean(AuctionRoundFailureInferenceJob.class));
    runner
        .withPropertyValues("sales.auction.round-failure.enabled=true", "app.demo.enabled=true")
        .run(context -> assertThat(context).doesNotHaveBean(AuctionRoundFailureInferenceJob.class));
    runner
        .withPropertyValues("sales.auction.round-failure.enabled=true")
        .run(context -> assertThat(context).hasSingleBean(AuctionRoundFailureInferenceJob.class));
  }
}
