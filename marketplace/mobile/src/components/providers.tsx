import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type Context, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { AccessibilityInfo, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { emptyActivity, type ActivityRepository } from "@/data/contracts";
import type { ProfessionalFilters } from "@/domain/filters";
import { setRegion, todayIso } from "@/domain/format";
import type { ActivityState, Category, IsoDate, Market, Neighborhood, Opportunity, ProfessionalSummary } from "@/domain/types";
import { initialOpportunityView, professionalPreset, type OpportunityView } from "@/lib/filters";
import { openTab } from "@/lib/navigation";
import { useQuery } from "@/lib/use-query";
import { activity, catalog } from "@/services";
import { colors, row, shadows } from "@/theme";
import { setMapMarket } from "./map/config";
import { CircleAlert, CircleCheck } from "./ui/icons";
import { Button, EmptyState, Loading, T } from "./ui/primitives";

/* ---------- Catálogo ---------- */

export interface CatalogData {
  market: Market;
  categories: Category[];
  categoryById: Map<string, Category>;
  neighborhoods: Neighborhood[];
  origin: Neighborhood;
  professionals: ProfessionalSummary[];
  opportunities: Opportunity[];
  today: IsoDate;
}

async function loadCatalog(): Promise<CatalogData> {
  const market = await catalog.getMarket();
  setRegion(market);
  setMapMarket(market);
  const [categories, neighborhoods, origin, professionals, opportunities] = await Promise.all([
    catalog.listCategories(), catalog.listNeighborhoods(), catalog.getDefaultNeighborhood(),
    catalog.listProfessionals(), catalog.listOpportunities(),
  ]);
  return { market, categories, categoryById: new Map(categories.map((c) => [c.id, c])), neighborhoods, origin, professionals, opportunities, today: todayIso() };
}

/* ---------- Contextos ---------- */

interface ActivityValue {
  state: ActivityState;
  /** Executa uma ação e atualiza o estado compartilhado entre as telas. */
  run: <T>(action: (repo: ActivityRepository) => Promise<T>) => Promise<T>;
}

interface ExploreValue {
  opportunities: OpportunityView;
  setOpportunities: Dispatch<SetStateAction<OpportunityView>>;
  professionals: ProfessionalFilters;
  setProfessionals: Dispatch<SetStateAction<ProfessionalFilters>>;
  publishPreset: { categoryId: string; n: number };
  setPublishPreset: Dispatch<SetStateAction<{ categoryId: string; n: number }>>;
}

type Tone = "success" | "error";
const CatalogContext = createContext<CatalogData | null>(null);
const ActivityContext = createContext<ActivityValue | null>(null);
const ExploreContext = createContext<ExploreValue | null>(null);
const ToastContext = createContext<(message: string, tone?: Tone) => void>(() => {});

export function LoadError({ retry }: { retry: () => void }) {
  return (
    <View style={{ flex: 1, justifyContent: "center", padding: 20, backgroundColor: colors.canvas }}>
      <EmptyState icon={CircleAlert} title="Não foi possível carregar" description="Verifique sua conexão e tente novamente." action={<Button onPress={retry}>Tentar novamente</Button>} />
    </View>
  );
}

export function Providers({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const query = useQuery("catalog", loadCatalog);
  const [state, setState] = useState<ActivityState>(emptyActivity);
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState<{ message: string; tone: Tone } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [opportunities, setOpportunities] = useState(initialOpportunityView);
  const [professionals, setProfessionals] = useState(() => professionalPreset());
  const [publishPreset, setPublishPreset] = useState({ categoryId: "", n: 0 });

  useEffect(() => {
    activity.load().then(setState).catch(() => {}).finally(() => setReady(true));
    return () => clearTimeout(timer.current);
  }, []);

  const run = useCallback(async <T,>(action: (repo: ActivityRepository) => Promise<T>) => {
    const result = await action(activity);
    setState(await activity.load());
    return result;
  }, []);

  const notify = useCallback((message: string, tone: Tone = "success") => {
    clearTimeout(timer.current);
    setToast({ message, tone });
    AccessibilityInfo.announceForAccessibility(message);
    timer.current = setTimeout(() => setToast(null), 4000);
  }, []);

  const activityValue = useMemo(() => ({ state, run }), [state, run]);
  const explore = useMemo<ExploreValue>(
    () => ({ opportunities, setOpportunities, professionals, setProfessionals, publishPreset, setPublishPreset }),
    [opportunities, professionals, publishPreset],
  );

  if (query.error) return <LoadError retry={query.retry} />;
  if (!query.data || !ready) return <Loading />;

  return (
    <CatalogContext.Provider value={query.data}>
      <ActivityContext.Provider value={activityValue}>
        <ExploreContext.Provider value={explore}>
          <ToastContext.Provider value={notify}>
            {children}
            <View aria-live="polite" style={{ position: "absolute", top: insets.top + 40, left: 16, right: 16, alignItems: "center", pointerEvents: "none", zIndex: 100 }}>
              {toast && (
                <View testID="toast" style={[row, { gap: 10, maxWidth: 440, borderRadius: 16, backgroundColor: colors.ink, paddingHorizontal: 16, paddingVertical: 12, boxShadow: shadows.float }]}>
                  {toast.tone === "success" ? <CircleCheck size={20} color="#4ade80" /> : <CircleAlert size={20} color="#f87171" />}
                  <T size={14} weight="medium" color={colors.white} style={{ flexShrink: 1 }}>{toast.message}</T>
                </View>
              )}
            </View>
          </ToastContext.Provider>
        </ExploreContext.Provider>
      </ActivityContext.Provider>
    </CatalogContext.Provider>
  );
}

function useRequired<T>(ctx: Context<T | null>): T {
  const value = useContext(ctx);
  if (!value) throw new Error("Componente fora de <Providers>.");
  return value;
}

export const useCatalog = () => useRequired(CatalogContext);
export const useActivity = () => useRequired(ActivityContext);
export const useExplore = () => useRequired(ExploreContext);
export const useToast = () => useContext(ToastContext);

/** Atalhos que abrem uma aba já com filtros aplicados. */
export function useShortcuts() {
  const { setOpportunities, setProfessionals, setPublishPreset } = useExplore();
  return {
    opportunities: (preset: Partial<OpportunityView> = {}) => {
      setOpportunities({ ...initialOpportunityView, ...preset });
      openTab("/oportunidades");
    },
    professionals: (preset?: Partial<ProfessionalFilters>) => {
      setProfessionals(professionalPreset(preset));
      openTab("/profissionais");
    },
    publish: (categoryId = "") => {
      if (categoryId) setPublishPreset((p) => ({ categoryId, n: p.n + 1 }));
      openTab("/publicar");
    },
  };
}

export const errorMessage = (e: unknown) => (e instanceof Error ? e.message : "Algo deu errado. Tente novamente.");
