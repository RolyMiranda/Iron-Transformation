import { useState } from "react";
import { useParams, Link } from "wouter";
import { useGetProduct } from "@workspace/api-client-react";
import { useCart } from "@/context/CartContext";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Check, ChevronRight, ShoppingCart, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ProductDetail() {
  const { id } = useParams<{ id: string }>();
  const { data: product, isLoading } = useGetProduct(Number(id), { query: { enabled: !!id } });
  const { addItem } = useCart();
  const { toast } = useToast();
  const [activeImg, setActiveImg] = useState(0);
  const [added, setAdded] = useState(false);

  if (isLoading) {
    return <div className="min-h-screen bg-background pt-32 px-6"><div className="container mx-auto animate-pulse h-96 bg-card border border-border"></div></div>;
  }

  if (!product) {
    return <div className="min-h-screen bg-background pt-32 px-6 text-center text-muted-foreground"><p>Product not found.</p></div>;
  }

  const isFixedPrice = !!product.price && !product.isCustom;

  const handleAddToCart = () => {
    if (!product.price) return;
    addItem({
      id: `product-${product.id}`,
      productId: product.id,
      name: product.name,
      category: product.category,
      price: product.price,
      imageUrl: product.imageUrls?.[0],
    });
    setAdded(true);
    toast({ title: "Added to cart", description: product.name });
    setTimeout(() => setAdded(false), 2500);
  };

  const images = product.imageUrls ?? [];

  return (
    <div className="pt-32 pb-20 min-h-screen bg-background">
      <div className="container mx-auto px-6 md:px-12">
        {/* Breadcrumb */}
        <Link href="/catalog" className="inline-flex items-center gap-2 text-muted-foreground hover:text-primary transition-colors text-sm uppercase tracking-widest font-bold mb-10">
          <ArrowLeft className="w-4 h-4" /> Back to Catalog
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16">
          {/* Images */}
          <div className="space-y-4">
            <div className="aspect-[4/5] bg-card border border-border relative overflow-hidden">
              {images[activeImg] ? (
                <img
                  src={images[activeImg]}
                  alt={product.name}
                  className="absolute inset-0 w-full h-full object-cover transition-opacity duration-300"
                />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center text-muted-foreground/30 font-display text-4xl font-bold uppercase">No Image</div>
              )}
            </div>
            {images.length > 1 && (
              <div className="grid grid-cols-4 gap-3">
                {images.map((img, idx) => (
                  <button
                    key={idx}
                    onClick={() => setActiveImg(idx)}
                    className={`aspect-square bg-card border overflow-hidden transition-all ${idx === activeImg ? "border-primary ring-1 ring-primary/50" : "border-border hover:border-primary/50"}`}
                  >
                    <img src={img} alt={`${product.name} view ${idx + 1}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Details */}
          <div className="flex flex-col">
            <div className="mb-8 border-b border-border pb-8">
              <div className="text-primary text-sm font-bold uppercase tracking-widest mb-4 flex items-center gap-2">
                {product.category} <ChevronRight className="w-3 h-3 text-muted-foreground" /> {product.style}
              </div>
              <h1 className="text-4xl md:text-6xl font-display font-bold uppercase tracking-tighter mb-6">{product.name}</h1>
              <div className="text-3xl font-bold">
                {product.price
                  ? `$${product.price.toLocaleString()}`
                  : product.pricePerFt
                  ? `$${product.pricePerFt} per foot`
                  : 'Custom Pricing'}
              </div>
              {product.isCustom && (
                <div className="mt-3 inline-block border border-primary/40 text-primary text-[10px] font-bold uppercase tracking-widest px-3 py-1">
                  Custom Fabrication
                </div>
              )}
            </div>

            <div className="prose prose-invert max-w-none mb-10 text-muted-foreground">
              <p className="text-lg leading-relaxed">
                {product.description || "Premium architectural ironwork fabricated in Tampa Bay. Built to exact specifications with generational durability."}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-y-6 mb-12">
              <div>
                <span className="block text-xs text-muted-foreground uppercase tracking-widest mb-1">Material</span>
                <span className="font-bold text-foreground">{product.material}</span>
              </div>
              <div>
                <span className="block text-xs text-muted-foreground uppercase tracking-widest mb-1">Finish</span>
                <span className="font-bold text-foreground">{product.finish || "Powder Coated"}</span>
              </div>
              <div>
                <span className="block text-xs text-muted-foreground uppercase tracking-widest mb-1">Style</span>
                <span className="font-bold text-foreground">{product.style}</span>
              </div>
              {product.specs && (
                <div className="col-span-2">
                  <span className="block text-xs text-muted-foreground uppercase tracking-widest mb-1">Specifications</span>
                  <span className="font-bold text-foreground">{product.specs}</span>
                </div>
              )}
            </div>

            <div className="mt-auto space-y-4">
              {isFixedPrice ? (
                <div className="flex gap-4">
                  <Button
                    onClick={handleAddToCart}
                    className={`flex-1 h-16 rounded-none uppercase tracking-widest text-base font-bold transition-all ${
                      added
                        ? "bg-primary/20 text-primary border border-primary"
                        : "bg-primary hover:bg-primary/90 text-primary-foreground"
                    }`}
                  >
                    {added ? (
                      <span className="flex items-center gap-2"><Check className="w-5 h-5" /> Added to Cart</span>
                    ) : (
                      <span className="flex items-center gap-2"><ShoppingCart className="w-5 h-5" /> Add to Cart</span>
                    )}
                  </Button>
                  <Link href="/cart" className="inline-flex">
                    <Button variant="outline" className="h-16 w-16 rounded-none border-border flex items-center justify-center" title="View cart">
                      <ArrowRight className="w-5 h-5" />
                    </Button>
                  </Link>
                </div>
              ) : (
                <Link href={`/quote?product=${product.id}`} className="block w-full">
                  <div className="flex items-center justify-center w-full h-16 bg-primary hover:bg-primary/90 text-primary-foreground rounded-none uppercase tracking-widest text-lg font-bold transition-colors cursor-pointer">
                    Request Custom Quote
                  </div>
                </Link>
              )}

              <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground pt-2">
                <Check className="w-4 h-4 text-primary" /> Fabrication takes 4–6 weeks
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
