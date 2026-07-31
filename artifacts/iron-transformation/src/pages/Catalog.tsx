import { useState, useMemo } from "react";
import { Link } from "wouter";
import { useListProducts } from "@workspace/api-client-react";
import { useCart } from "@/context/CartContext";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, ArrowRight, ShoppingCart, Check } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useSEO } from "@/hooks/useSEO";

export default function Catalog() {
  useSEO({
    title: "Custom Iron Railings, Gates & Doors – Product Catalog",
    description:
      "Browse our full catalog of custom iron railings, security gates, iron entry doors, fences, and ornamental metalwork. All pieces hand-fabricated in Tampa Bay. Request a quote today.",
    canonical: "https://irontransformation.com/catalog",
  });
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("");
  const [material, setMaterial] = useState<string>("");
  const [minPrice, setMinPrice] = useState<string>("");
  const [maxPrice, setMaxPrice] = useState<string>("");
  const [addedIds, setAddedIds] = useState<Set<number>>(new Set());

  const { addItem } = useCart();
  const { toast } = useToast();

  const { data: products, isLoading } = useListProducts({
    search: search || undefined,
    category: category || undefined,
    material: material || undefined,
    minPrice: minPrice ? Number(minPrice) : undefined,
    maxPrice: maxPrice ? Number(maxPrice) : undefined,
  });

  const categories = ["Railings", "Gates", "Fences", "Iron Doors", "Decorative"];
  const materials = ["Solid Iron", "Aluminum", "Steel"];

  const hasFilters = !!(search || category || material || minPrice || maxPrice);

  const handleAddToCart = (e: React.MouseEvent, product: NonNullable<typeof products>[0]) => {
    e.preventDefault();
    e.stopPropagation();
    if (!product.price) return;
    addItem({
      id: `product-${product.id}`,
      productId: product.id,
      name: product.name,
      category: product.category,
      price: product.price,
      imageUrl: product.imageUrls?.[0],
    });
    setAddedIds(prev => new Set(prev).add(product.id));
    toast({ title: "Added to cart", description: product.name });
    setTimeout(() => setAddedIds(prev => { const s = new Set(prev); s.delete(product.id); return s; }), 2000);
  };

  return (
    <div className="pt-32 pb-20 min-h-screen bg-background">
      <div className="container mx-auto px-6 md:px-12">
        {/* Header */}
        <div className="mb-16">
          <h1 className="text-5xl md:text-7xl font-display font-bold uppercase tracking-tighter mb-6">Catalog</h1>
          <p className="text-muted-foreground text-xl max-w-2xl font-light">
            Explore our standard architectural elements. All pieces can be modified to fit your exact specifications, or we can build completely custom from scratch.
          </p>
        </div>

        {/* Filters */}
        <div className="bg-card border border-border p-6 mb-12 space-y-4">
          {/* Search + dropdowns row */}
          <div className="flex flex-col lg:flex-row gap-4 items-start lg:items-center">
            <div className="flex-1 w-full relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
              <Input
                placeholder="Search products..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-12 h-14 bg-background border-border rounded-none focus-visible:ring-primary focus-visible:border-primary text-base"
              />
            </div>
            <div className="flex gap-4 w-full lg:w-auto overflow-x-auto pb-1 lg:pb-0">
              <select
                className="h-14 px-4 bg-background border border-border rounded-none text-foreground uppercase tracking-widest text-xs font-bold focus:ring-primary focus:border-primary outline-none min-w-[160px]"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="">All Categories</option>
                {categories.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
              <select
                className="h-14 px-4 bg-background border border-border rounded-none text-foreground uppercase tracking-widest text-xs font-bold focus:ring-primary focus:border-primary outline-none min-w-[160px]"
                value={material}
                onChange={(e) => setMaterial(e.target.value)}
              >
                <option value="">All Materials</option>
                {materials.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
          </div>

          {/* Price range row */}
          <div className="flex flex-wrap gap-4 items-center">
            <span className="text-xs uppercase tracking-widest font-bold text-muted-foreground shrink-0">Price Range:</span>
            <div className="flex items-center gap-3">
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">$</span>
                <Input
                  type="number"
                  placeholder="Min"
                  value={minPrice}
                  onChange={e => setMinPrice(e.target.value)}
                  className="w-28 pl-7 h-10 bg-background border-border rounded-none text-sm focus-visible:ring-primary"
                />
              </div>
              <span className="text-muted-foreground">—</span>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">$</span>
                <Input
                  type="number"
                  placeholder="Max"
                  value={maxPrice}
                  onChange={e => setMaxPrice(e.target.value)}
                  className="w-28 pl-7 h-10 bg-background border-border rounded-none text-sm focus-visible:ring-primary"
                />
              </div>
            </div>
            {hasFilters && (
              <button
                onClick={() => { setSearch(""); setCategory(""); setMaterial(""); setMinPrice(""); setMaxPrice(""); }}
                className="text-xs text-primary hover:underline uppercase tracking-widest font-bold ml-auto"
              >
                Clear All
              </button>
            )}
          </div>
        </div>

        {/* Product Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {isLoading ? (
            Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="aspect-[4/5] bg-card animate-pulse border border-border"></div>
            ))
          ) : products?.length === 0 ? (
            <div className="col-span-full py-20 text-center text-muted-foreground border border-border bg-card">
              <p className="text-lg">No products found matching your criteria.</p>
              <Button
                variant="outline"
                className="mt-6 rounded-none border-border"
                onClick={() => { setSearch(""); setCategory(""); setMaterial(""); setMinPrice(""); setMaxPrice(""); }}
              >
                Clear Filters
              </Button>
            </div>
          ) : (
            products?.map((product) => (
              <Link key={product.id} href={`/catalog/${product.id}`} className="group flex flex-col bg-card border border-border hover:border-primary/50 transition-colors">
                <div className="relative aspect-[4/5] overflow-hidden bg-secondary/30">
                  {product.imageUrls?.[0] ? (
                    <img
                      src={product.imageUrls[0]}
                      alt={product.name}
                      className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105 grayscale-[10%] group-hover:grayscale-0"
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-muted-foreground/30 font-display text-4xl font-bold uppercase">No Image</div>
                  )}
                  {product.isCustom && (
                    <div className="absolute top-4 left-4 bg-background border border-primary text-primary text-[10px] font-bold uppercase tracking-widest px-3 py-1">
                      Customizable
                    </div>
                  )}
                </div>
                <div className="p-6 flex flex-col flex-1">
                  <div className="flex justify-between items-start mb-2">
                    <span className="text-muted-foreground text-xs uppercase tracking-widest">{product.category}</span>
                    <span className="text-foreground font-bold">
                      {product.price ? `$${product.price.toLocaleString()}` : product.pricePerFt ? `$${product.pricePerFt}/ft` : 'Custom Quote'}
                    </span>
                  </div>
                  <h3 className="text-xl font-display font-bold uppercase tracking-tight mb-4 flex-1">{product.name}</h3>
                  <div className="flex items-center justify-between gap-3 mt-auto">
                    <div className="flex items-center text-primary text-sm font-bold uppercase tracking-widest group-hover:gap-3 gap-2 transition-all">
                      View Details <ArrowRight className="w-4 h-4" />
                    </div>
                    {product.price && !product.isCustom && (
                      <button
                        onClick={(e) => handleAddToCart(e, product)}
                        className={`shrink-0 w-10 h-10 flex items-center justify-center border transition-all ${
                          addedIds.has(product.id)
                            ? "border-primary bg-primary/20 text-primary"
                            : "border-border hover:border-primary hover:text-primary text-muted-foreground"
                        }`}
                        title="Add to cart"
                      >
                        {addedIds.has(product.id) ? <Check className="w-4 h-4" /> : <ShoppingCart className="w-4 h-4" />}
                      </button>
                    )}
                  </div>
                </div>
              </Link>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
