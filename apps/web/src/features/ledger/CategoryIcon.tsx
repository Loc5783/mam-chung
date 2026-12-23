import { Ellipsis } from "lucide-react";
import { iconsByName } from "./icons";
/** A category's icon: one from the library by name, or an emoji as it is. */
export function CategoryIcon({
  name,
  size = 18,
}: {
  name: string;
  size?: number;
}) {
  const Icon = iconsByName.get(name);
  if (!Icon && !/^\w+$/.test(name))
    return (
      <span
        className="emoji-icon"
        style={{ fontSize: size }}
        aria-hidden="true"
      >
        {name}
      </span>
    );
  const Shown = Icon ?? Ellipsis;
  return <Shown size={size} aria-hidden="true" />;
}
