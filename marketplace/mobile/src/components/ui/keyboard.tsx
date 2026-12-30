import { createContext, useCallback, useContext, useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode, type Ref } from "react";
import { Keyboard, Platform, ScrollView, TextInput, View, type StyleProp, type ViewInstance, type ViewStyle, type ScrollViewInstance } from "react-native";

const native = Platform.OS !== "web";
const SHOW = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
const HIDE = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

/**
 * Reserva espaço para o teclado medindo a posição real da área na janela.
 * Funciona abaixo de cabeçalhos, acima da barra de abas e dentro de modais.
 */
export function KeyboardAvoider({ children, style, onOpenChange }: { children: ReactNode; style?: StyleProp<ViewStyle>; onOpenChange?: (open: boolean) => void }) {
  const ref = useRef<ViewInstance>(null);
  const keyboardTop = useRef<number | null>(null);
  const [inset, setInset] = useState(0);

  const measure = useCallback(() => {
    const top = keyboardTop.current;
    if (top === null) return setInset(0);
    ref.current?.measureInWindow((_x, y, _w, h) => {
      if (keyboardTop.current !== null) setInset(Math.max(0, Math.round(y + h - top)));
    });
  }, []);

  useEffect(() => {
    if (!native) return;
    const show = Keyboard.addListener(SHOW, (e) => {
      keyboardTop.current = e.endCoordinates.screenY;
      measure();
    });
    const hide = Keyboard.addListener(HIDE, () => {
      keyboardTop.current = null;
      setInset(0);
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, [measure]);

  const open = inset > 0;
  useEffect(() => onOpenChange?.(open), [open, onOpenChange]);

  return (
    <View ref={ref} collapsable={false} onLayout={measure} style={[style, { paddingBottom: inset }]}>
      {children}
    </View>
  );
}

interface ScrollApi {
  register: (id: string, node: ViewInstance | null) => void;
  scrollToId: (id: string) => void;
  revealFocused: () => void;
}
const ScrollContext = createContext<ScrollApi | null>(null);
export const useFormScroll = () => useContext(ScrollContext);

export interface FormScrollHandle {
  scrollToTop: () => void;
  scrollToId: (id: string) => void;
}

/** Área rolável que mantém o campo focado visível e permite saltar até um campo. */
export function FormScroll({ children, ref, style, contentStyle }: { children: ReactNode; ref?: Ref<FormScrollHandle>; style?: StyleProp<ViewStyle>; contentStyle?: StyleProp<ViewStyle> }) {
  const scroll = useRef<ScrollViewInstance>(null);
  const nodes = useRef(new Map<string, ViewInstance>());
  const offset = useRef(0);
  const viewport = useRef(0);

  const measureY = useCallback((node: Pick<ViewInstance, "measureLayout">, done: (y: number, h: number) => void) => {
    const inner = scroll.current?.getInnerViewRef();
    if (inner) node.measureLayout(inner, (_x, y, _w, h) => done(y, h), () => {});
  }, []);

  const api = useMemo<ScrollApi>(() => ({
    register: (id, node) => {
      if (node) nodes.current.set(id, node);
      else nodes.current.delete(id);
    },
    scrollToId: (id) => {
      const node = nodes.current.get(id);
      if (node) measureY(node, (y) => scroll.current?.scrollTo({ y: Math.max(0, y - 16), animated: true }));
    },
    revealFocused: () => {
      if (!native) return;
      setTimeout(() => {
        const input = TextInput.State.currentlyFocusedInput();
        if (!input) return;
        measureY(input, (y, h) => {
          const bottom = y + Math.min(h, 160) + 32;
          if (bottom > offset.current + viewport.current) scroll.current?.scrollTo({ y: bottom - viewport.current, animated: true });
          else if (y - 40 < offset.current) scroll.current?.scrollTo({ y: Math.max(0, y - 40), animated: true });
        });
      }, 250);
    },
  }), [measureY]);

  useImperativeHandle(ref, () => ({
    scrollToTop: () => setTimeout(() => scroll.current?.scrollTo({ y: 0, animated: true }), 50),
    scrollToId: api.scrollToId,
  }), [api]);

  return (
    <ScrollContext.Provider value={api}>
      <ScrollView
        ref={scroll}
        style={style}
        contentContainerStyle={contentStyle}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "none"}
        scrollEventThrottle={32}
        onScroll={(e) => { offset.current = e.nativeEvent.contentOffset.y; }}
        onLayout={(e) => {
          const h = e.nativeEvent.layout.height;
          const shrunk = viewport.current > 0 && h < viewport.current;
          viewport.current = h;
          if (shrunk) api.revealFocused();
        }}
      >
        {children}
      </ScrollView>
    </ScrollContext.Provider>
  );
}

/** Marca a posição de um campo para `scrollToId`. */
export function Anchor({ id, children, style }: { id?: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const api = useFormScroll();
  const ref = useCallback((node: ViewInstance | null) => {
    if (id) api?.register(id, node);
  }, [api, id]);
  return <View ref={ref} collapsable={false} style={style}>{children}</View>;
}
