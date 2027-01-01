import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/shared/lib/cn";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-sm text-sm whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:border disabled:border-border disabled:bg-panel disabled:text-label [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary-strong",
        "destructive-outline":
          "border border-destructive-border bg-white text-destructive hover:bg-destructive-soft",
        outline:
          "border border-input bg-white text-foreground-subtle hover:bg-panel",
        secondary: "bg-secondary text-secondary-foreground hover:bg-accent",
        ghost:
          "text-foreground-subtle hover:bg-panel disabled:border-0 disabled:bg-transparent disabled:opacity-60",
        link: "text-primary underline-offset-4 hover:underline disabled:border-0 disabled:bg-transparent",
      },
      size: {
        default: "h-control px-4 lg:px-3",
        sm: "h-8 gap-1.5 px-3 text-xs lg:text-sm",
        lg: "h-11 px-6 text-base",
        icon: "size-control",
        "icon-sm": "size-8",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  type = "button",
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      type={asChild ? undefined : type}
      {...props}
    />
  );
}

export { Button, buttonVariants };
