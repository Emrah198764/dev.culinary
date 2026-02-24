"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
    ShoppingCart,
    Search,
    Bell,
    User,
    LogOut,
    Heart,
    Eye,
    Minus,
    Plus,
    ChevronLeft,
    ChevronRight,
    LayoutGrid,
    List,
    Package,
} from "lucide-react";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import ThemeToggle from "@/components/ThemeToggle";
import Sidebar from "@/components/Sidebar";
import { useLanguage } from "@/contexts/LanguageContext";
import { useWishlist } from "@/contexts/WishlistContext";
import ProductDetailModal from "@/components/ProductDetailModal";
import { useCompare } from "@/contexts/CompareContext";
import { ArrowLeftRight } from "lucide-react";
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

interface ProductGroup {
    key: string;          // product name used as group key
    primary: Product;     // cheapest / first product shown on card
    others: Product[];    // remaining sellers for the same product
    hasPriceDiff: boolean; // true when cheapest price < at least one other seller
}

export default function ShopCategoryPage({ params }: { params: { category: string } }) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { t } = useLanguage();
    const { addToCompare, removeFromCompare, isInCompare, compareList } = useCompare();
    const { toggleWishlist, isInWishlist } = useWishlist();
    const { data: session, status } = useSession();
    const category = decodeURIComponent(params.category);

    const [user, setUser] = useState<any | null>(null);
    const [userEmail, setUserEmail] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
    const profileDropdownRef = useRef<HTMLDivElement>(null);

    const [categories, setCategories] = useState<ItemGroup[]>([]);
    const [products, setProducts] = useState<Product[]>([]);
    const [loadingProducts, setLoadingProducts] = useState(true);
    const [searchQuery, setSearchQuery] = useState(searchParams.get("search") || "");
    const [selectedCategory, setSelectedCategory] = useState(category === "all" ? "" : category);
    const [selectedBrands, setSelectedBrands] = useState<string[]>(
        searchParams.get("brand") ? searchParams.get("brand")!.split(",") : []
    );
    const [priceRange, setPriceRange] = useState("");
    const [minPrice, setMinPrice] = useState("");
    const [maxPrice, setMaxPrice] = useState("");
    const [sortBy, setSortBy] = useState("best_match");
    const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
    const [currentPage, setCurrentPage] = useState(1);
    const [totalProducts, setTotalProducts] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [quantities, setQuantities] = useState<Record<string, number>>({});
    const [allBrands, setAllBrands] = useState<string[]>([]);
    const [authorizedBrands, setAuthorizedBrands] = useState<string[] | null>(null);
    const [availability, setAvailability] = useState("in_stock");
    const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

    const [itemsPerPage, setItemsPerPage] = useState(10);
    const [expandedGroups, setExpandedGroups] = useState<string[]>([]);

    // Group products by name, put cheapest first
    const groupProducts = (prods: Product[]): ProductGroup[] => {
        const map = new Map<string, Product[]>();
        for (const p of prods) {
            const key = p.name.trim().toLowerCase();
            if (!map.has(key)) map.set(key, []);
            map.get(key)!.push(p);
        }
        const groups: ProductGroup[] = [];
        map.forEach((items, key) => {
            const sorted = [...items].sort((a, b) => a.price - b.price);
            const primary = sorted[0];
            const others = sorted.slice(1);
            const hasPriceDiff = others.some(o => o.price > primary.price);
            groups.push({ key, primary, others, hasPriceDiff });
        });
        return groups;
    };

    const toggleGroup = (key: string) => {
        setExpandedGroups(prev =>
            prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
        );
    };

    const fetchUserBrands = useCallback(async (email: string) => {
        try {
            const res = await fetch("/api/erp/get-lead", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email }),
            });
            const data = await res.json();
            if (data.success && data.lead && data.lead.selectedBrands) {
                const brands = Array.isArray(data.lead.selectedBrands)
                    ? data.lead.selectedBrands.map((b: any) => b.brandName || b.brandId)
                    : [];
                setAuthorizedBrands(brands);
            } else {
                setAuthorizedBrands([]);
            }
        } catch (error) {
            console.error("Error fetching user brands:", error);
            setAuthorizedBrands([]);
        }
    }, []);

    const fetchCategories = useCallback(async () => {
        try {
            const res = await fetch("/api/erp/get-item-groups");
            const data = await res.json();
            if (data.success) {
                setCategories(data.groups || []);
            }
        } catch (error) {
            console.error("Error fetching categories:", error);
        }
    }, []);

    const fetchProducts = useCallback(async () => {
        setLoadingProducts(true);
        try {
            const params = new URLSearchParams();
            if (selectedCategory) params.set("item_group", selectedCategory);
            if (searchQuery) params.set("search", searchQuery);
            if (minPrice) params.set("min_price", minPrice);
            if (maxPrice) params.set("max_price", maxPrice);
            if (selectedBrands.length > 0) params.set("brand", selectedBrands.join(","));
            if (sortBy !== "best_match") params.set("sort", sortBy);

            // Fetch all raw items; grouping & pagination happen on the frontend
            params.set("page", "1");
            params.set("limit", "1000");

            const res = await fetch(`/api/erp/get-items?${params.toString()}`);
            const data = await res.json();
            if (data.success) {
                setProducts(data.items || []);
                setTotalProducts(data.total || 0);
                setTotalPages(data.totalPages || 1);
            }
        } catch (error) {
            console.error("Error fetching products:", error);
        } finally {
            setLoadingProducts(false);
        }
    }, [selectedCategory, searchQuery, minPrice, maxPrice, selectedBrands, sortBy]);

    const fetchAllBrands = useCallback(async () => {
        try {
            const res = await fetch("/api/erp/get-suppliers");
            const data = await res.json();
            if (data.success) {
                const brands = (data.brands || []).map((b: any) => b.name);
                setAllBrands(brands);
            }
        } catch (error) {
            console.error("Error fetching all brands:", error);
        }
    }, []);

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
                fetchUserBrands(session.user.email || "");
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
                fetchUserBrands(storedEmail);
                setLoading(false);
            } catch {
                router.push("/");
            }
        }
    }, [router, fetchUserBrands, session, status]);

    useEffect(() => {
        if (!loading) {
            fetchCategories();
            fetchAllBrands();
        }
    }, [loading, fetchCategories, fetchAllBrands]);

    useEffect(() => {
        if (!loading) {
            fetchProducts();
        }
    }, [loading, fetchProducts]);

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (profileDropdownRef.current && !profileDropdownRef.current.contains(event.target as Node)) {
                setProfileDropdownOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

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
        setCurrentPage(1);
        fetchProducts();
    };

    const handleCategoryChange = (catId: string) => {
        setSelectedCategory(catId === selectedCategory ? "" : catId);
        setCurrentPage(1);
    };

    const handleClearFilters = () => {
        setSelectedCategory("");
        setSelectedBrands([]);
        setPriceRange("");
        setMinPrice("");
        setMaxPrice("");
        setSearchQuery("");
        setAvailability("in_stock");
        setCurrentPage(1);
    };

    const handlePriceRangeSelect = (range: string) => {
        if (priceRange === range) {
            setPriceRange("");
            setMinPrice("");
            setMaxPrice("");
        } else {
            setPriceRange(range);
            switch (range) {
                case "Under 25€":
                    setMinPrice("");
                    setMaxPrice("25");
                    break;
                case "25€ - 50€":
                    setMinPrice("25");
                    setMaxPrice("50");
                    break;
                case "50€ - 100€":
                    setMinPrice("50");
                    setMaxPrice("100");
                    break;
                case "Over 100€":
                    setMinPrice("100");
                    setMaxPrice("");
                    break;
            }
        }
        setCurrentPage(1);
    };

    const updateQuantity = (productId: string, delta: number) => {
        setQuantities((prev) => {
            const current = prev[productId] || 1;
            const newVal = Math.max(1, current + delta);
            return { ...prev, [productId]: newVal };
        });
    };

    const getQuantity = (productId: string) => quantities[productId] || 1;

    if (loading) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-gray-50 dark:bg-gray-900">
                <div className="text-gray-600 dark:text-gray-400">{t("common.loading")}</div>
            </div>
        );
    }

    const displayCategory = selectedCategory || category;
    const pageTitle = displayCategory === "all" ? t("shop.allProducts") : displayCategory;

    // Server-side filtering is now used for both searching and brands
    const filteredProducts = products;
    const groupedProducts = groupProducts(filteredProducts);
    // Client-side pagination over the grouped unique products
    const totalPagesLocal = Math.max(1, Math.ceil(groupedProducts.length / itemsPerPage));
    const safePage = Math.min(currentPage, totalPagesLocal);
    const pagedGroups = groupedProducts.slice((safePage - 1) * itemsPerPage, safePage * itemsPerPage);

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
                            <div className="relative" ref={profileDropdownRef}>
                                <button type="button" onClick={() => setProfileDropdownOpen(!profileDropdownOpen)} className="w-10 h-10 bg-green-100 dark:bg-green-900/40 rounded-full flex items-center justify-center hover:ring-2 hover:ring-green-300 dark:hover:ring-green-600 transition-all">
                                    <User className="w-5 h-5 text-green-600 dark:text-green-400" />
                                </button>
                                {profileDropdownOpen && (
                                    <div className="absolute top-full right-0 mt-2 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 py-2 min-w-[180px] z-50">
                                        <div className="px-4 py-2 border-b border-gray-100 dark:border-gray-700">
                                            <p className="text-sm font-medium text-gray-900 dark:text-gray-100">{userEmail}</p>
                                        </div>
                                        <button type="button" onClick={() => { setProfileDropdownOpen(false); handleLogout(); }} className="w-full flex items-center gap-3 px-4 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors text-left">
                                            <LogOut className="w-4 h-4" /><span>{t("sidebar.logout")}</span>
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </header>

                {/* Compare Floating Button */}
                {compareList.length > 0 && (
                    <div className="fixed bottom-6 right-6 z-50">
                        <Link href="/shop/compare">
                            <Button className="bg-blue-600 hover:bg-blue-700 text-white shadow-lg rounded-full px-6 py-3 flex items-center gap-2">
                                <ArrowLeftRight className="w-5 h-5" />
                                <span className="font-semibold">{t("shop.compareProducts") || "Compare"} ({compareList.length})</span>
                            </Button>
                        </Link>
                    </div>
                )}

                {/* Breadcrumb */}
                <div className="px-8 py-3 text-sm">
                    <span className="text-green-600 dark:text-green-400">
                        <Link href="/shop" className="hover:underline">Shop</Link>
                    </span>
                    <span className="text-gray-400 mx-1">&gt;</span>
                    <span className="text-gray-700 dark:text-gray-300 font-medium">{pageTitle}</span>
                </div>

                <div className="flex px-8 pb-10 gap-6">
                    {/* LEFT SIDEBAR - Filters */}
                    <aside className="w-64 flex-shrink-0 hidden lg:block">
                        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 sticky top-20">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="font-semibold text-gray-900 dark:text-gray-100">{t("shop.filters")}</h3>
                                <button type="button" onClick={handleClearFilters} className="text-xs text-green-600 dark:text-green-400 hover:underline font-medium">
                                    {t("shop.clearAll")}
                                </button>
                            </div>

                            {/* Categories */}
                            <div className="mb-6">
                                <h4 className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-3">{t("shop.categories")}</h4>
                                <ul className="space-y-2 max-h-48 overflow-y-auto">
                                    {categories.map((cat) => (
                                        <li key={cat.id}>
                                            <label className="flex items-center gap-2 cursor-pointer group">
                                                <input
                                                    type="checkbox"
                                                    checked={selectedCategory === cat.id}
                                                    onChange={() => handleCategoryChange(cat.id)}
                                                    className="w-4 h-4 rounded border-gray-300 text-green-600 focus:ring-green-500"
                                                />
                                                <span className="text-sm text-gray-700 dark:text-gray-300 group-hover:text-green-600 dark:group-hover:text-green-400">{cat.name}</span>
                                            </label>
                                        </li>
                                    ))}
                                </ul>
                            </div>

                            {/* Price Range */}
                            <div className="mb-6">
                                <h4 className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-3">{t("shop.priceRange")}</h4>
                                <div className="flex gap-2 mb-3">
                                    <input
                                        type="number"
                                        placeholder="Min"
                                        value={minPrice}
                                        onChange={(e) => { setMinPrice(e.target.value); setPriceRange(""); setCurrentPage(1); }}
                                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-sm text-gray-900 dark:text-gray-100"
                                    />
                                    <input
                                        type="number"
                                        placeholder="Max"
                                        value={maxPrice}
                                        onChange={(e) => { setMaxPrice(e.target.value); setPriceRange(""); setCurrentPage(1); }}
                                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-sm text-gray-900 dark:text-gray-100"
                                    />
                                </div>
                                <div className="space-y-2">
                                    {["Under 25€", "25€ - 50€", "50€ - 100€", "Over 100€"].map((range) => (
                                        <label key={range} className="flex items-center gap-2 cursor-pointer">
                                            <input type="radio" name="price" value={range} checked={priceRange === range} onChange={() => handlePriceRangeSelect(range)} className="w-4 h-4 text-green-600 focus:ring-green-500" />
                                            <span className="text-sm text-gray-700 dark:text-gray-300">{range}</span>
                                        </label>
                                    ))}
                                </div>
                            </div>

                            {/* Brands */}
                            {allBrands.length > 0 && (
                                <div className="mb-6">
                                    <h4 className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-3">{t("shop.brands")}</h4>
                                    <ul className="space-y-2 max-h-32 overflow-y-auto">
                                        {allBrands.map((brand) => (
                                            <li key={brand}>
                                                <label className="flex items-center gap-2 cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={selectedBrands.includes(brand)}
                                                        onChange={() => {
                                                            setSelectedBrands((prev) =>
                                                                prev.includes(brand) ? prev.filter((b) => b !== brand) : [...prev, brand]
                                                            );
                                                        }}
                                                        className="w-4 h-4 rounded border-gray-300 text-green-600 focus:ring-green-500"
                                                    />
                                                    <span className="text-sm text-gray-700 dark:text-gray-300">{brand}</span>
                                                </label>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}

                            {/* Availability */}
                            <div>
                                <h4 className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-3">{t("shop.availability")}</h4>
                                <div className="space-y-2">
                                    <label className="flex items-center gap-2 cursor-pointer">
                                        <input type="checkbox" checked={availability === "in_stock"} onChange={() => setAvailability(availability === "in_stock" ? "" : "in_stock")} className="w-4 h-4 rounded border-gray-300 text-green-600 focus:ring-green-500" />
                                        <span className="text-sm text-gray-700 dark:text-gray-300">{t("shop.inStock")}</span>
                                    </label>
                                    <label className="flex items-center gap-2 cursor-pointer">
                                        <input type="checkbox" checked={availability === "pre_order"} onChange={() => setAvailability(availability === "pre_order" ? "" : "pre_order")} className="w-4 h-4 rounded border-gray-300 text-green-600 focus:ring-green-500" />
                                        <span className="text-sm text-gray-700 dark:text-gray-300">{t("shop.preOrder")}</span>
                                    </label>
                                </div>
                            </div>
                        </div>
                    </aside>

                    {/* MAIN CONTENT - Product Grid */}
                    <div className="flex-1">
                        {/* Header */}
                        <div className="flex items-center justify-between mb-6">
                            <div>
                                <h1 className="text-xl font-bold text-gray-900 dark:text-gray-100">{pageTitle}</h1>
                                <p className="text-sm text-gray-500 dark:text-gray-400">
                                    {t("shop.showing")} {groupedProducts.length} {t("shop.productsLabel")}
                                </p>
                            </div>
                            <div className="flex items-center gap-3">
                                <Button variant="outline" className="border-orange-400 text-orange-500 hover:bg-orange-50 dark:hover:bg-orange-900/20 text-sm font-medium">
                                    {t("shop.compare")}
                                </Button>
                                <div className="flex items-center gap-2">
                                    <span className="text-sm text-gray-600 dark:text-gray-400">{t("shop.sortBy")}:</span>
                                    <select
                                        value={sortBy}
                                        onChange={(e) => setSortBy(e.target.value)}
                                        className="border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-1.5 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-green-500"
                                    >
                                        <option value="best_match">{t("shop.bestMatch")}</option>
                                        <option value="price_asc">{t("shop.priceLowHigh")}</option>
                                        <option value="price_desc">{t("shop.priceHighLow")}</option>
                                        <option value="name_asc">{t("shop.nameAZ")}</option>
                                    </select>
                                </div>
                                <div className="flex items-center border border-gray-300 dark:border-gray-600 rounded-lg overflow-hidden">
                                    <button type="button" onClick={() => setViewMode("grid")} className={`p-2 ${viewMode === "grid" ? "bg-green-50 dark:bg-green-900/30 text-green-600" : "text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700"}`}>
                                        <LayoutGrid className="w-4 h-4" />
                                    </button>
                                    <button type="button" onClick={() => setViewMode("list")} className={`p-2 ${viewMode === "list" ? "bg-green-50 dark:bg-green-900/30 text-green-600" : "text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700"}`}>
                                        <List className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Product Grid — grouped by product name */}
                        {loadingProducts ? (
                            <div className={viewMode === "grid" ? "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6" : "space-y-4"}>
                                {Array.from({ length: itemsPerPage }).map((_, i) => (
                                    <ProductCardSkeleton key={i} viewMode={viewMode} />
                                ))}
                            </div>
                        ) : groupedProducts.length === 0 ? (
                            <div className="text-center py-20">
                                <Package className="w-16 h-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                                <p className="text-gray-500 dark:text-gray-400 text-lg">{t("shop.noProducts")}</p>
                                <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">{t("shop.tryDifferentFilter")}</p>
                            </div>
                        ) : (
                            <div className={viewMode === "grid" ? "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6" : "space-y-4"}>
                                {pagedGroups.map((group) => {
                                    const product = group.primary;
                                    const isExpanded = expandedGroups.includes(group.key);
                                    return (
                                        <div key={group.key} className="flex flex-col">
                                            {/* Primary product card */}
                                            <Card
                                                className="border-gray-200 dark:border-gray-700 overflow-hidden group hover:shadow-lg transition-all bg-white dark:bg-gray-800 cursor-pointer"
                                                onClick={() => router.push(`/shop/product/${product.id}`)}
                                            >
                                                <div className="relative h-52 bg-gray-100 dark:bg-gray-700 overflow-hidden">
                                                    {product.image ? (
                                                        <Image src={product.image} alt={product.name} fill className="object-cover group-hover:scale-105 transition-transform duration-300" unoptimized />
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
                                                    {/* lowestPrice badge — only when primary price is cheaper than others */}
                                                    {group.hasPriceDiff && (
                                                        <span className="absolute bottom-3 left-3 px-2 py-1 bg-orange-500 text-white text-[10px] font-semibold rounded flex items-center gap-1">
                                                            ✓ {t("shop.lowestPrice")}
                                                        </span>
                                                    )}
                                                    <div className="absolute top-3 right-3 flex flex-col gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                        <button type="button" onClick={(e) => { e.stopPropagation(); isInCompare(product.id) ? removeFromCompare(product.id) : addToCompare(product as any); }} className={`w-8 h-8 rounded-full shadow flex items-center justify-center transition-colors ${isInCompare(product.id) ? "bg-blue-600 text-white hover:bg-blue-700" : "bg-white dark:bg-gray-800 text-gray-400 hover:text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/20"}`}>
                                                            <ArrowLeftRight className="w-4 h-4" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={(e) => { e.stopPropagation(); toggleWishlist(product.id); }}
                                                            className={`w-8 h-8 rounded-full shadow flex items-center justify-center transition-colors ${isInWishlist(product.id)
                                                                ? "bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400"
                                                                : "bg-white dark:bg-gray-800 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20"
                                                                }`}
                                                        >
                                                            <Heart className={`w-4 h-4 ${isInWishlist(product.id) ? "fill-current" : ""}`} />
                                                        </button>
                                                        <button type="button" onClick={(e) => { e.stopPropagation(); setSelectedProduct(product); }} className="w-8 h-8 bg-white dark:bg-gray-800 rounded-full shadow flex items-center justify-center hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors">
                                                            <Eye className="w-4 h-4 text-gray-400 hover:text-blue-500" />
                                                        </button>
                                                    </div>
                                                </div>
                                                <CardContent className="p-4">
                                                    <h4 className="font-semibold text-gray-900 dark:text-gray-100 text-sm mb-1 line-clamp-1">{product.name}</h4>
                                                    <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">{product.brand || product.itemGroup}</p>
                                                    <div className="flex items-baseline gap-2 mb-1">
                                                        <span className="text-lg font-bold text-orange-500">{product.price.toFixed(2)}€</span>
                                                        <span className="text-xs text-gray-400">/{product.uom}</span>
                                                    </div>
                                                    <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">
                                                        {product.description ? product.description.replace(/<[^>]*>/g, '').substring(0, 40) : `Per ${product.uom}`}
                                                    </p>
                                                    <div className="flex items-center gap-3">
                                                        <span className="text-xs text-gray-500 dark:text-gray-400">{t("shop.quantity")}:</span>
                                                        <div className="flex items-center border border-gray-300 dark:border-gray-600 rounded-lg overflow-hidden">
                                                            <button type="button" onClick={(e) => { e.stopPropagation(); updateQuantity(product.id, -1); }} className="px-2 py-1 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300">
                                                                <Minus className="w-3 h-3" />
                                                            </button>
                                                            <span className="px-3 py-1 text-sm font-medium text-gray-900 dark:text-gray-100 min-w-[32px] text-center">{getQuantity(product.id)}</span>
                                                            <button type="button" onClick={(e) => { e.stopPropagation(); updateQuantity(product.id, 1); }} className="px-2 py-1 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300">
                                                                <Plus className="w-3 h-3" />
                                                            </button>
                                                        </div>
                                                        <Button className="bg-green-600 hover:bg-green-700 text-white text-xs font-medium px-4 ml-auto" onClick={(e) => e.stopPropagation()}>
                                                            <Plus className="w-3 h-3 mr-1" /> {t("shop.add")}
                                                        </Button>
                                                    </div>
                                                </CardContent>
                                            </Card>

                                            {/* Other sellers toggle button */}
                                            {group.others.length > 0 && (
                                                <button
                                                    type="button"
                                                    onClick={() => toggleGroup(group.key)}
                                                    className="flex items-center justify-between w-full mt-1 px-4 py-2.5 bg-white dark:bg-gray-800 border border-t-0 border-gray-200 dark:border-gray-700 rounded-b-xl text-xs font-medium text-green-700 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-900/20 transition-colors"
                                                >
                                                    <span className="flex items-center gap-1.5">
                                                        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300 font-bold text-[10px]">
                                                            {group.others.length}
                                                        </span>
                                                        {isExpanded ? t("shop.hideSellers") : t("shop.otherSellers")}
                                                    </span>
                                                    <ChevronRight className={`w-4 h-4 transition-transform ${isExpanded ? "rotate-90" : ""}`} />
                                                </button>
                                            )}

                                            {/* Expanded other sellers list */}
                                            {group.others.length > 0 && isExpanded && (
                                                <div className="border border-t-0 border-gray-200 dark:border-gray-700 rounded-b-xl overflow-hidden bg-gray-50 dark:bg-gray-900">
                                                    {group.others.map((other, idx) => (
                                                        <div
                                                            key={other.id}
                                                            className={`flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-white dark:hover:bg-gray-800 transition-colors ${idx < group.others.length - 1 ? "border-b border-gray-200 dark:border-gray-700" : ""
                                                                }`}
                                                            onClick={() => router.push(`/shop/product/${other.id}`)}
                                                        >
                                                            <div className="flex items-center gap-3 min-w-0">
                                                                <div className="w-8 h-8 bg-gray-200 dark:bg-gray-700 rounded-full flex items-center justify-center flex-shrink-0">
                                                                    <span className="text-xs font-bold text-gray-600 dark:text-gray-300">
                                                                        {(other.brand || other.itemGroup || "?").charAt(0).toUpperCase()}
                                                                    </span>
                                                                </div>
                                                                <div className="min-w-0">
                                                                    <p className="text-xs font-semibold text-gray-800 dark:text-gray-200 truncate">{other.brand || other.itemGroup || t("shop.seller")}</p>
                                                                    <p className="text-[10px] text-gray-400">/{other.uom}</p>
                                                                </div>
                                                            </div>
                                                            <div className="flex items-center gap-3 flex-shrink-0">
                                                                <span className="text-sm font-bold text-orange-500">{other.price.toFixed(2)}€</span>
                                                                <Button
                                                                    className="bg-green-600 hover:bg-green-700 text-white text-[10px] font-medium h-7 px-3"
                                                                    onClick={(e) => e.stopPropagation()}
                                                                >
                                                                    <Plus className="w-3 h-3 mr-0.5" /> {t("shop.add")}
                                                                </Button>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}

                        {/* Pagination */}
                        {groupedProducts.length > 0 && (
                            <div className="flex items-center justify-between mt-8">
                                <div className="flex items-center gap-4">
                                    <p className="text-sm text-gray-500 dark:text-gray-400">
                                        {t("shop.showingPage")} {(currentPage - 1) * itemsPerPage + 1} to {Math.min(currentPage * itemsPerPage, groupedProducts.length)} of {groupedProducts.length} {t("shop.results")}
                                    </p>
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">{t("shop.itemsPerPage") || "Items per page"}:</span>
                                        <select
                                            value={itemsPerPage}
                                            onChange={(e) => {
                                                setItemsPerPage(Number(e.target.value));
                                                setCurrentPage(1);
                                            }}
                                            className="border border-gray-300 dark:border-gray-600 rounded px-2 py-1 text-xs bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
                                        >
                                            {[5, 10, 20, 50, 100].map(val => (
                                                <option key={val} value={val}>{val}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                                {totalPagesLocal > 1 && (
                                    <div className="flex items-center gap-1">
                                        <button
                                            type="button"
                                            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                                            disabled={safePage === 1}
                                            className="p-2 rounded-lg border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed text-gray-600 dark:text-gray-300"
                                        >
                                            <ChevronLeft className="w-4 h-4" />
                                        </button>
                                        {Array.from({ length: Math.min(totalPagesLocal, 5) }).map((_, i) => {
                                            const pageNum = i + 1;
                                            return (
                                                <button
                                                    key={pageNum}
                                                    type="button"
                                                    onClick={() => setCurrentPage(pageNum)}
                                                    className={`w-9 h-9 rounded-lg text-sm font-medium ${safePage === pageNum ? "bg-green-600 text-white" : "border border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"}`}
                                                >
                                                    {pageNum}
                                                </button>
                                            );
                                        })}
                                        <button
                                            type="button"
                                            onClick={() => setCurrentPage((p) => Math.min(totalPagesLocal, p + 1))}
                                            disabled={safePage === totalPagesLocal}
                                            className="p-2 rounded-lg border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed text-gray-600 dark:text-gray-300"
                                        >
                                            <ChevronRight className="w-4 h-4" />
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>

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

            {/* Product Detail Modal */}
            {selectedProduct && (
                <ProductDetailModal
                    product={selectedProduct}
                    onClose={() => setSelectedProduct(null)}
                    initialQuantity={getQuantity(selectedProduct.id)}
                    onQuantityChange={(id, qty) => setQuantities(prev => ({ ...prev, [id]: qty }))}
                />
            )}
        </div>
    );
}
