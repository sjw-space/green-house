import { useQuery } from "@tanstack/react-query";
import { cn } from "@/shared/lib/cn";
import { NativeSelect } from "@/shared/ui/primitives/native-select";
import { auctionHousesQueryOptions } from "../../../model/salesQueryOptions";

export type AuctionHouse = { id: number; name: string };

/** Which auction house's shipments and results the matching window lists. */
export function AuctionHouseSelect({
  value,
  opened,
  disabled,
  onChange,
  className,
}: {
  value: AuctionHouse;
  /** The house the window was opened for; stays in the list even when no longer used. */
  opened: AuctionHouse;
  disabled: boolean;
  onChange: (house: AuctionHouse) => void;
  className?: string;
}) {
  const { data } = useQuery(auctionHousesQueryOptions());
  const listed = data?.content.filter(
    ({ id, active }) => active || id === opened.id,
  );
  const houses: AuctionHouse[] = listed?.some(({ id }) => id === opened.id)
    ? listed
    : [opened, ...(listed ?? [])];
  return (
    <NativeSelect
      aria-label="경매장"
      className={cn("h-9 w-auto max-w-44 px-2 font-semibold", className)}
      value={value.id}
      disabled={disabled}
      onChange={(event) => {
        const next = houses.find(({ id }) => id === Number(event.target.value));
        if (next) onChange({ id: next.id, name: next.name });
      }}
    >
      {houses.map(({ id, name }) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
    </NativeSelect>
  );
}
