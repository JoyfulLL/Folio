import { useEffect, useState } from 'react';
import { useSettingsStore } from '@/stores/settings';

const MOBILE_VIEWPORT_QUERY = '(max-width: 767px)';

function matchesMobileViewport(): boolean {
    return typeof window !== 'undefined' && window.matchMedia(MOBILE_VIEWPORT_QUERY).matches;
}

export function useViewportMobile(): boolean {
    const [mobile, setMobile] = useState(matchesMobileViewport);

    useEffect(() => {
        const media = window.matchMedia(MOBILE_VIEWPORT_QUERY);
        const onChange = (event: MediaQueryListEvent) => setMobile(event.matches);

        setMobile(media.matches);
        media.addEventListener('change', onChange);
        return () => media.removeEventListener('change', onChange);
    }, []);

    return mobile;
}

export function useMobileUi(): boolean {
    const viewportMobile = useViewportMobile();
    const mobilePreview = useSettingsStore((state) => state.mobilePreview);
    const forceDesktop = useSettingsStore((state) => state.forceDesktop);
    return forceDesktop ? false : viewportMobile || mobilePreview;
}
