import { cn, formatIDR } from '@/lib/utils';

export function MoneyText({
    amount,
    withSign = false,
    compact = false,
    className = '',
    as: Component = 'span',
}) {
    return (
        <Component className={cn('font-sans tabular-nums tracking-tight', className)}>
            {formatIDR(amount, { withSign, compact })}
        </Component>
    );
}
