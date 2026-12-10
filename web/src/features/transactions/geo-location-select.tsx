import { useState } from 'react';
import { mdiCloseCircleOutline, mdiMapMarkerOutline } from '@mdi/js';
import { MdiIcon } from '@/app/mdi-icon';
import { Menu } from '@/shared/components/menu';
import { showSnackbarMessage } from '@/shared/components/snackbar';

interface GeoLocationSelectProps {
    value: string;
    onChange: (value: string) => void;
    disabled?: boolean;
}

type LocationStatus = 'idle' | 'getting' | 'error';

export function GeoLocationSelect({ value, onChange, disabled = false }: GeoLocationSelectProps) {
    const [status, setStatus] = useState<LocationStatus>('idle');

    function updateLocation(): void {
        if (!navigator.geolocation) {
            showSnackbarMessage('Geographic location is not supported by this browser');
            setStatus('error');
            return;
        }

        setStatus('getting');
        navigator.geolocation.getCurrentPosition(
            (position) => {
                const latitude = position.coords.latitude.toFixed(6);
                const longitude = position.coords.longitude.toFixed(6);
                onChange(`${latitude},${longitude}`);
                setStatus('idle');
                showSnackbarMessage('Geographic location updated');
            },
            () => {
                setStatus('error');
                showSnackbarMessage('Unable to get geographic location');
            },
            { enableHighAccuracy: true, timeout: 15000 },
        );
    }

    const displayValue = value
        ? `(${value})`
        : status === 'getting'
            ? 'Getting geographic location…'
            : status === 'error'
                ? 'Geographic location unavailable'
                : 'Not set';

    return (
        <Menu
            portal
            matchTriggerWidth
            className="w-full"
            panelClassName="folio-geo-picker__panel"
            trigger={({ toggle }) => (
                <button
                    type="button"
                    className="folio-select folio-select--button"
                    disabled={disabled}
                    aria-label="Geographic Location"
                    onClick={toggle}
                >
                    <span className="text-truncate">{displayValue}</span>
                </button>
            )}
        >
            {(close) => (
                <div className="folio-geo-picker">
                    <button
                        type="button"
                        className="folio-menu__item"
                        onClick={() => {
                            close();
                            updateLocation();
                        }}
                    >
                        <MdiIcon path={mdiMapMarkerOutline} size={18} /> Update Geographic Location
                    </button>
                    <button
                        type="button"
                        className="folio-menu__item"
                        onClick={() => {
                            onChange('');
                            setStatus('idle');
                            close();
                        }}
                    >
                        <MdiIcon path={mdiCloseCircleOutline} size={18} /> Clear Geographic Location
                    </button>
                </div>
            )}
        </Menu>
    );
}
