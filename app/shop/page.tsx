"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
    ShoppingCart,
    Search,
    Bell,
    User,
    Settings,
    LogOut,
    ChevronRight,
    Star,
    Plus,
    Package,
    Heart,
} from "lucide-react";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import ThemeToggle from "@/components/ThemeToggle";
import Sidebar from "@/components/Sidebar";
import { useLanguage } from "@/contexts/LanguageContext";
import { useWishlist } from "@/contexts/WishlistContext";
import ProductCardSkeleton from "@/components/ProductCardSkeleton";
import Image from "next/image";

interface ItemGroup {
    id: string;
    name: string;
    image: string | null;
    parentGroup: string;
    isGroup: number;
}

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

interface Supplier {
    id: string;
    name: string;
    image: string;
    supplierGroup: string;
    country: string;
}

export default function ShopPage() {
    const router = useRouter();
    const { t } = useLanguage();
    const { toggleWishlist, isInWishlist } = useWishlist();
    const { data: session, status } = useSession();
    const [user, setUser] = useState<any | null>(null);
    const [userEmail, setUserEmail] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
    const profileDropdownRef = useRef<HTMLDivElement>(null);

    const [categories, setCategories] = useState<ItemGroup[]>([]);
    const [featuredProducts, setFeaturedProducts] = useState<Product[]>([]);
    const [suppliers, setSuppliers] = useState<Supplier[]>([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [loadingProducts, setLoadingProducts] = useState(true);

    useEffect(() => {
        if (status === "loading") return;

        if (typeof window !== "undefined") {
            const storedUser = sessionStorage.getItem("user");
            const storedEmail = sessionStorage.getItem("userEmail");

            // OAuth Check
            if ((!storedUser || !storedEmail) && session?.user) {
                setUser({
                    email: session.user.email,
                    name: session.user.name,
                });
                setUserEmail(session.user.email || "");
                setLoading(false);
                return;
            }

            if (!storedUser || !storedEmail) {
                router.push("/");
                return;
            }

            try {
                setUser(JSON.parse(storedUser));
                setUserEmail(storedEmail);
                setLoading(false);
            } catch (error) {
                console.error("Error parsing user data:", error);
                router.push("/");
            }
        }
    }, [router, session, status]);

    // Fetch categories, products and suppliers
    useEffect(() => {
        if (!loading) {
            fetchCategories();
            fetchFeaturedProducts();
            fetchSuppliers();
        }
    }, [loading]);

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (profileDropdownRef.current && !profileDropdownRef.current.contains(event.target as Node)) {
                setProfileDropdownOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const fetchCategories = async () => {
        try {
            const res = await fetch("/api/erp/get-item-groups");
            const data = await res.json();
            if (data.success) {
                setCategories(data.groups || []);
            }
        } catch (error) {
            console.error("Error fetching categories:", error);
        }
    };

    const fetchFeaturedProducts = async () => {
        setLoadingProducts(true);
        try {
            const res = await fetch("/api/erp/get-items?limit=8");
            const data = await res.json();
            if (data.success) {
                setFeaturedProducts(data.items || []);
            }
        } catch (error) {
            console.error("Error fetching products:", error);
        } finally {
            setLoadingProducts(false);
        }
    };

    const fetchSuppliers = async () => {
        try {
            const res = await fetch("/api/erp/get-suppliers");
            const data = await res.json();
            if (data.success) {
                setSuppliers(data.brands || []);
            }
        } catch (error) {
            console.error("Error fetching suppliers:", error);
        }
    };

    const handleLogout = () => {
        if (typeof window !== "undefined") {
            sessionStorage.removeItem("user");
            sessionStorage.removeItem("userEmail");
            localStorage.removeItem("rememberMe");
            localStorage.removeItem("userEmail");
        }
        router.push("/");
    };

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        if (searchQuery.trim()) {
            router.push(`/shop/all?search=${encodeURIComponent(searchQuery.trim())}`);
        }
    };

    if (loading) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-gray-50 dark:bg-gray-900">
                <div className="text-gray-600 dark:text-gray-400">{t("common.loading")}</div>
            </div>
        );
    }

    // Category icons - simple emoji mapping
    const getCategoryIcon = (name: string) => {
        const lower = name.toLowerCase();
        if (lower.includes("fruit") || lower.includes("produce") || lower.includes("vegetable")) return "🍓";
        if (lower.includes("beverage") || lower.includes("drink")) return "🍹";
        if (lower.includes("meat") || lower.includes("poultry")) return "🥩";
        if (lower.includes("dairy") || lower.includes("milk")) return "🧀";
        if (lower.includes("bakery") || lower.includes("bread")) return "🍞";
        if (lower.includes("seafood") || lower.includes("fish")) return "🐟";
        if (lower.includes("spice") || lower.includes("herb")) return "🌿";
        if (lower.includes("frozen")) return "❄️";
        if (lower.includes("oil") || lower.includes("sauce")) return "🫒";
        if (lower.includes("grain") || lower.includes("cereal") || lower.includes("pasta")) return "🌾";
        return "📦";
    };

    return (
        <div className="flex min-h-screen bg-gray-50 dark:bg-gray-900">
            <Sidebar onLogout={handleLogout} />

            <main className="flex-1 overflow-auto">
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
                            {/* Search Bar */}
                            <form onSubmit={handleSearch} className="hidden md:flex items-center">
                                <div className="relative">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                                    <input
                                        type="text"
                                        placeholder={t("shop.searchProducts")}
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        className="pl-10 pr-4 py-2 w-64 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
                                    />
                                </div>
                            </form>
                            <ThemeToggle />
                            <LanguageSwitcher />
                            <button type="button" className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors relative" aria-label="Cart">
                                <ShoppingCart className="w-5 h-5 text-gray-600 dark:text-gray-300" />
                                <span className="absolute -top-1 -right-1 w-4 h-4 bg-green-500 rounded-full text-[10px] text-white flex items-center justify-center font-bold">0</span>
                            </button>
                            <button type="button" className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors relative" aria-label="Notifications">
                                <Bell className="w-5 h-5 text-gray-600 dark:text-gray-300" />
                                <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full" />
                            </button>
                            {/* Profile */}
                            <div className="relative" ref={profileDropdownRef}>
                                <button
                                    type="button"
                                    onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                                    className="w-10 h-10 bg-green-100 dark:bg-green-900/40 rounded-full flex items-center justify-center hover:ring-2 hover:ring-green-300 dark:hover:ring-green-600 transition-all"
                                >
                                    <User className="w-5 h-5 text-green-600 dark:text-green-400" />
                                </button>
                                {profileDropdownOpen && (
                                    <div className="absolute top-full right-0 mt-2 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 py-2 min-w-[180px] z-50">
                                        <div className="px-4 py-2 border-b border-gray-100 dark:border-gray-700">
                                            <p className="text-sm font-medium text-gray-900 dark:text-gray-100">{userEmail}</p>
                                        </div>
                                        <button type="button" onClick={() => { setProfileDropdownOpen(false); handleLogout(); }} className="w-full flex items-center gap-3 px-4 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors text-left">
                                            <LogOut className="w-4 h-4" />
                                            <span>{t("sidebar.logout")}</span>
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </header>

                {/* Hero Banner */}
                <section className="bg-green-600 dark:bg-green-800 text-white px-8 py-12">
                    <div className="max-w-4xl">
                        <h1 className="text-3xl md:text-4xl font-bold mb-3">{t("shop.heroTitle")}</h1>
                        <p className="text-green-100 text-lg mb-6">{t("shop.heroSubtitle")}</p>
                        <Link href="/shop/all">
                            <Button className="bg-white text-green-700 hover:bg-green-50 font-semibold px-6 py-2.5 rounded-full">
                                {t("shop.browseCatalog")}
                            </Button>
                        </Link>
                    </div>
                </section>

                <section className="px-8 py-8">
                    <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-5">{t("shop.shopByBrands")}</h2>
                    <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-thin">
                        {suppliers.length > 0 ? suppliers.map((supplier) => (
                            <Link
                                key={supplier.id}
                                href={`/shop/all?brand=${encodeURIComponent(supplier.name)}`}
                                className="flex-shrink-0 flex flex-col items-center gap-2 px-5 py-3 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl hover:border-green-400 dark:hover:border-green-500 hover:shadow-md transition-all min-w-[110px] group"
                            >
                                <div className="w-12 h-12 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center overflow-hidden flex-shrink-0">
                                    {supplier.image && !supplier.image.includes("default") ? (
                                        <Image src={`/api/erp/proxy-image?url=${encodeURIComponent(supplier.image)}`} alt={supplier.name} width={48} height={48} className="w-full h-full object-cover" unoptimized />
                                    ) : (
                                        <span className="text-xl font-bold text-green-600">{supplier.name?.charAt(0)}</span>
                                    )}
                                </div>
                                <span className="text-xs font-medium text-gray-700 dark:text-gray-300 text-center whitespace-nowrap group-hover:text-green-600 dark:group-hover:text-green-400">{supplier.name}</span>
                            </Link>
                        )) : (
                            // Skeleton placeholders
                            Array.from({ length: 6 }).map((_, i) => (
                                <div key={i} className="flex-shrink-0 flex flex-col items-center gap-2 px-5 py-3 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl min-w-[110px] animate-pulse">
                                    <div className="w-8 h-8 bg-gray-200 dark:bg-gray-700 rounded-full" />
                                    <div className="w-16 h-3 bg-gray-200 dark:bg-gray-700 rounded" />
                                </div>
                            ))
                        )}
                    </div>
                </section>

                {/* Featured Products */}
                <section className="px-8 pb-8">
                    <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-5">{t("shop.featuredProducts")}</h2>
                    {loadingProducts ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                            {Array.from({ length: 4 }).map((_, i) => (
                                <ProductCardSkeleton key={i} />
                            ))}
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                            {featuredProducts.map((product) => (
                                <Card key={product.id} className="border-gray-200 dark:border-gray-700 overflow-hidden group hover:shadow-lg transition-all bg-white dark:bg-gray-800 cursor-pointer" onClick={() => router.push(`/shop/product/${product.id}`)}>
                                    <div className="relative h-48 bg-gray-100 dark:bg-gray-700 overflow-hidden">
                                        {product.image ? (
                                            <Image
                                                src={product.image}
                                                alt={product.name}
                                                fill
                                                className="object-cover group-hover:scale-105 transition-transform duration-300"
                                                unoptimized
                                            />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center">
                                                <Package className="w-12 h-12 text-gray-300 dark:text-gray-500" />
                                            </div>
                                        )}
                                        {product.itemGroup && (
                                            <span className="absolute top-3 left-3 px-2 py-1 bg-green-500 text-white text-[10px] font-semibold rounded">
                                                {product.itemGroup}
                                            </span>
                                        )}
                                        <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                                            <button
                                                onClick={(e) => { e.stopPropagation(); toggleWishlist(product.id); }}
                                                className={`w-8 h-8 rounded-full shadow flex items-center justify-center transition-colors ${isInWishlist(product.id)
                                                    ? "bg-red-50 text-red-600"
                                                    : "bg-white text-gray-400 hover:text-red-500 hover:bg-red-50"
                                                    }`}
                                            >
                                                <Heart className={`w-4 h-4 ${isInWishlist(product.id) ? "fill-current" : ""}`} />
                                            </button>
                                        </div>
                                    </div>
                                    <CardContent className="p-4">
                                        <h4 className="font-semibold text-gray-900 dark:text-gray-100 text-sm mb-1 line-clamp-1">{product.name}</h4>
                                        <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">{product.brand || product.itemGroup}</p>
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-baseline gap-1">
                                                <span className="text-lg font-bold text-orange-500">{product.price.toFixed(2)}€</span>
                                                <span className="text-xs text-gray-400">/{product.uom}</span>
                                            </div>
                                        </div>
                                        <Button className="w-full mt-3 bg-green-600 hover:bg-green-700 text-white text-sm font-medium">
                                            <Plus className="w-4 h-4 mr-1" /> {t("shop.addToCart")}
                                        </Button>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    )}
                    <div className="flex justify-center mt-8">
                        <Link href="/shop/all">
                            <Button className="bg-green-600 hover:bg-green-700 text-white px-8 py-2.5 rounded-full font-medium">
                                {t("shop.viewAllProducts")}
                            </Button>
                        </Link>
                    </div>
                </section>

                {/* Top Suppliers */}
                {suppliers.length > 0 && (
                    <section className="px-8 pb-10">
                        <div className="flex items-center justify-between mb-5">
                            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">{t("shop.topSuppliers")}</h2>
                            <button type="button" className="text-sm text-green-600 dark:text-green-400 hover:underline font-medium">{t("shop.viewAllSuppliers")}</button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                            {suppliers.slice(0, 4).map((supplier) => (
                                <Card key={supplier.id} className="border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:shadow-md transition-shadow">
                                    <CardContent className="p-4 flex items-center gap-4">
                                        <div className="w-12 h-12 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center overflow-hidden flex-shrink-0">
                                            {supplier.image && !supplier.image.includes("default") ? (
                                                <Image src={`/api/erp/proxy-image?url=${encodeURIComponent(supplier.image)}`} alt={supplier.name} width={48} height={48} className="w-full h-full object-cover" unoptimized />
                                            ) : (
                                                <span className="text-lg font-bold text-green-600">{supplier.name?.charAt(0)}</span>
                                            )}
                                        </div>
                                        <div className="min-w-0">
                                            <h4 className="font-semibold text-gray-900 dark:text-gray-100 text-sm truncate">{supplier.name}</h4>
                                            <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{supplier.supplierGroup}</p>
                                            <div className="flex items-center gap-2 mt-1">
                                                <span className="text-xs text-orange-500 font-medium flex items-center gap-0.5">
                                                    <Star className="w-3 h-3 fill-orange-400 text-orange-400" /> 4.8/5
                                                </span>
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    </section>
                )}

                {/* Footer */}
                <footer className="bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 px-8 py-6">
                    <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                        <div className="flex items-center gap-2">
                            <div className="w-8 h-8 bg-green-600 rounded-lg flex items-center justify-center">
                                <span className="text-white font-bold text-sm">CC</span>
                            </div>
                            <span className="font-semibold text-gray-700 dark:text-gray-300">{t("sidebar.appName")}</span>
                        </div>
                        <p className="text-sm text-gray-500 dark:text-gray-400">© 2026 Culinary Platform. All rights reserved.</p>
                        <div className="flex items-center gap-6">
                            <button type="button" className="text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200">Privacy Policy</button>
                            <button type="button" className="text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200">Terms of Service</button>
                            <button type="button" className="text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200">Support</button>
                        </div>
                    </div>
                </footer>
            </main>
        </div>
    );
}
