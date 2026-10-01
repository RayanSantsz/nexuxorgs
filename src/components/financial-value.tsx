import type { HTMLAttributes } from "react";
import { useUI } from "./ui-context";

type FinancialValueProps = Omit<HTMLAttributes<HTMLSpanElement>, "children"> & {
  value: string | number;
};

/** Displays a monetary value while respecting the global privacy toggle. */
export function FinancialValue({ value, className, ...props }: FinancialValueProps) {
  const { hideFinancialValues } = useUI();
  const displayValue = hideFinancialValues ? "••••" : String(value);

  return (
    <span
      {...props}
      data-financial-value="true"
      className={className}
      aria-label={hideFinancialValues ? "Valor oculto" : String(value)}
    >
      {displayValue}
    </span>
  );
}
