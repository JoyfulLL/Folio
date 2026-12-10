import { useEffect, useMemo, useRef, useState } from 'react';
import { mdiMinus, mdiPlus } from '@mdi/js';
import { MdiIcon } from '@/app/mdi-icon';
import { cn } from '@/shared/lib/utils';
import {
    getCustomMapAnnotationLayerUrl,
    getCustomMapTileLayerUrl,
    getMapProvider,
    getTianDiTuMapAPIKey,
    getTomTomMapAPIKey,
    isMapDataFetchProxyEnabled,
} from '@/lib/server_settings';
import { getCurrentToken } from '@/lib/userstate';

const TILE_SIZE = 256;
const DEFAULT_MIN_ZOOM = 2;
const DEFAULT_MAX_ZOOM = 18;

export interface MapCoordinate {
    latitude: number;
    longitude: number;
}

interface RealTileMapProps {
    value?: MapCoordinate;
    onChange?: (value: MapCoordinate) => void;
    readonly?: boolean;
    className?: string;
    zoom?: number;
    minZoom?: number;
    maxZoom?: number;
    onZoomChange?: (zoom: number) => void;
}

const TILE_URL_TEMPLATES: Record<string, string> = {
    openstreetmap: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    openstreetmap_humanitarian: 'https://a.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png',
    opentopomap: 'https://tile.opentopomap.org/{z}/{x}/{y}.png',
    opnvkarte: 'https://tileserver.memomaps.de/tilegen/{z}/{x}/{y}.png',
    cyclosm: 'https://a.tile-cyclosm.openstreetmap.fr/cyclosm/{z}/{x}/{y}.png',
    cartodb: 'https://a.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png',
};

function longitudeToTile(longitude: number, zoom: number): number {
    return (longitude + 180) / 360 * 2 ** zoom;
}

function latitudeToTile(latitude: number, zoom: number): number {
    const radians = Math.max(-85.05112878, Math.min(85.05112878, latitude)) * Math.PI / 180;
    return (1 - Math.asinh(Math.tan(radians)) / Math.PI) / 2 * 2 ** zoom;
}

function tileToLongitude(x: number, zoom: number): number {
    return x / 2 ** zoom * 360 - 180;
}

function tileToLatitude(y: number, zoom: number): number {
    return Math.atan(Math.sinh(Math.PI * (1 - 2 * y / 2 ** zoom))) * 180 / Math.PI;
}

function mapProviderTemplate(provider: string): string | undefined {
    if (TILE_URL_TEMPLATES[provider]) return TILE_URL_TEMPLATES[provider];
    if (provider === 'tomtom') {
        const key = getTomTomMapAPIKey();
        return key ? `https://api.tomtom.com/map/1/tile/basic/main/{z}/{x}/{y}.png?key=${encodeURIComponent(key)}` : undefined;
    }
    if (provider === 'tianditu') {
        const key = getTianDiTuMapAPIKey();
        return key
            ? `https://t0.tianditu.gov.cn/vec_w/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=vec&STYLE=default&TILEMATRIXSET=w&FORMAT=tiles&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&tk=${encodeURIComponent(key)}`
            : undefined;
    }
    if (provider === 'custom') return getCustomMapTileLayerUrl() || undefined;
    return undefined;
}

function initialCoordinate(value?: MapCoordinate): MapCoordinate {
    return value ?? { latitude: 0, longitude: 0 };
}

export function RealTileMap({
    value, onChange, readonly = false, className, zoom, minZoom = DEFAULT_MIN_ZOOM, maxZoom = DEFAULT_MAX_ZOOM, onZoomChange,
}: RealTileMapProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const [size, setSize] = useState({ width: 320, height: 320 });
    const [center, setCenter] = useState<MapCoordinate>(() => initialCoordinate(value));
    const [internalZoom, setInternalZoom] = useState(() => Math.min(maxZoom, Math.max(minZoom, zoom ?? 13)));
    const [dragging, setDragging] = useState(false);
    const dragRef = useRef<{ x: number; y: number; center: MapCoordinate } | null>(null);
    const currentZoom = Math.min(maxZoom, Math.max(minZoom, zoom ?? internalZoom));

    useEffect(() => {
        if (value) setCenter(value);
    }, [value?.latitude, value?.longitude]);

    useEffect(() => {
        const element = containerRef.current;
        if (!element) return;
        const observer = new ResizeObserver(([entry]) => {
            const rect = entry?.contentRect;
            if (rect) setSize({ width: rect.width, height: rect.height });
        });
        observer.observe(element);
        return () => observer.disconnect();
    }, []);

    const provider = getMapProvider();
    const template = useMemo(() => mapProviderTemplate(provider), [provider]);
    const useProxy = isMapDataFetchProxyEnabled();
    const annotationTemplate = provider === 'custom' ? getCustomMapAnnotationLayerUrl() : undefined;

    function tileUrl(x: number, y: number, z: number, annotation = false): string {
        const wrappedX = ((x % 2 ** z) + 2 ** z) % 2 ** z;
        if (useProxy) {
            const token = getCurrentToken();
            const path = annotation ? 'annotation' : 'tile';
            return `/proxy/map/${path}/${z}/${wrappedX}/${y}.png?provider=${encodeURIComponent(provider)}${token ? `&token=${encodeURIComponent(token)}` : ''}`;
        }
        const source = annotation ? annotationTemplate : template;
        return (source ?? '')
            .replace('{z}', String(z))
            .replace('{x}', String(wrappedX))
            .replace('{y}', String(y));
    }

    function changeZoom(next: number): void {
        const clamped = Math.min(maxZoom, Math.max(minZoom, next));
        if (zoom === undefined) setInternalZoom(clamped);
        onZoomChange?.(clamped);
    }

    const tiles = useMemo(() => {
        if (!template && !useProxy) return [];
        const centerX = longitudeToTile(center.longitude, currentZoom);
        const centerY = latitudeToTile(center.latitude, currentZoom);
        const baseX = Math.floor(centerX);
        const baseY = Math.floor(centerY);
        const result: Array<{ key: string; left: number; top: number; url: string; annotationUrl?: string }> = [];

        for (let dy = -2; dy <= 2; dy++) {
            for (let dx = -2; dx <= 2; dx++) {
                const x = baseX + dx;
                const y = baseY + dy;
                if (y < 0 || y >= 2 ** currentZoom) continue;
                result.push({
                    key: `${currentZoom}-${x}-${y}`,
                    left: (x - centerX) * TILE_SIZE + size.width / 2,
                    top: (y - centerY) * TILE_SIZE + size.height / 2,
                    url: tileUrl(x, y, currentZoom),
                    annotationUrl: annotationTemplate ? tileUrl(x, y, currentZoom, true) : undefined,
                });
            }
        }
        return result;
    }, [center, currentZoom, size, template, useProxy, provider, annotationTemplate]);

    function coordinatesAt(clientX: number, clientY: number): MapCoordinate {
        const rect = containerRef.current?.getBoundingClientRect();
        if (!rect) return center;
        const centerX = longitudeToTile(center.longitude, currentZoom);
        const centerY = latitudeToTile(center.latitude, currentZoom);
        const x = centerX + (clientX - rect.left - rect.width / 2) / TILE_SIZE;
        const y = centerY + (clientY - rect.top - rect.height / 2) / TILE_SIZE;
        return { latitude: tileToLatitude(y, currentZoom), longitude: tileToLongitude(x, currentZoom) };
    }

    if (!template && !useProxy) {
        return (
            <div className={cn('real-tile-map real-tile-map--unsupported', className)}>
                <strong>Unsupported Map Provider</strong>
                <span>The configured provider ({provider || 'none'}) requires a vendor map SDK that is not available in this build.</span>
            </div>
        );
    }

    return (
        <div
            ref={containerRef}
            className={cn('real-tile-map', !readonly && 'real-tile-map--interactive', className)}
            style={{ cursor: dragging ? 'grabbing' : readonly ? 'default' : 'crosshair' }}
            onClick={(event) => {
                if (readonly || !onChange || dragging) return;
                onChange(coordinatesAt(event.clientX, event.clientY));
            }}
            onPointerDown={(event) => {
                if (readonly) return;
                dragRef.current = { x: event.clientX, y: event.clientY, center };
                setDragging(true);
                event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={(event) => {
                const drag = dragRef.current;
                if (!drag) return;
                const dx = (event.clientX - drag.x) / TILE_SIZE;
                const dy = (event.clientY - drag.y) / TILE_SIZE;
                const centerX = longitudeToTile(drag.center.longitude, currentZoom) - dx;
                const centerY = latitudeToTile(drag.center.latitude, currentZoom) - dy;
                setCenter({
                    latitude: tileToLatitude(Math.max(0, Math.min(2 ** currentZoom, centerY)), currentZoom),
                    longitude: tileToLongitude(centerX, currentZoom),
                });
            }}
            onPointerUp={(event) => {
                dragRef.current = null;
                setDragging(false);
                event.currentTarget.releasePointerCapture(event.pointerId);
            }}
            onPointerCancel={() => { dragRef.current = null; setDragging(false); }}
        >
            {tiles.map((tile) => (
                <div key={tile.key} className="real-tile-map__tile" style={{ left: tile.left, top: tile.top }}>
                    <img src={tile.url} alt="" draggable={false} loading="lazy" />
                    {tile.annotationUrl && <img className="real-tile-map__annotation" src={tile.annotationUrl} alt="" draggable={false} loading="lazy" />}
                </div>
            ))}
            {value && <span className="real-tile-map__marker" aria-hidden="true" />}
            <div className="real-tile-map__controls">
                <button type="button" aria-label="Zoom out" disabled={currentZoom <= minZoom} onClick={(event) => { event.stopPropagation(); changeZoom(currentZoom - 1); }}>
                    <MdiIcon path={mdiMinus} size={18} />
                </button>
                <button type="button" aria-label="Zoom in" disabled={currentZoom >= maxZoom} onClick={(event) => { event.stopPropagation(); changeZoom(currentZoom + 1); }}>
                    <MdiIcon path={mdiPlus} size={18} />
                </button>
            </div>
            <span className="real-tile-map__attribution">© OpenStreetMap contributors</span>
        </div>
    );
}

export function parseMapCoordinate(value?: string): MapCoordinate | undefined {
    if (!value) return undefined;
    const parts = value.split(',').map((part) => Number(part.trim()));
    if (parts.length !== 2 || parts.some((part) => !Number.isFinite(part))) return undefined;
    return { latitude: parts[0], longitude: parts[1] };
}

export function formatMapCoordinate(value?: MapCoordinate): string {
    if (!value) return '';
    return `${value.latitude.toFixed(6)},${value.longitude.toFixed(6)}`;
}
