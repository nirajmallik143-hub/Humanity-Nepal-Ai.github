import React, { useState, useEffect, useCallback } from 'react';
import {
  APIProvider,
  Map,
  AdvancedMarker,
  Pin,
  InfoWindow,
  useMap,
  useMapsLibrary,
  useAdvancedMarkerRef,
} from '@vis.gl/react-google-maps';

interface LearningPlace {
  id: string;
  name: string;
  address: string;
  location: { lat: number; lng: number };
  rating?: number | null;
}

interface GlobalLearningMapProps {
  language: string;
  savedHubs: Array<{ id: string; hubName: string; region: string; lat: number; lng: number }>;
  onSaveHub: (hub: { hubName: string; region: string; lat: number; lng: number }) => Promise<void>;
}

const REGION_PRESETS = [
  { label: 'Nepal (Kathmandu)', query: 'Universities and public science libraries in Kathmandu, Nepal', center: { lat: 27.7172, lng: 85.324 }, region: 'NP' },
  { label: 'Japan (Tokyo)', query: 'Universities and science museums in Tokyo, Japan', center: { lat: 35.6762, lng: 139.6503 }, region: 'JP' },
  { label: 'UK (Cambridge)', query: 'Universities and libraries in Cambridge, UK', center: { lat: 52.2053, lng: 0.1218 }, region: 'GB' },
  { label: 'UAE (Dubai)', query: 'Universities and knowledge libraries in Dubai, UAE', center: { lat: 25.2048, lng: 55.2708 }, region: 'AE' },
];

function checkQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  if (
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('QuotaExceeded') ||
    msg.includes('OverQuotaMapError') ||
    msg.includes('429')
  ) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    return true;
  }
  return false;
}

const PlaceMarkerWithInfo: React.FC<{
  place: LearningPlace;
  isSelected: boolean;
  onSelect: (p: LearningPlace) => void;
  onClose: () => void;
  onSave: (p: LearningPlace) => void;
  onRouteTo: (p: LearningPlace) => void;
}> = ({ place, isSelected, onSelect, onClose, onSave, onRouteTo }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={place.location}
        title={place.name}
        onClick={() => onSelect(place)}
      >
        <Pin background="#00D4FF" borderColor="#0284C7" glyphColor="#06101F" />
      </AdvancedMarker>
      {isSelected && marker && (
        <InfoWindow anchor={marker} maxWidth={260} onCloseClick={onClose}>
          <div className="p-1 text-slate-900 space-y-2">
            <h4 className="font-bold text-xs leading-snug">{place.name}</h4>
            <p className="text-[11px] text-slate-600 leading-snug">{place.address}</p>
            {typeof place.rating === 'number' && (
              <p className="text-[11px] font-semibold text-amber-700">Rating: {place.rating} / 5</p>
            )}
            <div className="flex gap-1.5 pt-1">
              <button
                onClick={() => onSave(place)}
                className="px-2.5 py-1 rounded bg-cyan-600 text-white text-[11px] font-semibold hover:bg-cyan-500"
              >
                Save Hub
              </button>
              <button
                onClick={() => onRouteTo(place)}
                className="px-2.5 py-1 rounded bg-slate-800 text-white text-[11px] font-semibold hover:bg-slate-700"
              >
                Directions
              </button>
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

const MapWorkspaceInner: React.FC<{
  regionPreset: (typeof REGION_PRESETS)[number];
  searchQuery: string;
  onSaveHub: (hub: { hubName: string; region: string; lat: number; lng: number }) => Promise<void>;
}> = ({ regionPreset, searchQuery, onSaveHub }) => {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const routesLib = useMapsLibrary('routes');

  const [places, setPlaces] = useState<LearningPlace[]>([]);
  const [selectedPlace, setSelectedPlace] = useState<LearningPlace | null>(null);
  const [searching, setSearching] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [routeSummary, setRouteSummary] = useState<string | null>(null);
  const [activePolyline, setActivePolyline] = useState<{ setMap: (m: any) => void } | null>(null);

  const runPlaceSearch = useCallback(
    async (textQuery: string, centerBias: { lat: number; lng: number }) => {
      if (!placesLib) return;
      setSearching(true);
      setStatusError(null);
      try {
        const { places: found } = await (placesLib as any).Place.searchByText({
          textQuery,
          fields: ['id', 'displayName', 'formattedAddress', 'location', 'rating'],
          locationBias: centerBias,
          maxResultCount: 8,
        });

        const mapped: LearningPlace[] = (found || [])
          .filter((p: any) => p.location)
          .map((p: any) => ({
            id: p.id || `${p.displayName}-${Math.random()}`,
            name: p.displayName || 'Learning Hub',
            address: p.formattedAddress || 'Address available on map',
            location: {
              lat: typeof p.location!.lat === 'function' ? p.location!.lat() : Number(p.location!.lat),
              lng: typeof p.location!.lng === 'function' ? p.location!.lng() : Number(p.location!.lng),
            },
            rating: p.rating ?? null,
          }));

        setPlaces(mapped);
        if (mapped.length > 0 && map) {
          map.panTo(mapped[0].location);
          map.setZoom(12);
        }
      } catch (err) {
        if (!checkQuotaError(err)) {
          setStatusError('Could not fetch learning hubs for this query right now.');
        }
      } finally {
        setSearching(false);
      }
    },
    [placesLib, map]
  );

  useEffect(() => {
    if (placesLib) {
      runPlaceSearch(searchQuery || regionPreset.query, regionPreset.center);
    }
  }, [placesLib, regionPreset, searchQuery, runPlaceSearch]);

  const handleComputeRoute = async (destinationPlace: LearningPlace) => {
    if (!routesLib || !map) return;
    setStatusError(null);
    setRouteSummary('Computing route...');
    try {
      const origin = regionPreset.center;
      const routeService = new (routesLib as any).Route(map);
      const response = await routeService.computeRoutes({
        origin,
        destination: destinationPlace.location,
        travelMode: 'DRIVING',
        fields: ['path', 'distanceMeters', 'durationMillis'],
      });

      const route = response?.routes?.[0];
      if (!route) {
        setRouteSummary('No driving route returned between city center and this hub.');
        return;
      }

      if (activePolyline) {
        activePolyline.setMap(null);
      }
      const gMaps = (window as any).google?.maps;
      if (route.path && gMaps?.Polyline) {
        const line = new gMaps.Polyline({
          path: route.path,
          geodesic: true,
          strokeColor: '#00D4FF',
          strokeOpacity: 0.9,
          strokeWeight: 4,
          map,
        });
        setActivePolyline(line);
      }

      const km = route.distanceMeters ? (route.distanceMeters / 1000).toFixed(1) : '?';
      const mins = route.durationMillis ? Math.round(route.durationMillis / 60000) : '?';
      setRouteSummary(`Route from ${regionPreset.label} center to ${destinationPlace.name}: ${km} km (~${mins} min)`);
    } catch (err) {
      setRouteSummary(null);
      if (!checkQuotaError(err)) {
        setStatusError('Unable to compute directions for this destination.');
      }
    }
  };

  return (
    <div className="space-y-4">
      {statusError && (
        <div className="p-3 rounded-xl bg-amber-950/60 border border-amber-500/40 text-xs text-amber-200">
          {statusError}
        </div>
      )}
      {routeSummary && (
        <div className="p-3 rounded-xl bg-cyan-950/60 border border-cyan-500/40 text-xs text-cyan-200 font-medium">
          {routeSummary}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 h-[420px] rounded-2xl overflow-hidden border border-slate-800 bg-slate-950">
          <Map
            defaultCenter={regionPreset.center}
            defaultZoom={12}
            mapId="DEMO_MAP_ID"
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            gestureHandling="greedy"
            style={{ width: '100%', height: '100%' }}
          >
            {places.map((p) => (
              <PlaceMarkerWithInfo
                key={p.id}
                place={p}
                isSelected={selectedPlace?.id === p.id}
                onSelect={setSelectedPlace}
                onClose={() => setSelectedPlace(null)}
                onSave={(pl) =>
                  onSaveHub({
                    hubName: pl.name,
                    region: regionPreset.label,
                    lat: pl.location.lat,
                    lng: pl.location.lng,
                  })
                }
                onRouteTo={handleComputeRoute}
              />
            ))}
          </Map>
        </div>

        <div className="lg:col-span-4 bg-slate-950/80 border border-slate-800 rounded-2xl p-4 flex flex-col max-h-[420px]">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">
              Discovered Hubs ({places.length})
            </h4>
            {searching && <span className="text-[11px] text-cyan-400">Searching...</span>}
          </div>
          <div className="flex-1 overflow-y-auto space-y-2 mt-3 pr-1">
            {places.length === 0 && !searching ? (
              <p className="text-xs text-slate-400">No learning hubs found for this query.</p>
            ) : (
              places.map((p) => (
                <div
                  key={p.id}
                  onClick={() => {
                    setSelectedPlace(p);
                    map?.panTo(p.location);
                    map?.setZoom(14);
                  }}
                  className={`p-3 rounded-xl border cursor-pointer transition text-xs space-y-1 ${
                    selectedPlace?.id === p.id
                      ? 'bg-cyan-950/50 border-cyan-400 text-white'
                      : 'bg-slate-900/90 border-slate-800 hover:border-slate-700 text-slate-300'
                  }`}
                >
                  <p className="font-bold text-white line-clamp-1">{p.name}</p>
                  <p className="text-[11px] text-slate-400 line-clamp-2">{p.address}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const GlobalLearningMap: React.FC<GlobalLearningMapProps> = ({
  language,
  savedHubs,
  onSaveHub,
}) => {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  const [regionIdx, setRegionIdx] = useState(0);
  const [customQuery, setCustomQuery] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');

  const activeRegion = REGION_PRESETS[regionIdx];
  const mapLang = language === 'np' ? 'ne' : language === 'zh' ? 'zh-CN' : 'en';

  return (
    <section className="mt-4 space-y-4">
      <div className="glass-card rounded-3xl p-5 md:p-7 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <p className="text-[11px] font-bold text-cyan-400 uppercase tracking-wider">
              Google Maps Platform • Academic Discovery
            </p>
            <h2 className="text-xl md:text-2xl font-extrabold text-white mt-0.5">
              Global Learning Hubs &amp; STEM Libraries
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              Explore universities, public libraries, and science centers worldwide, compute directions, and bookmark hubs to your profile.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {REGION_PRESETS.map((r, idx) => (
              <button
                key={r.label}
                onClick={() => {
                  setRegionIdx(idx);
                  setSubmittedQuery('');
                }}
                className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold border transition ${
                  regionIdx === idx
                    ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                    : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        {/* Search Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSubmittedQuery(customQuery.trim());
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
          <input
            type="text"
            value={customQuery}
            onChange={(e) => setCustomQuery(e.target.value)}
            placeholder={`Search libraries or universities near ${activeRegion.label}...`}
            className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-white focus:border-cyan-400 outline-none"
          />
          <button
            type="submit"
            className="min-h-[44px] px-5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs transition"
          >
            Search Places
          </button>
        </form>

        {!apiKey ? (
          <div className="p-6 rounded-2xl bg-slate-950 border border-amber-500/30 text-center space-y-2">
            <p className="text-sm font-bold text-amber-300">Google Maps API Key Required</p>
            <p className="text-xs text-slate-400">
              Set <code className="text-cyan-300">VITE_GOOGLE_MAPS_API_KEY</code> via Settings &gt; Secrets or the Google Maps setup panel to load interactive maps.
            </p>
          </div>
        ) : (
          <APIProvider
            apiKey={apiKey}
            language={mapLang}
            region={activeRegion.region}
            libraries={['marker', 'places', 'routes']}
          >
            <MapWorkspaceInner
              regionPreset={activeRegion}
              searchQuery={submittedQuery}
              onSaveHub={onSaveHub}
            />
          </APIProvider>
        )}

        {/* Saved Hubs List */}
        {savedHubs.length > 0 && (
          <div className="pt-3 border-t border-slate-800 space-y-2">
            <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
              Saved Study Hubs ({savedHubs.length})
            </h4>
            <div className="flex flex-wrap gap-2">
              {savedHubs.map((hub) => (
                <div
                  key={hub.id}
                  className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200"
                >
                  <strong className="text-cyan-300">{hub.hubName}</strong>
                  <span className="text-slate-400 ml-2">({hub.region})</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
