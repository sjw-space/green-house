package com.greenhouse.backend.ai;

import static org.mockito.Mockito.*;

import com.greenhouse.backend.common.search.NameIndex;
import com.greenhouse.backend.farm.api.variety.VarietySearchApi;
import com.greenhouse.backend.sales.api.partner.BusinessPartnerQueryApi;
import java.util.List;
import java.util.stream.Stream;

/** Name lookups answering from a fixed list of registered entries. */
public final class RegisteredNames {
  private RegisteredNames() {}

  public static VarietySearchApi varieties(VarietySearchApi.Option... options) {
    var api = mock(VarietySearchApi.class);
    lenient()
        .when(api.openNameIndex())
        .thenReturn(
            new NameIndex<>(
                Stream.of(options)
                    .map(o -> new NameIndex.Entry<>(o, o.name(), List.<String>of()))
                    .toList()));
    return api;
  }

  public static BusinessPartnerQueryApi partners(BusinessPartnerQueryApi.Option... options) {
    var api = mock(BusinessPartnerQueryApi.class);
    lenient()
        .when(api.openNameIndex())
        .thenReturn(
            new NameIndex<>(
                Stream.of(options)
                    .map(o -> new NameIndex.Entry<>(o, o.name(), List.<String>of()))
                    .toList()));
    return api;
  }
}
