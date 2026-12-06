import * as React from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const alertVariants = cva(
  'relative w-full rounded-xl border p-4 text-sm [&>svg]:absolute [&>svg]:left-4 [&>svg]:top-4 [&>svg+div]:pl-7',
  {
    variants: {
      variant: {
        default: 'bg-background text-foreground',
        success: 'border-emerald-200 bg-emerald-50/90 text-emerald-900 [&>svg]:text-emerald-600 dark:border-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200 dark:[&>svg]:text-emerald-400',
        destructive: 'border-rose-200 bg-rose-50/90 text-rose-900 [&>svg]:text-rose-600 dark:border-rose-800 dark:bg-rose-950/70 dark:text-rose-200 dark:[&>svg]:text-rose-400',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

const Alert = React.forwardRef(({ className, variant, ...props }, ref) => (
  <div ref={ref} role="alert" className={cn(alertVariants({ variant }), className)} {...props} />
));
Alert.displayName = 'Alert';

const AlertDescription = React.forwardRef(({ className, ...props }, ref) => (
  <div ref={ref} className={cn('text-sm opacity-90', className)} {...props} />
));
AlertDescription.displayName = 'AlertDescription';

export { Alert, AlertDescription };
