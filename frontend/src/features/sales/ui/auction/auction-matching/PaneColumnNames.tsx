/** Names the two-line columns for screen readers; on screen the rows explain themselves. */
export function PaneColumnNames({ names }: { names: string[] }) {
  return (
    <thead className="sticky top-0">
      <tr>
        {names.map((name) => (
          <th key={name} scope="col" className="relative h-0 p-0">
            <span className="sr-only">{name}</span>
          </th>
        ))}
      </tr>
    </thead>
  );
}
