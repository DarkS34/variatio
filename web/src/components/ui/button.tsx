import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes, Ref } from "react";

import { cn } from "@/lib/utils";

import { FUNCTION_TONE } from "./tone";

const buttonVariants = cva(
  "pressable inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-body font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        // The ink as a FILL (`--ink`), not the ink as text (`--primary`): in dark the text ink
        // is a pale sea, and a control filled with it was a white block.
        default: "bg-ink text-ink-foreground hover:bg-[color-mix(in_oklab,var(--ink)_88%,var(--ink-foreground))]",
        attention:
          "bg-attention-fill text-attention-fill-foreground hover:bg-[color-mix(in_oklab,var(--attention-fill)_90%,var(--attention-fill-foreground))]",
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        // The functions' colour, for a control outside a function's screen that opens it —
        // «Trabajar con el tutor». Its door's colour as text (`FUNCTION_TONE`) inside an inset
        // ring, never a fill: it sits on every saved exercise, and filled it was the loudest
        // thing on the screen, competing with the one action the screen asks for. The ring is
        // the button's own — a door in the bar is a word, a button needs an edge. Never inside
        // the function's screen, where "act here" stays the attention's.
        function: `${FUNCTION_TONE.face} ${FUNCTION_TONE.hover} ring-1 ring-inset ring-[color-mix(in_oklab,var(--function)_45%,transparent)]`,
        outline: "border border-input bg-card hover:bg-accent hover:text-accent-foreground",
        secondary: "bg-sunk text-secondary-foreground hover:bg-accent",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        link: "text-attention underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 rounded-md px-3 text-small",
        lg: "h-11 rounded-lg px-6",
        // The one move a screen leads to — "Continuar al Paso N", "Comenzar construcción":
        // a size for a button that is the decision, not one of several controls.
        xl: "min-h-12 max-w-full whitespace-normal px-5 py-2 text-body font-semibold [&_svg]:size-5",
        icon: "h-9 w-9",
        "icon-sm": "h-7 w-7 [&_svg]:size-3.5",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  /** Reaches the `<button>` itself, as a radio group's keyboard needs (`ui/radio.ts`). */
  ref?: Ref<HTMLButtonElement>;
}

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <button className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

export { buttonVariants };
