import Form from "next/form";
import Link from "next/link";
import { ArrowRight, BriefcaseBusiness, MapPin, Search, ShieldCheck, Star, UserSearch, Wrench } from "lucide-react";
import { CategoryTile } from "@/components/category-icon";
import { NearbyMap, RecentOpportunities } from "@/components/home/home-opportunities";
import { FeaturedProfessionalCard, VerifiedIcon } from "@/components/professionals/professional-card";
import { ButtonLink } from "@/components/ui/button";
import { Avatar, EmptyState, Photo, Rating, SectionHeader } from "@/components/ui/primitives";
import { catalog, getCategoriesFor, getCity } from "@/data";
import { NEARBY_RADIUS_KM } from "@/domain/filters";
import { getApi, getLiveCatalog, getViewer, isLive } from "@/server/supabase";

export default async function HomePage() {
  const [professionals, opportunities, origin, city, live, viewer] = await Promise.all([
    catalog.listProfessionals(),
    catalog.listOpportunities(),
    catalog.getDefaultNeighborhood(),
    getCity(),
    isLive(),
    getViewer(),
  ]);
  const nearby = live
    ? await (await getApi()).searchOpportunities({ cityId: (await getLiveCatalog()).city.id, origin: origin.center, radiusKm: NEARBY_RADIUS_KM, sort: "distance" })
    : undefined;
  const categories = await getCategoriesFor([...opportunities, ...(nearby ?? [])].map((o) => o.categoryId));
  const marked = professionals.filter((p) => p.featured);
  // No modo real, sem destaques definidos, mostra os mais bem classificados.
  const featured = live && !marked.length ? professionals.slice(0, 4) : marked;
  const hero = live ? featured.filter((p) => p.photo) : featured;
  const popular = categories.filter((c) => c.popular);
  const mapProps = { opportunities, categories, origin, nearby };

  const paths = [
    { href: "/publicar", title: "Quero contratar", text: "Publique um serviço e receba propostas", icon: Wrench, primary: true },
    { href: live && !viewer?.professionalId ? "/conta/profissional" : "/oportunidades", title: "Quero trabalhar", text: "Encontre serviços perto de você", icon: BriefcaseBusiness, primary: false },
  ];

  return (
    <div className="container-page space-y-10 pt-6 md:space-y-14 md:pt-10">
      <section className={`grid items-center gap-10 ${hero.length >= 2 ? "lg:grid-cols-[1.1fr_1fr]" : ""}`}>
        <div>
          <p className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-muted shadow-card">
            <MapPin className="size-3.5 text-brand-600" aria-hidden />
            {city.label}
          </p>
          <h1 className="text-[1.75rem] leading-tight font-extrabold md:text-5xl md:leading-[1.1]">
            De qual serviço você <span className="text-brand-600">precisa hoje?</span>
          </h1>
          <p className="mt-3 max-w-lg text-muted md:mt-4 md:text-lg">
            Profissionais autônomos do seu bairro, com avaliações de quem realmente contratou.
          </p>

          <Form action="/profissionais" role="search" className="mt-6 flex max-w-xl items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted" aria-hidden />
              <input
                type="search"
                name="q"
                aria-label="Buscar serviço"
                placeholder="Buscar eletricista, pintor…"
                className="h-13 w-full rounded-full border border-transparent bg-white pr-4 pl-12 text-base shadow-card placeholder:text-slate-500 focus:border-brand-500 focus:ring-4 focus:ring-brand-100 focus:outline-none"
              />
            </div>
            <button type="submit" aria-label="Buscar" className="grid size-13 shrink-0 place-items-center rounded-full bg-brand-600 text-white shadow-sm shadow-brand-600/30 transition hover:bg-brand-700 active:scale-95">
              <ArrowRight className="size-5" aria-hidden />
            </button>
          </Form>

          <div className="mt-5 grid max-w-xl grid-cols-2 gap-3">
            {paths.map(({ href, title, text, icon: Icon, primary }) => (
              <Link
                key={href}
                href={href}
                className={`group flex flex-col gap-3 rounded-3xl p-4 transition active:scale-[0.98] sm:flex-row sm:items-center sm:p-5 ${primary ? "bg-brand-600 text-white shadow-lg shadow-brand-600/25 hover:bg-brand-700" : "bg-white shadow-card hover:shadow-float"}`}
              >
                <span className={`grid size-11 shrink-0 place-items-center rounded-2xl ${primary ? "bg-white/15" : "bg-brand-50 text-brand-600"}`}>
                  <Icon className="size-5" aria-hidden />
                </span>
                <span>
                  <span className="flex items-center gap-1 font-bold">
                    {title}
                    <ArrowRight className="hidden size-4 transition group-hover:translate-x-0.5 sm:block" aria-hidden />
                  </span>
                  <span className={`mt-0.5 block text-xs leading-snug sm:text-sm ${primary ? "text-blue-50" : "text-muted"}`}>{text}</span>
                </span>
              </Link>
            ))}
          </div>
        </div>

        {hero.length >= 2 && (
          <div className="relative hidden h-[26rem] lg:block" aria-hidden>
            <div className="absolute inset-y-0 right-0 left-16 overflow-hidden rounded-[2rem] bg-brand-100">
              <Photo src={hero[0].photo} alt="" sizes="480px" preload className="object-[center_25%]" />
            </div>
            <div className="absolute top-8 left-0 flex items-center gap-3 rounded-2xl bg-white p-3 pr-5 shadow-float">
              <span className="grid size-10 place-items-center rounded-xl bg-success-soft text-success"><ShieldCheck className="size-5" /></span>
              <div>
                <p className="text-sm font-bold">Perfis verificados</p>
                <p className="text-xs text-muted">Endereço sempre protegido</p>
              </div>
            </div>
            <div className="absolute bottom-8 left-4 flex items-center gap-3 rounded-2xl bg-white p-3 pr-5 shadow-float">
              <Avatar name={hero[1].name} src={hero[1].photo} size={48} />
              <div>
                <p className="flex items-center gap-1 text-sm font-bold">{hero[1].name}<VerifiedIcon status={hero[1].verification} /></p>
                <p className="text-xs text-muted">{hero[1].headline}</p>
                <Rating value={hero[1].rating} count={hero[1].reviewCount} />
              </div>
            </div>
            <div className="absolute right-4 bottom-28 flex items-center gap-1.5 rounded-full bg-white px-3 py-2 text-xs font-bold shadow-float">
              <Star className="size-4 fill-star text-star" /> Avaliações verificadas
            </div>
          </div>
        )}
      </section>

      <section aria-labelledby="cat-title">
        <SectionHeader id="cat-title" title="Categorias populares" href="/profissionais" linkLabel="Ver todas" />
        <ul className="grid grid-cols-4 gap-x-2 gap-y-4 md:grid-cols-8 md:gap-4">
          {popular.map((c) => (
            <li key={c.id}>
              <Link href={`/profissionais?categoria=${c.id}`} className="group flex flex-col items-center gap-2 rounded-2xl text-center">
                <span className="grid aspect-square w-full max-w-18 place-items-center rounded-3xl bg-white shadow-card transition group-hover:-translate-y-0.5 group-hover:shadow-float group-active:scale-95 lg:aspect-[5/4] lg:max-w-none">
                  <CategoryTile category={c} className="size-11 rounded-2xl md:size-14" iconClassName="size-5 md:size-7" />
                </span>
                <span className="text-xs leading-tight font-semibold md:text-sm">{c.shortName}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="pro-title">
        <SectionHeader id="pro-title" title="Profissionais em destaque" href="/profissionais" />
        {!featured.length && (
          <EmptyState icon={UserSearch} title="Os primeiros profissionais estão chegando" description="Você presta serviços? Crie seu perfil e apareça para clientes da região."
            action={<ButtonLink href="/conta/profissional">Criar perfil profissional</ButtonLink>} />
        )}
        <ul className="no-scrollbar -mx-5 -my-3 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 py-3 lg:mx-0 lg:grid lg:grid-cols-4 lg:gap-5 lg:overflow-visible lg:px-0">
          {featured.slice(0, 4).map((p) => (
            <li key={p.id} className="w-56 shrink-0 snap-start lg:w-auto lg:min-w-0">
              <FeaturedProfessionalCard pro={p} />
            </li>
          ))}
        </ul>
      </section>

      <NearbyMap {...mapProps} />
      <RecentOpportunities {...mapProps} today={city.today} />
    </div>
  );
}
