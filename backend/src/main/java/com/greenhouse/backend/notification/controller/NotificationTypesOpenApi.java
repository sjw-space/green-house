package com.greenhouse.backend.notification.controller;

import com.greenhouse.backend.notification.api.NotificationTypeDefinition;
import com.greenhouse.backend.notification.application.NotificationTypeRegistry;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.media.Discriminator;
import io.swagger.v3.oas.models.media.Schema;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.stereotype.Component;

/**
 * Publishes the registered notification types: {@code NotificationType} lists the codes, and {@code
 * NotificationResponse} becomes one schema per type, told apart by {@code type}, with the count and
 * attribute keys that type declares and the kinds of its target. Generated client types then fail
 * to compile on a key or target kind the type does not declare.
 */
@Component
class NotificationTypesOpenApi implements OpenApiCustomizer {

  static final String TYPE_SCHEMA = "NotificationType";
  static final String TARGET_KIND_SCHEMA = "NotificationTargetKind";
  private static final String RESPONSE_SCHEMA = "NotificationResponse";
  private static final String REF = "#/components/schemas/";

  private final NotificationTypeRegistry registry;

  NotificationTypesOpenApi(NotificationTypeRegistry registry) {
    this.registry = registry;
  }

  @Override
  @SuppressWarnings({"rawtypes", "unchecked"})
  public void customise(OpenAPI openApi) {
    if (openApi.getComponents() == null || openApi.getComponents().getSchemas() == null) return;
    Map<String, Schema> schemas = openApi.getComponents().getSchemas();
    var types = registry.all();
    schemas.put(TYPE_SCHEMA, codes(types.stream().map(type -> type.code()).toList()));
    schemas.put(
        TARGET_KIND_SCHEMA,
        codes(
            types.stream()
                .flatMap(type -> type.targetKinds().stream())
                .distinct()
                .sorted()
                .toList()));
    Schema targetState = schemas.get("NotificationTargetStateResponse");
    if (targetState != null && targetState.getProperties() != null)
      targetState.getProperties().put("kind", ref(TARGET_KIND_SCHEMA));

    Schema preference = schemas.get("PushTypePreference");
    if (preference != null && preference.getProperties() != null)
      preference.getProperties().put("type", ref(TYPE_SCHEMA));
    var preferencePath = openApi.getPaths().get("/api/push/preferences/{type}");
    if (preferencePath != null && preferencePath.getPut() != null)
      preferencePath.getPut().getParameters().stream()
          .filter(parameter -> "type".equals(parameter.getName()))
          .forEach(parameter -> parameter.setSchema(ref(TYPE_SCHEMA)));

    Schema response = schemas.get(RESPONSE_SCHEMA);
    if (response == null || response.getProperties() == null) return;
    var variants = new ArrayList<Schema>();
    var mapping = new LinkedHashMap<String, String>();
    for (var type : types) {
      String name = RESPONSE_SCHEMA + pascal(type.code());
      schemas.put(name, variant(response, type));
      variants.add(ref(name));
      mapping.put(type.code(), REF + name);
    }
    schemas.put(
        RESPONSE_SCHEMA,
        new Schema<>()
            .oneOf((List) variants)
            .discriminator(new Discriminator().propertyName("type").mapping(mapping)));
  }

  @SuppressWarnings({"rawtypes", "unchecked"})
  private static Schema variant(Schema base, NotificationTypeDefinition type) {
    Map<String, Schema> properties = new LinkedHashMap<>(base.getProperties());
    properties.put("type", codes(List.of(type.code())));
    var counts = object();
    type.countKeys().forEach(key -> counts.addProperty(key, number()).addRequiredItem(key));
    properties.put("counts", counts);
    var attributes = object();
    type.attributeKeys()
        .forEach(
            (key, required) -> {
              attributes.addProperty(key, string());
              if (required) attributes.addRequiredItem(key);
            });
    properties.put("attributes", attributes);
    properties.put("target", target(type));
    var schema = object();
    schema.setProperties(properties);
    schema.setRequired(List.of("type", "counts", "attributes"));
    return schema;
  }

  /** The only target, when there is one; always null for types that point at nothing. */
  private static Schema<Object> target(NotificationTypeDefinition type) {
    var schema = object();
    if (type.targetKinds().isEmpty()) {
      schema.setType(null);
      schema.setTypes(Set.of("null"));
      schema.setAdditionalProperties(null);
      return schema;
    }
    schema.setTypes(new LinkedHashSet<>(List.of("object", "null")));
    schema.addProperty("kind", codes(List.copyOf(type.targetKinds())));
    schema.addProperty("ref", string());
    schema.setRequired(List.of("kind", "ref"));
    return schema;
  }

  private static Schema<Object> object() {
    var schema = new Schema<Object>();
    schema.setType("object");
    schema.setTypes(Set.of("object"));
    schema.setAdditionalProperties(false);
    return schema;
  }

  private static Schema<String> string() {
    var schema = new Schema<String>();
    schema.setType("string");
    schema.setTypes(Set.of("string"));
    return schema;
  }

  private static Schema<String> codes(List<String> values) {
    var schema = string();
    schema.setEnum(values);
    return schema;
  }

  private static Schema<Object> number() {
    var schema = new Schema<Object>();
    schema.setType("integer");
    schema.setTypes(Set.of("integer"));
    schema.setFormat("int64");
    return schema;
  }

  @SuppressWarnings("rawtypes")
  private static Schema ref(String name) {
    return new Schema<>().$ref(REF + name);
  }

  private static String pascal(String code) {
    var result = new StringBuilder();
    for (String part : code.toLowerCase().split("_"))
      result.append(Character.toUpperCase(part.charAt(0))).append(part.substring(1));
    return result.toString();
  }
}
