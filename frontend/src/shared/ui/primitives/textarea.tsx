"use client";

import * as React from "react";
import { cn } from "@/shared/lib/cn";
import { useFieldPlaceholder } from "@/shared/ui/CardFields";
import { controlClassName } from "./input";

function Textarea({
  className,
  placeholder,
  ...props
}: React.ComponentProps<"textarea">) {
  const fieldPlaceholder = useFieldPlaceholder(props.disabled);
  return (
    <textarea
      data-slot="textarea"
      data-control
      placeholder={placeholder ?? fieldPlaceholder}
      className={cn(controlClassName, "min-h-20 py-2", className)}
      {...props}
    />
  );
}

export { Textarea };
