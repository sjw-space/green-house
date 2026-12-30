package com.greenhouse.backend.ai.slip.application;

import static org.mockito.Mockito.*;

import com.greenhouse.backend.ai.slip.application.port.out.AgentRuntimePort;
import com.greenhouse.backend.ai.tool.application.AgentToolGateway;
import com.greenhouse.backend.common.search.NameIndex;
import com.greenhouse.backend.farm.api.variety.VarietySearchApi;
import com.greenhouse.backend.sales.api.document.DirectPriceHistoryApi;
import com.greenhouse.backend.sales.api.partner.BusinessPartnerQueryApi;
import jakarta.validation.Validation;
import jakarta.validation.ValidatorFactory;
import java.time.Clock;
import java.util.Map;
import java.util.stream.Stream;

/** Runs a stored model answer through the production server rules without a model or a database. */
public final class SlipReplayExecutor implements AutoCloseable {
  private final AgentToolGateway tools;
  private final SlipExtractionService service;
  private final ValidatorFactory validators = Validation.buildDefaultValidatorFactory();
  private final Map<Long, String> varietyNames;
  private final Map<Long, String> partnerNames;

  /** The name maps give a query that finds each registered entry by its ID. */
  public SlipReplayExecutor(
      NameIndex<VarietySearchApi.Option> varieties,
      NameIndex<BusinessPartnerQueryApi.Option> partners,
      Map<Long, String> varietyNames,
      Map<Long, String> partnerNames,
      DirectPriceHistoryApi priceHistory) {
    var varietySearch = mock(VarietySearchApi.class);
    when(varietySearch.openNameIndex()).thenReturn(varieties);
    var partnerSearch = mock(BusinessPartnerQueryApi.class);
    when(partnerSearch.openNameIndex()).thenReturn(partners);
    this.varietyNames = varietyNames;
    this.partnerNames = partnerNames;
    tools = new AgentToolGateway(varietySearch, partnerSearch, Clock.systemUTC(), 300, 600);
    service =
        new SlipExtractionService(
            mock(AgentRuntimePort.class), tools, validators.getValidator(), priceHistory, 0);
  }

  public SlipExtractionResult run(SlipModelResult reading) {
    try (var scope = tools.open("replay", "replay")) {
      // The stored answer carries only the chosen IDs, so repeat lookups that return them.
      String authorization = "Bearer " + scope.token();
      Stream.ofNullable(partnerNames.get(reading.partnerId()))
          .forEach(name -> tools.execute(authorization, "search_partners", query(name)));
      reading.items().stream()
          .map(item -> varietyNames.get(item.varietyId()))
          .flatMap(Stream::ofNullable)
          .distinct()
          .forEach(name -> tools.execute(authorization, "search_varieties", query(name)));
      return service.validate("replay", reading, scope);
    }
  }

  private static AgentToolGateway.Arguments query(String name) {
    return new AgentToolGateway.Arguments(name, null, null);
  }

  @Override
  public void close() {
    validators.close();
  }
}
