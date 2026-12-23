import { memo, useLayoutEffect, useRef } from "react";
import "./clock.css";

export const FlipDigits = memo(function FlipDigits({
  value,
}: {
  value: string;
}) {
  const previous = useRef(value);
  useLayoutEffect(() => {
    previous.current = value;
  }, [value]);

  return (
    <span className="flip-digits" aria-hidden="true">
      {Array.from(value, (digit, index) => {
        // Count from the right so adding an hour digit doesn't shift the rest.
        const place = index - value.length;
        if (digit === ":") return <span key={place}>:</span>;
        const old = previous.current.at(place);
        return (
          <span
            className="flip-digit"
            data-digit={digit}
            key={`${place}-${digit}`}
          >
            {old && old !== ":" && old !== digit && (
              <span className="flip-old" data-digit={old} />
            )}
          </span>
        );
      })}
    </span>
  );
});
