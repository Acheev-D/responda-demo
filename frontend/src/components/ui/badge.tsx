import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center rounded-chip border px-2.5 py-0.5 text-2xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-primary-blue text-white",
        secondary:
          "border-transparent bg-soft-blue-grey text-text-primary",
        outline: "text-text-primary border-border",
        emergency: "border-transparent bg-emergency/10 text-emergency border border-emergency/20",
        priority: "border-transparent bg-priority/10 text-priority border border-priority/20",
        manual: "border-transparent bg-manual-review/10 text-manual-review border border-manual-review/20",
        routine: "border-transparent bg-routine/10 text-routine border border-routine/20",
        rejected: "border-transparent bg-rejected/10 text-rejected border border-rejected/20",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  )
}

export { Badge, badgeVariants }
