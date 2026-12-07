import type { CSSProperties } from 'react';

interface MdiIconProps {
    path: string;
    size?: number;
    className?: string;
    style?: CSSProperties;
}

export function MdiIcon({ path, size = 24, className, style }: MdiIconProps) {
    return (
        <svg
            className={className}
            style={style}
            width={size}
            height={size}
            viewBox="0 0 24 24"
            aria-hidden="true"
            focusable="false"
        >
            <path d={path} fill="currentColor" />
        </svg>
    );
}
