import type { JSX } from "@solidjs/web";

export function BrandMark(props: { readonly size?: number } = {}): JSX.Element {
    const size = () => props.size ?? 24;
    return (
        <svg
            width={size()}
            height={size()}
            viewBox="0 0 64 64"
            fill="none"
            aria-hidden="true"
        >
            <path
                fill-rule="evenodd"
                clip-rule="evenodd"
                fill="var(--colors-primary)"
                d="M17 2H47A15 15 0 0 1 62 17V47A15 15 0 0 1 47 62H17A15 15 0 0 1 2 47V17A15 15 0 0 1 17 2ZM13.5 51V29.5C13.5 19.5 19 14.5 28.5 14.5H50.5C48.5 21.5 44.5 25 38.5 25H29C23.5 25 21.5 27.5 21.5 33V49.2C21.5 50.2 20.7 51 19.7 51H13.5ZM26.5 51V36.5C26.5 31 29.5 28.5 35 28.5H50.5C48.5 35.5 44.5 39 38.5 39H34.5C32.2 39 31 40.3 31 42.8V45.5C31 48.6 29.2 50.5 26.5 51Z"
            />
        </svg>
    );
}
