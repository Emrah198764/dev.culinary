"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
    ShoppingCart,
    Search,
    Bell,
    User,
    LogOut,
    Plus,
    Minus,
    Package,
    Star,
    Truck,
    Calendar,
    ShieldCheck,
    ChevronRight,
    ArrowLeft,
    Heart,
    Share2,
    CheckCircle2
} from "lucide-react";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import ThemeToggle from "@/components/ThemeToggle";
import Sidebar from "@/components/Sidebar";
import { useLanguage } from "@/contexts/LanguageContext";
import { useWishlist } from "@/contexts/WishlistContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import Image from "next/image";

interface Product {
    id: string;
    name: string;
    itemGroup: string;
    image: string | null;
    price: number;
    uom: string;
    description: string;
    brand: string;
}

export default function ProductDetailPage({ params }: { params: { id: string } }) {
    const router = useRouter();
    const { t } = useLanguage();
    const { toggleWishlist, isInWishlist } = useWishlist();
    const [userEmail, setUserEmail] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [product, setProduct] = useState<Product | null>(null);
    const [relatedProducts, setRelatedProducts] = useState<Product[]>([]);
    const [quantity, setQuantity] = useState(1);
    const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
    const profileDropdownRef = useRef<HTMLDivElement>(null);
    const [activeTab, setActiveTab] = useState("description");

    const productId = decodeURIComponent(params.id);

    const fetchProduct = useCallback(async () => {
        try {
            const res = await fetch(`/api/erp/get-item?id=${encodeURIComponent(productId)}`);
            const data = await res.json();
            if (data.success) {
                setProduct(data.item);
            }
        } catch (error) {
            console.error("Error fetching product:", error);
        }
    }, [productId]);

    const fetchRelatedProducts = useCallback(async () => {
        try {
            const res = await fetch("/api/erp/get-items?limit=4");
            const data = await res.json();
            if (data.success) {
                setRelatedProducts((data.items || []).filter((item: Product) => item.id !== productId));
            }
        } catch (error) {
            console.error("Error fetching related products:", error);
        }
    }, [productId]);

    useEffect(() => {
        if (typeof window !== "undefined") {
            const storedUser = sessionStorage.getItem("user");
            const storedEmail = sessionStorage.getItem("userEmail");
            if (!storedUser || !storedEmail) {
                router.push("/");
                return;
            }
            setUserEmail(storedEmail);
            setLoading(false);
        }
    }, [router]);

    useEffect(() => {
        if (!loading) {
            fetchProduct();
            fetchRelatedProducts();
        }
    }, [loading, fetchProduct, fetchRelatedProducts]);

    const handleLogout = () => {
        if (typeof window !== "undefined") {
            sessionStorage.clear();
            localStorage.clear();
        }
        router.push("/");
    };

    if (loading || !product) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-gray-50 dark:bg-gray-900">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600"></div>
            </div>
        );
    }

    const mockSpecs = {
        origin: "Germany",
        variety: "Standard",
        grade: "Premium A",
        organic: false,
        caseSize: `25 ${product.uom || "kg"}`,
        count: "~80-100 Pieces",
        shelfLife: "7-10 days",
        storage: "Cool & Dry",
    };

    const renderStars = (rating: number) => {
        return Array.from({ length: 5 }).map((_, i) => (
            <Star
                key={i}
                className={`w-4 h-4 ${i < Math.floor(rating) ? "text-yellow-400 fill-yellow-400" : "text-gray-300"}`}
            />
        ));
    };

    return (
        <div className="flex min-h-screen bg-gray-50 dark:bg-gray-900">
            <Sidebar onLogout={handleLogout} />

            <main className="flex-1 overflow-auto bg-white dark:bg-gray-900">
                {/* Top Navigation */}
                <header className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 px-8 py-3 sticky top-0 z-40">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-8">
                            <Link href="/dashboard" className="flex items-center gap-2">
                                <div className="w-8 h-8 bg-green-600 rounded-lg flex items-center justify-center">
                                    <span className="text-white font-bold text-sm">CC</span>
                                </div>
                                <span className="font-semibold text-green-700 dark:text-green-400">{t("sidebar.appName")}</span>
                            </Link>
                            <nav className="hidden md:flex items-center gap-6">
                                <Link href="/dashboard" className="text-sm text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white font-medium">
                                    {t("sidebar.dashboard")}
                                </Link>
                                <Link href="/shop" className="text-sm text-green-600 dark:text-green-400 font-semibold">
                                    Shop
                                </Link>
                            </nav>
                        </div>
                        <div className="flex items-center gap-4">
                            <ThemeToggle />
                            <LanguageSwitcher />
                            <button type="button" className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors relative">
                                <ShoppingCart className="w-5 h-5 text-gray-600 dark:text-gray-300" />
                                <span className="absolute -top-1 -right-1 w-4 h-4 bg-green-500 rounded-full text-[10px] text-white flex items-center justify-center font-bold">0</span>
                            </button>
                            <div className="relative" ref={profileDropdownRef}>
                                <button
                                    type="button"
                                    onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                                    className="w-10 h-10 bg-green-100 dark:bg-green-900/40 rounded-full flex items-center justify-center hover:ring-2 hover:ring-green-300 dark:hover:ring-green-600 transition-all"
                                >
                                    <User className="w-5 h-5 text-green-600 dark:text-green-400" />
                                </button>
                            </div>
                        </div>
                    </div>
                </header>

                {/* Breadcrumb & Navigation */}
                <div className="px-8 py-6">
                    <div className="flex items-center gap-4 mb-6">
                        <button onClick={() => router.back()} className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
                            <ArrowLeft className="w-5 h-5 text-gray-600 dark:text-gray-300" />
                        </button>
                        <nav className="flex items-center gap-2 text-sm">
                            <Link href="/shop" className="text-gray-500 hover:text-green-600">Shop</Link>
                            <ChevronRight className="w-4 h-4 text-gray-400" />
                            <Link href={`/shop/${encodeURIComponent(product.itemGroup)}`} className="text-gray-500 hover:text-green-600">{product.itemGroup}</Link>
                            <ChevronRight className="w-4 h-4 text-gray-400" />
                            <span className="text-gray-900 dark:text-gray-100 font-medium">{product.name}</span>
                        </nav>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 mb-12">
                        {/* Left: Product Images */}
                        <div className="space-y-4">
                            <div className="w-full h-96 bg-gray-50 dark:bg-gray-800 rounded-3xl overflow-hidden border border-gray-100 dark:border-gray-700 flex items-center justify-center p-4">
                                {product.image ? (
                                    /* eslint-disable-next-line @next/next/no-img-element */
                                    <img
                                        src={product.image}
                                        alt={product.name}
                                        className="w-full h-full object-contain"
                                    />
                                ) : (
                                    <Package className="w-32 h-32 text-gray-200" />
                                )}
                            </div>
                            <div className="grid grid-cols-4 gap-4">
                                {[1, 2, 3, 4].map((i) => (
                                    <div key={i} className="bg-gray-50 dark:bg-gray-800 rounded-xl aspect-square overflow-hidden border border-gray-100 dark:border-gray-700 cursor-pointer hover:border-green-500 hover:ring-2 hover:ring-green-500/20 transition-all flex items-center justify-center p-2">
                                        {product.image ? (
                                            /* eslint-disable-next-line @next/next/no-img-element */
                                            <img src={product.image} alt="" className="w-full h-full object-contain" />
                                        ) : (
                                            <Package className="w-8 h-8 text-gray-200" />
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Right: Product Info */}
                        <div className="flex flex-col">
                            <div className="flex items-center justify-between mb-4">
                                <span className="px-3 py-1 bg-green-50 dark:bg-green-900/30 text-green-700 dark:text-green-400 text-xs font-bold rounded-full tracking-wider uppercase">
                                    {product.brand || product.itemGroup}
                                </span>
                                <div className="flex gap-2">
                                    <button
                                        onClick={() => toggleWishlist(product.id)}
                                        className={`p-2 rounded-full border transition-all ${isInWishlist(product.id)
                                            ? "bg-red-50 border-red-200 text-red-500"
                                            : "border-gray-200 dark:border-gray-700 hover:bg-red-50 hover:text-red-500 hover:border-red-200"
                                            }`}
                                    >
                                        <Heart className={`w-5 h-5 ${isInWishlist(product.id) ? "fill-current" : ""}`} />
                                    </button>
                                    <button className="p-2 rounded-full border border-gray-200 dark:border-gray-700 hover:bg-blue-50 hover:text-blue-500 hover:border-blue-200 transition-all">
                                        <Share2 className="w-5 h-5" />
                                    </button>
                                </div>
                            </div>

                            <h1 className="text-4xl font-extrabold text-gray-900 dark:text-gray-100 mb-2 leading-tight">
                                {product.name}
                            </h1>

                            <p className="text-lg text-gray-500 dark:text-gray-400 mb-6">
                                {mockSpecs.grade} - {mockSpecs.variety}
                            </p>

                            <div className="flex items-center gap-4 mb-8">
                                <div className="flex items-center gap-1">
                                    {renderStars(4.8)}
                                </div>
                                <span className="text-sm font-semibold text-gray-900 dark:text-gray-100">4.8</span>
                                <span className="text-sm text-gray-500">(124 reviews)</span>
                                <div className="h-4 w-px bg-gray-200 dark:bg-gray-700 mx-1"></div>
                                <span className="flex items-center gap-1 text-xs font-bold text-green-600 bg-green-50 px-2 py-1 rounded">
                                    <CheckCircle2 className="w-3 h-3" /> {t("shop.inStockBadge") || "IN STOCK"}
                                </span>
                            </div>

                            <div className="bg-gray-50 dark:bg-gray-800/50 p-6 rounded-3xl mb-8 border border-gray-100 dark:border-gray-700">
                                <div className="flex items-baseline gap-4 mb-2">
                                    <span className="text-4xl font-black text-gray-900 dark:text-gray-100">
                                        {product.price.toFixed(2)} €
                                    </span>
                                    <span className="text-lg text-gray-500 line-through">
                                        {(product.price * 1.2).toFixed(2)} €
                                    </span>
                                    <span className="px-2 py-1 bg-red-500 text-white text-xs font-bold rounded">
                                        -20%
                                    </span>
                                </div>
                                <p className="text-sm text-green-600 font-bold mb-6">
                                    {t("shop.partnerOffer", { amount: (product.price * 0.2).toFixed(2) }) || `Save ${(product.price * 0.2).toFixed(2)}€ today – Special offer for partners`}
                                </p>

                                <div className="flex items-center gap-6 mb-6">
                                    <div className="flex flex-col gap-2">
                                        <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">{t("shop.quantity") || "Quantity"}</label>
                                        <div className="flex items-center border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 rounded-2xl p-1 shadow-sm">
                                            <button onClick={() => setQuantity(Math.max(1, quantity - 1))} className="w-10 h-10 flex items-center justify-center hover:bg-gray-50 dark:hover:bg-gray-800 rounded-xl transition-colors">
                                                <Minus className="w-4 h-4" />
                                            </button>
                                            <span className="w-12 text-center font-bold text-lg">{quantity}</span>
                                            <button onClick={() => setQuantity(quantity + 1)} className="w-10 h-10 flex items-center justify-center hover:bg-gray-50 dark:hover:bg-gray-800 rounded-xl transition-colors">
                                                <Plus className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>

                                    <div className="flex flex-col gap-2">
                                        <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">{t("shop.unitLabel") || "Unit"}</label>
                                        <select className="h-12 border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 rounded-2xl px-6 font-bold text-sm shadow-sm focus:ring-2 focus:ring-green-500 outline-none transition-all">
                                            <option>{product.uom}</option>
                                            <option>Case (25{product.uom})</option>
                                            <option>Pallet (500{product.uom})</option>
                                        </select>
                                    </div>
                                </div>

                                <Button className="w-full h-14 bg-green-600 hover:bg-green-700 text-white font-bold text-lg rounded-2xl shadow-lg shadow-green-600/20 hover:scale-[1.02] transition-all flex items-center justify-center gap-3">
                                    {t("shop.addToCart") || "Add to Cart"}
                                    <ChevronRight className="w-6 h-6" />
                                </Button>
                            </div>

                            <div className="space-y-4">
                                <div className="flex items-center gap-4 text-sm font-medium text-gray-600 dark:text-gray-300">
                                    <Truck className="w-5 h-5 text-green-600" />
                                    <span>{t("shop.freeDeliveryOffer", { amount: "150" }) || "Free Delivery on orders over 150€"}</span>
                                </div>
                                <div className="flex items-center gap-4 text-sm font-medium text-gray-600 dark:text-gray-300">
                                    <Calendar className="w-5 h-5 text-green-600" />
                                    <span>{t("shop.nextDeliveryInfo", { date: "Tuesday, Jan 27" }) || "Next Delivery: Tuesday, Jan 27"}</span>
                                </div>
                                <div className="flex items-center gap-4 text-sm font-medium text-gray-600 dark:text-gray-300">
                                    <ShieldCheck className="w-5 h-5 text-green-600" />
                                    <span>{t("shop.freshnessGuaranteed") || "100% Quality & Freshness Guaranteed"}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Tabs Section */}
                    <div className="mb-16">
                        <div className="flex border-b border-gray-200 dark:border-gray-700 mb-8 overflow-x-auto scrollbar-none">
                            {["description", "nutrition", "reviews", "shipping"].map((tab) => (
                                <button
                                    key={tab}
                                    onClick={() => setActiveTab(tab)}
                                    className={`py-4 px-8 text-sm font-bold uppercase tracking-wider transition-all border-b-2 whitespace-nowrap ${activeTab === tab
                                        ? "border-green-600 text-green-600"
                                        : "border-transparent text-gray-400 hover:text-gray-600"
                                        }`}
                                >
                                    {t(`shop.${tab}`) || tab.toUpperCase()}
                                </button>
                            ))}
                        </div>

                        <div className="max-w-4xl">
                            {activeTab === "description" && (
                                <div className="prose dark:prose-invert max-w-none">
                                    <h3 className="text-2xl font-bold mb-4">{t("shop.premium") || "Premium"} {product.name}</h3>
                                    <div className="text-gray-600 dark:text-gray-400 leading-relaxed space-y-4" dangerouslySetInnerHTML={{ __html: product.description || "No description available." }} />
                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mt-12 pt-12 border-t border-gray-100 dark:border-gray-800">
                                        <div>
                                            <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">{t("shop.origin") || "Origin"}</p>
                                            <p className="font-bold text-gray-900 dark:text-gray-100">{mockSpecs.origin}</p>
                                        </div>
                                        <div>
                                            <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">{t("shop.variety") || "Variety"}</p>
                                            <p className="font-bold text-gray-900 dark:text-gray-100">{mockSpecs.variety}</p>
                                        </div>
                                        <div>
                                            <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">{t("shop.shelfLife") || "Shelf Life"}</p>
                                            <p className="font-bold text-gray-900 dark:text-gray-100">{mockSpecs.shelfLife}</p>
                                        </div>
                                        <div>
                                            <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">{t("shop.storage") || "Storage"}</p>
                                            <p className="font-bold text-gray-900 dark:text-gray-100">{mockSpecs.storage}</p>
                                        </div>
                                    </div>
                                </div>
                            )}
                            {activeTab === "nutrition" && (
                                <div className="bg-gray-50 dark:bg-gray-800 p-8 rounded-3xl border border-gray-100 dark:border-gray-700">
                                    <h3 className="text-xl font-bold mb-6">{t("shop.nutritionFacts") || "Nutrition Facts"} (per 100g)</h3>
                                    <div className="space-y-4">
                                        {[
                                            { label: "Calories", value: "24 kcal" },
                                            { label: "Total Fat", value: "0.2g" },
                                            { label: "Sodium", value: "5mg" },
                                            { label: "Total Carbohydrate", value: "3.9g" },
                                            { label: "Protein", value: "0.9g" }
                                        ].map((item) => (
                                            <div key={item.label} className="flex justify-between border-b border-gray-200 dark:border-gray-700 pb-2">
                                                <span className="font-medium">{item.label}</span>
                                                <span className="font-bold">{item.value}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Related Products */}
                    {relatedProducts.length > 0 && (
                        <div>
                            <div className="flex items-center justify-between mb-8">
                                <h2 className="text-3xl font-black text-gray-900 dark:text-gray-100">{t("shop.relatedProducts") || "Related Products"}</h2>
                                <Link href="/shop/all" className="text-green-600 font-bold hover:underline">{t("shop.viewAll") || "View All"}</Link>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
                                {relatedProducts.map((p) => (
                                    <Card key={p.id} className="border-none shadow-sm hover:shadow-xl transition-all rounded-3xl overflow-hidden group cursor-pointer" onClick={() => router.push(`/shop/product/${p.id}`)}>
                                        <div className="relative aspect-square overflow-hidden bg-gray-50 dark:bg-gray-800">
                                            {p.image ? (
                                                <Image src={p.image} alt={p.name} fill className="object-contain group-hover:scale-110 transition-transform duration-500" unoptimized />
                                            ) : (
                                                <Package className="w-12 h-12 text-gray-200 m-auto" />
                                            )}
                                        </div>
                                        <CardContent className="p-6">
                                            <h4 className="font-bold text-gray-900 dark:text-gray-100 mb-1 line-clamp-1">{p.name}</h4>
                                            <p className="text-xs text-gray-500 mb-4">{p.brand || p.itemGroup}</p>
                                            <div className="flex items-center justify-between">
                                                <span className="text-xl font-black text-orange-500">{p.price.toFixed(2)}€</span>
                                                <button className="w-10 h-10 bg-green-50 text-green-600 hover:bg-green-600 hover:text-white rounded-xl flex items-center justify-center transition-all">
                                                    <Plus className="w-5 h-5" />
                                                </button>
                                            </div>
                                        </CardContent>
                                    </Card>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                <footer className="bg-white dark:bg-gray-900 border-t border-gray-100 dark:border-gray-800 px-8 py-12">
                    <div className="flex flex-col md:flex-row items-center justify-between gap-8">
                        <div className="flex items-center gap-2">
                            <div className="w-10 h-10 bg-green-600 rounded-xl flex items-center justify-center">
                                <span className="text-white font-bold text-lg">CC</span>
                            </div>
                            <span className="font-black text-xl text-gray-900 dark:text-gray-100">Culinary Platform</span>
                        </div>
                        <p className="text-sm text-gray-500 font-medium">© 2026 CC Culinary Collective. Premium Quality Supplies.</p>
                        <div className="flex gap-8">
                            <span className="text-sm text-gray-400 hover:text-gray-900 dark:hover:text-white cursor-pointer transition-colors font-bold uppercase tracking-wider">{t("common.privacy") || "Privacy"}</span>
                            <span className="text-sm text-gray-400 hover:text-gray-900 dark:hover:text-white cursor-pointer transition-colors font-bold uppercase tracking-wider">{t("common.terms") || "Terms"}</span>
                            <span className="text-sm text-gray-400 hover:text-gray-900 dark:hover:text-white cursor-pointer transition-colors font-bold uppercase tracking-wider">{t("common.support") || "Support"}</span>
                        </div>
                    </div>
                </footer>
            </main>
        </div>
    );
}
