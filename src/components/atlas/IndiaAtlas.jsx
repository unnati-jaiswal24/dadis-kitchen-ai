import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { INDIA_VIEW, buildGeoJsonArc } from '../../data/destinationRegistry';
import { GRATICULE_GEOJSON, INDIA_GEOJSON } from '../../data/indiaAtlas';

const ROUTE_SOURCE_ID = 'travel-route-source';
const ROUTE_LAYER_ID = 'travel-route-layer';

/**
 * IndiaAtlas — 100% locally hosted MapLibre GL JS atlas (no CARTO, no API keys).
 * Renders India polygon, vintage graticule grid, animated curved travel path,
 * and continuous camera flyTo between destinations.
 */
export default function IndiaAtlas({
  destinations,
  selectedDestination,
  onSelectDestination,
  resetCounter = 0,
  flightActive = false,
  journeyId = 0,
  onArrive,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const loadedRef = useRef(false);
  const markersRef = useRef([]);
  const onArriveRef = useRef(onArrive);
  useEffect(() => { onArriveRef.current = onArrive; }, [onArrive]);
  const [webglError, setWebglError] = useState(false);

  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Initialize MapLibre GL map with 100% local GeoJSON style
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    try {
      const map = new maplibregl.Map({
        container: containerRef.current,
        style: {
          version: 8,
          sources: {
            graticule: {
              type: 'geojson',
              data: GRATICULE_GEOJSON,
            },
            india: {
              type: 'geojson',
              data: INDIA_GEOJSON,
            },
            [ROUTE_SOURCE_ID]: {
              type: 'geojson',
              data: { type: 'FeatureCollection', features: [] },
            },
          },
          layers: [
            {
              id: 'ocean-bg',
              type: 'background',
              paint: {
                'background-color': '#EAE0CE',
              },
            },
            {
              id: 'graticule-lines',
              type: 'line',
              source: 'graticule',
              paint: {
                'line-color': '#CBB89D',
                'line-width': 0.8,
                'line-opacity': 0.55,
              },
            },
            {
              id: 'india-fill',
              type: 'fill',
              source: 'india',
              paint: {
                'fill-color': '#F6EEDF',
                'fill-opacity': 0.96,
              },
            },
            {
              id: 'india-border',
              type: 'line',
              source: 'india',
              paint: {
                'line-color': '#A94E30',
                'line-width': 2.2,
                'line-opacity': 0.85,
              },
            },
            {
              id: ROUTE_LAYER_ID,
              type: 'line',
              source: ROUTE_SOURCE_ID,
              layout: {
                'line-cap': 'round',
                'line-join': 'round',
              },
              paint: {
                'line-color': '#A94E30',
                'line-width': 3.2,
                'line-dasharray': [2, 2],
                'line-opacity': 0.92,
              },
            },
          ],
        },
        center: INDIA_VIEW.center,
        zoom: INDIA_VIEW.zoom,
        pitch: INDIA_VIEW.pitch,
        bearing: INDIA_VIEW.bearing,
        attributionControl: false,
      });

      map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'top-right');

      map.on('load', () => {
        loadedRef.current = true;
      });

      mapRef.current = map;
      const observer = new ResizeObserver(() => map.resize());
      observer.observe(containerRef.current);
      map.once('remove', () => observer.disconnect());
    } catch {
      setWebglError(true);
    }

    return () => {
      loadedRef.current = false;
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // Render interactive city markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    destinations.forEach((dest) => {
      const isActive = selectedDestination?.id === dest.id;
      const el = document.createElement('button');
      el.type = 'button';
      el.setAttribute('aria-label', `${dest.city}, ${dest.state} — ${dest.title}`);
      el.className = 'flex items-center gap-1.5 cursor-pointer focus:outline-none';
      el.innerHTML = `
        <span style="
          width:${isActive ? '18px' : '12px'};
          height:${isActive ? '18px' : '12px'};
          border-radius:9999px;
          background:${isActive ? '#A94E30' : '#302017'};
          border:2.5px solid #F6EEDF;
          box-shadow:0 0 0 ${isActive ? '7px rgba(214,164,85,0.48)' : '3px rgba(169,78,48,0.2)'};
          transition:all 0.25s ease;
          display:inline-block;
        "></span>
        <span style="
          font-family:'Cormorant Garamond',Georgia,serif;
          font-size:14px;
          font-weight:${isActive ? '600' : '500'};
          color:#302017;
          background:rgba(246,238,223,0.94);
          padding:1px 8px;
          border:1px solid #D8C7AE;
          white-space:nowrap;
        ">${dest.city}</span>
      `;
      el.addEventListener('click', () => onSelectDestination(dest));

      const marker = new maplibregl.Marker({ element: el, anchor: 'left' })
        .setLngLat(dest.coordinates)
        .addTo(map);
      markersRef.current.push(marker);
    });
  }, [destinations, selectedDestination, onSelectDestination]);

  // Synchronize the sequence with the actual camera, including pause and replay.
  useEffect(() => {
    if (!selectedDestination || !flightActive) return;
    if (webglError) {
      onArriveRef.current?.(journeyId);
      return;
    }
    const map = mapRef.current;
    if (!map) return;
    let cancelled = false;
    let frame;
    const arrived = () => {
      const center = map.getCenter();
      const [lng, lat] = selectedDestination.coordinates;
      if (!cancelled && Math.abs(center.lng - lng) < 0.01 && Math.abs(center.lat - lat) < 0.01) {
        onArriveRef.current?.(journeyId);
      }
    };
    const executeFlight = () => {
      if (cancelled) return;
      map.stop();
      map.resize();
      map.dragPan.disable();
      map.scrollZoom.disable();
      map.doubleClickZoom.disable();
      map.touchZoomRotate.disable();
      const center = map.getCenter();
      const toCoord = selectedDestination.coordinates;
      map.getSource(ROUTE_SOURCE_ID)?.setData(buildGeoJsonArc([center.lng, center.lat], toCoord));
      map.on('moveend', arrived);
      map.flyTo({
        center: toCoord,
        zoom: 6.8,
        pitch: reducedMotion ? 0 : 35,
        bearing: reducedMotion ? 0 : selectedDestination.bearing ?? 0,
        curve: 1.4,
        duration: reducedMotion ? 0 : 3200,
      });
      if (reducedMotion) arrived();
    };
    const schedule = () => { frame = requestAnimationFrame(executeFlight); };
    if (loadedRef.current) schedule();
    else map.once('load', schedule);
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      map.off('load', schedule);
      map.off('moveend', arrived);
      map.stop();
      map.dragPan.enable();
      map.scrollZoom.enable();
      map.doubleClickZoom.enable();
      map.touchZoomRotate.enable();
    };
  }, [selectedDestination, flightActive, journeyId, reducedMotion, webglError]);

  // Reset to full India view
  useEffect(() => {
    if (resetCounter === 0) return;
    const map = mapRef.current;
    if (!map) return;

    const source = map.getSource(ROUTE_SOURCE_ID);
    if (source) {
      source.setData({ type: 'FeatureCollection', features: [] });
    }

    map.stop();
    map.flyTo({
      center: INDIA_VIEW.center,
      zoom: INDIA_VIEW.zoom,
      pitch: INDIA_VIEW.pitch,
      bearing: INDIA_VIEW.bearing,
      duration: reducedMotion ? 0 : 1800,
      essential: true,
    });

  }, [resetCounter, reducedMotion]);

  if (webglError) {
    return (
      <div className="flex h-full min-h-[420px] items-center justify-center border border-[#D8C7AE] bg-[#EFE4D0] p-8 text-center">
        <div>
          <p className="font-serif text-2xl text-[#302017]">Interactive map unavailable</p>
          <p className="mt-2 text-sm text-[#5A463B]">
            Your browser could not initialize WebGL. Select any recipe from the list to explore its story.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="h-full w-full bg-[#EAE0CE]"
    />
  );
}
