import { Image } from "expo-image";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Linking, PanResponder, Platform, Pressable, View, type GestureResponderEvent, type ViewInstance } from "react-native";
import { CategoryIcon } from "@/components/category";
import { LocateFixed, Minus, Plus, type LucideIcon } from "@/components/ui/icons";
import { T } from "@/components/ui/primitives";
import { center as centered, colors, fill, shadows } from "@/theme";
import { mapConfig } from "../config";
import { clamp, fitPoints, fitRadius, fromScreen, keepInside, metersToPixels, panBy, tileUrl, toScreen, visibleTiles, type Camera, type Size, type Tile } from "../projection";
import type { MapMarker, MapViewProps } from "../types";

/**
 * Mapa de blocos feito só com componentes do React Native. Funciona no Expo Go,
 * em builds Android e iOS e na web, sem chave de API.
 */

const NO_MARKERS: MapMarker[] = [];
const { minZoom, maxZoom } = mapConfig;
const headers = Platform.OS === "web" ? undefined : { "User-Agent": mapConfig.userAgent };

const TileImage = memo(function TileImage({ z, x, y, left, top, size, onError, onLoad }: Tile & { onError: () => void; onLoad: () => void }) {
  const source = useMemo(() => ({ uri: tileUrl(mapConfig.tileUrl, { z, x, y }), headers }), [z, x, y]);
  // Meio pixel extra evita frestas entre os blocos.
  return <Image source={source} onError={onError} onLoad={onLoad} cachePolicy="memory-disk" style={{ position: "absolute", left, top, width: size + 0.5, height: size + 0.5 }} />;
});

const Pin = memo(function Pin({ marker, x, y, selected, onPress }: { marker: MapMarker; x: number; y: number; selected: boolean; onPress: (id: string) => void }) {
  const size = selected ? 48 : 38;
  return (
    <Pressable
      role="button"
      aria-label={marker.label}
      aria-selected={selected}
      testID={`marker-${marker.id}`}
      hitSlop={4}
      onPress={() => onPress(marker.id)}
      style={[centered, { position: "absolute", left: x - size / 2, top: y - size / 2, width: size, height: size, borderRadius: size / 2, backgroundColor: marker.color, borderWidth: 2.5, borderColor: colors.white, zIndex: selected ? 2 : 1, boxShadow: selected ? `0px 0px 0px 4px ${colors.brand600}, 0px 8px 18px rgba(17, 26, 46, 0.35)` : "0px 4px 10px rgba(17, 26, 46, 0.3)" }]}
    >
      <CategoryIcon icon={marker.icon} color={colors.white} size={selected ? 22 : 18} />
    </Pressable>
  );
});

function Circle({ x, y, r, dashed }: { x: number; y: number; r: number; dashed?: boolean }) {
  return <View style={{ position: "absolute", left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: r, borderWidth: dashed ? 1.5 : 2, borderStyle: dashed ? "dashed" : "solid", borderColor: colors.brand600, backgroundColor: dashed ? "rgba(37, 99, 235, 0.06)" : "rgba(37, 99, 235, 0.18)" }} />;
}

function Dot({ x, y }: { x: number; y: number }) {
  return <View style={{ position: "absolute", left: x - 9, top: y - 9, width: 18, height: 18, borderRadius: 9, backgroundColor: colors.brand600, borderWidth: 3, borderColor: colors.white, boxShadow: "0px 0px 0px 5px rgba(37, 99, 235, 0.25)" }} />;
}

function Control({ icon: Icon, label, onPress, disabled }: { icon: LucideIcon; label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable role="button" aria-label={label} aria-disabled={!!disabled} disabled={disabled} onPress={onPress} android_ripple={{ color: colors.brand100 }} style={({ pressed }) => [centered, { width: 44, height: 44, opacity: disabled ? 0.4 : 1, backgroundColor: pressed ? colors.brand50 : colors.white }]}>
      <Icon size={20} color={colors.ink} />
    </Pressable>
  );
}

const spread = (e: GestureResponderEvent) => {
  const [a, b] = e.nativeEvent.touches;
  return a && b ? Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY) : 0;
};

export default function TileMap({ center, zoom = mapConfig.zoom, markers = NO_MARKERS, selectedId, onSelect, origin, radiusKm, area, onPick, fitToMarkers, preview, draggable = !preview, label }: MapViewProps) {
  const [size, setSize] = useState<Size | null>(null);
  const [moved, setMoved] = useState<{ key: string; cam: Camera } | null>(null);
  const [failed, setFailed] = useState(false);

  const markerKey = markers.map((m) => `${m.id}:${m.position.lat},${m.position.lng}`).join("|");
  const frameKey = `${center.lat},${center.lng},${zoom},${radiusKm ?? ""},${origin?.lat},${origin?.lng},${fitToMarkers ? markerKey : ""},${size?.width}x${size?.height}`;

  const framed = useMemo<Camera>(() => {
    if (size) {
      if (radiusKm && origin) return fitRadius(origin, radiusKm * 1000, size, 16, minZoom, maxZoom);
      if (fitToMarkers && markers.length > 1) return fitPoints(markers.map((m) => m.position), size, 32, minZoom, 14, 40);
      if (fitToMarkers && markers.length === 1) return { center: markers[0].position, zoom: 14 };
    }
    return { center, zoom };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frameKey]);

  let cam = moved?.key === frameKey ? moved.cam : framed;
  const selected = markers.find((m) => m.id === selectedId);
  if (selected && size) {
    // Mantém o marcador visível acima do cartão de resumo.
    const shift = keepInside(toScreen(selected.position, cam, size), size, { top: 40, side: 40, bottom: 220 });
    if (shift.x || shift.y) cam = panBy(cam, shift.x, shift.y);
  }

  const container = useRef<ViewInstance>(null);
  const [gestures] = useState(() => createGestures(setMoved, setFailed));
  useEffect(() => {
    gestures.sync({ cam, size, frameKey, onSelect, onPick, draggable }, container.current);
  });

  const at = (p: { lat: number; lng: number }) => toScreen(p, cam, size!);
  const o = size && origin ? at(origin) : null;
  const a = size && area ? at(area) : null;

  return (
    <View
      ref={container}
      collapsable={false}
      role="region"
      aria-label={label}
      style={fill}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        setSize((s) => (s && s.width === width && s.height === height ? s : { width, height }));
      }}
    >
      {size && (
        <View {...gestures.handlers} testID="map-surface" style={[fill, { overflow: "hidden" }, Platform.OS === "web" && ({ userSelect: "none", touchAction: draggable ? "none" : "auto", cursor: onPick ? "crosshair" : draggable ? "grab" : "auto" } as object)]}>
          <View style={[fill, { pointerEvents: "none" }]}>
            {visibleTiles(cam, size, 0).map((t) => <TileImage key={`${t.z}/${t.x}/${t.y}`} {...t} onError={gestures.tileError} onLoad={gestures.tileLoad} />)}
            {/* Véu claro para destacar os marcadores. */}
            <View style={[fill, { backgroundColor: "rgba(243, 246, 251, 0.28)" }]} />
            {o && radiusKm ? <Circle {...o} r={metersToPixels(radiusKm * 1000, origin!.lat, cam.zoom)} dashed /> : null}
            {o && <Dot {...o} />}
            {a && <Circle {...a} r={metersToPixels(mapConfig.approximateRadiusMeters, area!.lat, cam.zoom)} />}
            {a && <Dot {...a} />}
          </View>
          {markers.map((m) => {
            const p = at(m.position);
            if (p.x < -30 || p.y < -30 || p.x > size.width + 30 || p.y > size.height + 30) return null;
            return <Pin key={m.id} marker={m} x={p.x} y={p.y} selected={m.id === selectedId} onPress={gestures.select} />;
          })}
        </View>
      )}

      <View style={{ position: "absolute", top: 12, right: 12, gap: 8, zIndex: 5 }}>
        <View style={{ borderRadius: 16, overflow: "hidden", backgroundColor: colors.line, gap: 1, boxShadow: shadows.card }}>
          <Control icon={Plus} label="Aproximar mapa" disabled={cam.zoom >= maxZoom} onPress={() => gestures.zoomBy(1)} />
          <Control icon={Minus} label="Afastar mapa" disabled={cam.zoom <= minZoom} onPress={() => gestures.zoomBy(-1)} />
        </View>
        <View style={{ borderRadius: 16, overflow: "hidden", boxShadow: shadows.card }}>
          <Control icon={LocateFixed} label="Recentralizar mapa" onPress={() => setMoved(null)} />
        </View>
      </View>

      {failed && (
        <View style={{ position: "absolute", top: 12, left: 12, maxWidth: "70%", borderRadius: 12, backgroundColor: "rgba(255,255,255,0.95)", paddingHorizontal: 12, paddingVertical: 8, zIndex: 5, pointerEvents: "none" }}>
          <T size={12} color={colors.muted}>Não foi possível carregar o fundo do mapa. Os marcadores continuam funcionando.</T>
        </View>
      )}

      <View style={{ position: "absolute", right: 0, bottom: 0, paddingHorizontal: 10, paddingVertical: 2, backgroundColor: "rgba(255,255,255,0.85)", borderTopLeftRadius: 8, zIndex: 5 }}>
        {mapConfig.attributionUrl ? (
          <Pressable role="link" hitSlop={6} onPress={() => Linking.openURL(mapConfig.attributionUrl).catch(() => {})}>
            <T size={11} color={colors.muted}>{mapConfig.attribution}</T>
          </Pressable>
        ) : <T size={11} color={colors.muted}>{mapConfig.attribution}</T>}
      </View>
    </View>
  );
}

interface Live {
  cam: Camera;
  size: Size | null;
  frameKey: string;
  onSelect?: MapViewProps["onSelect"];
  onPick?: MapViewProps["onPick"];
  draggable: boolean;
}

/** Arraste, pinça e toque. Guarda o estado mais recente fora do ciclo de renderização. */
function createGestures(setMoved: (m: { key: string; cam: Camera }) => void, setFailed: (f: boolean) => void) {
  let live: Live = { cam: { center: mapConfig.center, zoom: mapConfig.zoom }, size: null, frameKey: "", draggable: true };
  let container: ViewInstance | null = null;
  let start = live.cam;
  let base = { dx: 0, dy: 0 };
  let pinch = 0;
  let dragged = false;
  let errors = 0;

  const apply = (cam: Camera) => {
    live = { ...live, cam };
    setMoved({ key: live.frameKey, cam });
  };

  const responder = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponderCapture: (e, g) => live.draggable && (Math.hypot(g.dx, g.dy) > 6 || e.nativeEvent.touches.length > 1),
    onPanResponderTerminationRequest: () => !live.draggable,
    onShouldBlockNativeResponder: () => live.draggable,
    onPanResponderGrant: (e) => {
      start = live.cam;
      base = { dx: 0, dy: 0 };
      pinch = spread(e);
      dragged = false;
    },
    onPanResponderMove: (e, g) => {
      if (Math.hypot(g.dx, g.dy) > 6) dragged = true;
      if (!live.draggable) return;
      const d = spread(e);
      if (d > 0) {
        dragged = true;
        if (!pinch) {
          pinch = d;
          start = live.cam;
        }
        apply({ center: start.center, zoom: clamp(start.zoom + Math.log2(d / pinch), minZoom, maxZoom) });
        return;
      }
      if (pinch) {
        pinch = 0;
        start = live.cam;
        base = { dx: g.dx, dy: g.dy };
      }
      if (dragged) apply(panBy(start, base.dx - g.dx, base.dy - g.dy, mapConfig.bounds));
    },
    onPanResponderRelease: (e) => {
      const { size, cam, onPick, onSelect } = live;
      if (dragged || !size) return;
      const { pageX, pageY, locationX, locationY } = e.nativeEvent;
      if (onPick) {
        // No aparelho, o toque chega direto na superfície (os blocos ignoram toques),
        // então a posição local dispensa converter coordenadas da janela.
        if (Platform.OS !== "web") onPick(fromScreen({ x: locationX, y: locationY }, cam, size));
        else container?.measureInWindow((x, y) => onPick(fromScreen({ x: pageX - x, y: pageY - y }, cam, size)));
      }
      onSelect?.(null);
    },
  });

  return {
    handlers: responder.panHandlers,
    sync: (next: Live, node: ViewInstance | null) => {
      live = next;
      container = node;
    },
    select: (id: string) => live.onSelect?.(id),
    zoomBy: (delta: number) => apply({ ...live.cam, zoom: clamp(live.cam.zoom + delta, minZoom, maxZoom) }),
    tileError: () => { if (++errors > 3) setFailed(true); },
    tileLoad: () => { errors = 0; setFailed(false); },
  };
}
