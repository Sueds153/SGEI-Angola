"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Search, Filter, ChevronDown, Zap, Shirt, Smartphone, Loader2, Sparkles } from "lucide-react";
import { ProductCard, ProductCardSkeleton } from "@/components/product/ProductCard";

const PLATFORMS = [
  { value: "", label: "Todas", icon: null },
  { value: "SHEIN", label: "Shein", icon: Shirt, color: "bg-pink-100 text-pink-600" },
  { value: "ALIEXPRESS", label: "AliExpress", icon: Zap, color: "bg-orange-100 text-orange-600" },
  { value: "VINTED", label: "Vinted", icon: Smartphone, color: "bg-brand-100 text-brand-600" },
  { value: "XIANYU", label: "Xianyu China", icon: Sparkles, color: "bg-emerald-100 text-emerald-700" },
];

const CATEGORIES = [
  { value: "", label: "Todas as categorias" },
  { value: "vestuario-feminino", label: "Vestuário feminino" },
  { value: "vestuario-masculino", label: "Vestuário masculino" },
  { value: "calcados", label: "Calçados" },
  { value: "bolsas", label: "Bolsas" },
  { value: "acessorios", label: "Acessórios" },
  { value: "tech", label: "Tech & Eletrónicos" },
  { value: "beleza", label: "Beleza" },
  { value: "casa", label: "Casa" },
];

export default function ProdutosPage() {
  const [products, setProducts] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [platform, setPlatform] = useState("");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState("relevance");
  const [showFilters, setShowFilters] = useState(false);

  // fetchProducts recebe os parâmetros explicitamente para evitar stale closures
  const fetchProducts = useCallback(async (
    pPlatform = "",
    pCategory = "",
    pSort = "relevance",
    append = false,
    nextOffset = 0,
  ) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (pPlatform) params.set("platform", pPlatform);
      if (pCategory) params.set("category", pCategory);
      if (pSort && pSort !== "relevance") params.set("sort", pSort);
      params.set("limit", "20");
      params.set("offset", String(nextOffset));

      const response = await fetch(`/api/products?${params.toString()}`);
      if (response.ok) {
        const data = await response.json();
        setProducts((current) => append ? [...current, ...(data.products || [])] : (data.products || []));
        setTotal(data.total || 0);
        setOffset(nextOffset + (data.products?.length || 0));
      } else {
        if (!append) setProducts([]);
        setTotal(0);
      }
    } catch (error) {
      console.error("Erro ao buscar produtos:", error);
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial load on mount
  useEffect(() => {
    const initialLoad = window.setTimeout(() => {
      void fetchProducts("", "", "relevance");
    }, 0);
    return () => window.clearTimeout(initialLoad);
  }, [fetchProducts]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (search.trim()) {
      window.location.href = `/pesquisa?q=${encodeURIComponent(search.trim())}`;
    }
  };

  const applyFilters = (nextPlatform: string, nextCategory: string, nextSort: string) => {
    fetchProducts(nextPlatform, nextCategory, nextSort);
  };

  return (
    <div className="min-h-screen bg-ink-50">
      {/* Search Bar */}
      <section className="bg-white border-b border-ink-200 sticky top-16 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <form onSubmit={handleSearch} className="relative max-w-3xl mx-auto">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-ink-400" />
            <input
              type="search"
              aria-label="Pesquisar produtos no catálogo"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Procurar produtos... (vestido, iPhone, ténis...)"
              className="w-full pl-12 pr-4 py-3 border border-ink-300 rounded-xl focus:ring-2 focus:ring-brand-500 focus:border-transparent text-ink-900 placeholder-ink-400"
            />
          </form>
          <div className="mt-2 text-center text-xs text-ink-500">
            Queres buscar por palavras diretamente na China?{" "}
            <Link
              href={
                search.trim()
                  ? `/pesquisa?q=${encodeURIComponent(search.trim())}&store=XIANYU`
                  : "/pesquisa?store=XIANYU"
              }
              className="font-semibold text-emerald-700 underline underline-offset-2 hover:text-emerald-800"
            >
              Pesquisar na Xianyu
            </Link>
          </div>
        </div>
      </section>

      <main className="py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink-950 mb-5">Produtos para importar</h1>
          {/* Filters Bar */}
          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 mb-8">
            <div className="flex flex-wrap items-center gap-3">
              {/* Platform Tabs */}
              <div className="flex items-center gap-2 overflow-x-auto pb-2">
                {PLATFORMS.map((p) => (
                  <button
                    key={p.value}
                    onClick={() => {
                      if (p.value === "XIANYU") {
                        window.location.href = search.trim()
                          ? `/pesquisa?q=${encodeURIComponent(search.trim())}&store=XIANYU`
                          : "/pesquisa?store=XIANYU";
                        return;
                      }
                      setPlatform(p.value);
                      applyFilters(p.value, category, sort);
                    }}
                    className={`flex min-h-11 items-center gap-1.5 px-3 py-2 rounded-full text-sm font-medium whitespace-nowrap transition ${
                      platform === p.value
                        ? "bg-brand-600 text-white"
                        : "bg-white text-ink-600 hover:bg-ink-50 border border-ink-200"
                    }`}
                  >
                    {p.icon && <p.icon className={`w-3.5 h-3.5 ${p.color}`} />}
                    <span>{p.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Sort */}
            <div className="flex items-center gap-2">
              <label htmlFor="sort" className="text-sm text-ink-500">Ordenar:</label>
              <select
                id="sort"
                value={sort}
                onChange={(e) => { setSort(e.target.value); applyFilters(platform, category, e.target.value); }}
                className="px-3 py-2 border border-ink-300 rounded-xl text-sm text-ink-900 focus:ring-2 focus:ring-brand-500 focus:border-transparent"
              >
                <option value="relevance">Relevância</option>
                <option value="price-asc">Preço: Menor</option>
                <option value="price-desc">Preço: Maior</option>
                <option value="newest">Mais recentes</option>
              </select>
            </div>
          </div>

          {/* Advanced Filters Panel */}
          {showFilters && (
            <div className="mb-8 p-4 bg-white rounded-2xl border border-ink-200 animate-slide-down">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="category" className="block text-sm font-medium text-ink-700 mb-1">Categoria</label>
                  <select
                    id="category"
                    value={category}
                    onChange={(e) => { setCategory(e.target.value); applyFilters(platform, e.target.value, sort); }}
                    className="w-full px-3 py-2 border border-ink-300 rounded-xl text-sm text-ink-900 focus:ring-2 focus:ring-brand-500 focus:border-transparent"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>{c.label}</option>
                    ))}
                  </select>
                </div>
                <div className="flex items-end">
                  <button
                    onClick={() => { setCategory(""); setPlatform(""); applyFilters("", "", sort); }}
                    className="min-h-11 px-4 py-2 text-sm text-brand-600 font-medium hover:text-brand-700"
                  >
                    Limpar filtros
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Results Count */}
          <div className="mb-6 flex items-center justify-between">
            <p className="text-ink-600">
              {loading 
                ? "A carregar..." 
                : `${total} produto${total !== 1 ? "s" : ""} encontrado${total !== 1 ? "s" : ""}`}
            </p>
            <button
              onClick={() => setShowFilters(!showFilters)}
              className="flex min-h-11 items-center gap-1.5 px-3 py-2 border border-ink-300 rounded-xl text-sm font-medium text-ink-700 hover:bg-ink-50 transition"
            >
              <Filter className="w-4 h-4" />
              Filtros
              <ChevronDown className={`w-4 h-4 transition-transform ${showFilters ? "rotate-180" : ""}`} />
            </button>
          </div>

          {/* Products Grid */}
          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i}><ProductCardSkeleton /></div>
              ))}
            </div>
          ) : products.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5">
              {products.map((product) => (
                <div key={product.id}><ProductCard product={product} /></div>
              ))}
            </div>
          ) : (
            <div className="text-center py-16">
              <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-ink-100 flex items-center justify-center">
                <Search className="w-8 h-8 text-ink-400" />
              </div>
              <h3 className="text-xl font-semibold text-ink-900 mb-2">Nenhum produto encontrado</h3>
              <p className="text-ink-500 mb-6">Tente ajustar os filtros ou procurar por outro termo.</p>
              <button
                onClick={() => { setPlatform(""); setCategory(""); applyFilters("", "", sort); }}
                className="px-6 py-3 bg-brand-600 text-white rounded-xl font-medium hover:bg-brand-700"
              >
                Ver todos os produtos
              </button>
            </div>
          )}

          {/* Load More */}
          {offset < total && !loading && (
            <div className="text-center mt-12">
              <button onClick={() => fetchProducts(platform, category, sort, true, offset)} className="min-h-11 px-8 py-3 border-2 border-brand-600 text-brand-600 font-semibold rounded-xl hover:bg-brand-50 transition">
                Carregar mais produtos
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
