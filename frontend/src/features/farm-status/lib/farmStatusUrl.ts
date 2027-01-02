import type { FarmStatusTargetType } from "@/entities/farm/types";

/** What the phone summary panel shows: a place in the farm and, inside it, one orchid group. */
export type FarmStatusTarget = {
  type: FarmStatusTargetType;
  id: number;
  orchidGroupId: number | null;
};

type ReadableParams = Pick<URLSearchParams, "get">;

const ORCHID_GROUP_PARAM = "orchidGroupId";
const TARGET_PARAMS = {
  HOUSE: "houseId",
  PHYSICAL_BED: "physicalBedId",
  BED_ZONE: "bedZoneId",
} as const satisfies Record<FarmStatusTargetType, string>;

function readId(params: ReadableParams, name: string) {
  const value = Number(params.get(name));
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}

function writeValue(
  params: URLSearchParams,
  name: string,
  value: string | null,
) {
  if (value == null) params.delete(name);
  else params.set(name, value);
}

export function readTarget(params: ReadableParams): FarmStatusTarget | null {
  for (const type of ["BED_ZONE", "PHYSICAL_BED", "HOUSE"] as const) {
    const id = readId(params, TARGET_PARAMS[type]);
    if (id != null)
      return { type, id, orchidGroupId: readId(params, ORCHID_GROUP_PARAM) };
  }
  return null;
}

export function writeTarget(
  params: URLSearchParams,
  target: FarmStatusTarget | null,
) {
  for (const name of Object.values(TARGET_PARAMS)) params.delete(name);
  if (target) params.set(TARGET_PARAMS[target.type], String(target.id));
  writeValue(
    params,
    ORCHID_GROUP_PARAM,
    target?.orchidGroupId == null ? null : String(target.orchidGroupId),
  );
}

export function targetKey(target: FarmStatusTarget | null) {
  return target
    ? `${target.type}:${target.id}:${target.orchidGroupId ?? ""}`
    : null;
}
