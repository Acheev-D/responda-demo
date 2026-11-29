import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[12px] text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8065E8] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 min-h-[44px] active:scale-[0.98]',
  {
    variants: {
      variant: {
        default: 'bg-[#292344] text-white hover:bg-[#8065E8] shadow-sm',
        coral: 'bg-[#FF806E] text-[#292344] font-semibold hover:bg-[#ff6c57] shadow-sm',
        violet: 'bg-[#8065E8] text-white hover:bg-[#6e52db] shadow-sm',
        emerald: 'bg-[#8065E8] text-white hover:bg-[#6e52db] shadow-sm',
        teal: 'bg-[#91C8F5] text-[#292344] font-semibold hover:bg-[#74b9f2] shadow-sm',
        destructive: 'bg-emergency text-white hover:bg-[#B42318] shadow-sm',
        outline: 'border border-[#E6DFEE] bg-surface text-[#292344] hover:bg-[#EAE4FF]/70 hover:border-[#8065E8]',
        secondary: 'bg-[#EAE4FF] text-[#292344] hover:bg-[#dcd2ff]',
        ghost: 'text-[#55536B] hover:bg-[#EAE4FF]/60 hover:text-[#292344]',
        link: 'text-[#8065E8] underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-11 px-5 py-2.5',
        sm: 'h-11 px-4 text-xs',
        lg: 'h-12 px-6 text-base',
        icon: 'h-11 w-11',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => {
    return (
      <button
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = 'Button'

export { Button, buttonVariants }
