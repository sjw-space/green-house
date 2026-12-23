import type { FarmStatusTargetType } from "@/entities/farm/types";
import type { FarmStatusColorMode, FarmStatusLayoutMode } from "../model/types";

/** What the phone summary panel shows: a place in the farm and, inside it, one orchid group. */
export type FarmStatusTarget = {
  type: FarmStatusTargetType;
  id: number;
  orchidGroupId: number | null;
};

type ReadableParams = Pick<URLSearchParams, "get">;

const LAYOUT_PARAM = "layout";
const COLOR_PARAM = "color";
const ORCHID_GROUP_PARAM = "orchidGroupId";
const TARGET_PARAMS = {
  HOUSE: "houseId",
  PHYSICAL_BED: "physicalBedId",
  BED_ZONE: "bedZoneId",
} as const satisfies Record<FarmStatusTargetType, string>;
const LAYOUT_VALUES = { NORMALIZED: null, ACTUAL: "actual" } as const;
const COLOR_VALUES = { STATUS: null, VARIETY: "variety", AGE: "age" } as const;

function readId(params: ReadableParams, name: string) {
  const value = Number(params.get(name));
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}

function readMode<T extends string>(
  values: Record<T, string | null>,
  fallback: T,
  value: string | null,
) {
  const modes = Object.keys(values) as T[];
  return modes.find((mode) => value && values[mode] === value) ?? fallback;
}

function writeValue(
  params: URLSearchParams,
  name: string,
  value: string | null,
) {
  if (value == null) params.delete(name);
  else params.set(name, value);
}

export function readLayoutMode(params: ReadableParams): FarmStatusLayoutMode {
  return readMode<FarmStatusLayoutMode>(
    LAYOUT_VALUES,
    "NORMALIZED",
    params.get(LAYOUT_PARAM),
  );
}

export function writeLayoutMode(
  params: URLSearchParams,
  mode: FarmStatusLayoutMode,
) {
  writeValue(params, LAYOUT_PARAM, LAYOUT_VALUES[mode]);
}

export function readColorMode(params: ReadableParams): FarmStatusColorMode {
  return readMode<FarmStatusColorMode>(
    COLOR_VALUES,
    "STATUS",
    params.get(COLOR_PARAM),
  );
}

export function writeColorMode(
  params: URLSearchParams,
  mode: FarmStatusColorMode,
) {
  writeValue(params, COLOR_PARAM, COLOR_VALUES[mode]);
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
