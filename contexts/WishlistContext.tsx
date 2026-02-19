"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { useSession } from "next-auth/react";

interface WishlistContextType {
    wishlist: string[];
    addToWishlist: (productId: string) => Promise<void>;
    removeFromWishlist: (productId: string) => Promise<void>;
    isInWishlist: (productId: string) => boolean;
    toggleWishlist: (productId: string) => Promise<void>;
    loading: boolean;
}

const WishlistContext = createContext<WishlistContextType | undefined>(undefined);

export function WishlistProvider({ children }: { children: React.ReactNode }) {
    const { data: session } = useSession();
    const [wishlist, setWishlist] = useState<string[]>([]);
    const [loading, setLoading] = useState(true);

    // Load wishlist on mount
    useEffect(() => {
        const loadWishlist = async () => {
            if (!session?.user?.email) {
                // If checking sessionStorage email as fallback
                if (typeof window !== "undefined") {
                    const local = localStorage.getItem("wishlist");
                    if (local) setWishlist(JSON.parse(local));
                }
                setLoading(false);
                return;
            }

            try {
                const res = await fetch(`/api/erp/wishlist?email=${encodeURIComponent(session.user.email)}`);
                const data = await res.json();

                if (data.success && Array.isArray(data.wishlist)) {
                    setWishlist(data.wishlist);
                    // Sync with local storage
                    if (typeof window !== "undefined") {
                        localStorage.setItem("wishlist", JSON.stringify(data.wishlist));
                    }
                } else {
                    // Fallback to local storage if API fails or no data
                    if (typeof window !== "undefined") {
                        const local = localStorage.getItem("wishlist");
                        if (local) setWishlist(JSON.parse(local));
                    }
                }
            } catch (error) {
                console.error("Failed to load wishlist", error);
                if (typeof window !== "undefined") {
                    const local = localStorage.getItem("wishlist");
                    if (local) setWishlist(JSON.parse(local));
                }
            } finally {
                setLoading(false);
            }
        };

        loadWishlist();
    }, [session]);

    const syncWishlist = async (newWishlist: string[]) => {
        // Optimistic update
        setWishlist(newWishlist);

        if (typeof window !== "undefined") {
            localStorage.setItem("wishlist", JSON.stringify(newWishlist));
        }

        if (!session?.user?.email) return;

        try {
            await fetch("/api/erp/wishlist", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    email: session.user.email,
                    wishlist: newWishlist
                })
            });
        } catch (error) {
            console.error("Failed to sync wishlist", error);
            // Revert state if critical? Usually optimistic UI is better.
        }
    };

    const addToWishlist = async (productId: string) => {
        if (wishlist.includes(productId)) return;
        const newWishlist = [...wishlist, productId];
        await syncWishlist(newWishlist);
    };

    const removeFromWishlist = async (productId: string) => {
        const newWishlist = wishlist.filter(id => id !== productId);
        await syncWishlist(newWishlist);
    };

    const toggleWishlist = async (productId: string) => {
        if (wishlist.includes(productId)) {
            await removeFromWishlist(productId);
        } else {
            await addToWishlist(productId);
        }
    };

    const isInWishlist = (productId: string) => {
        return wishlist.includes(productId);
    };

    return (
        <WishlistContext.Provider value={{ wishlist, addToWishlist, removeFromWishlist, isInWishlist, toggleWishlist, loading }}>
            {children}
        </WishlistContext.Provider>
    );
}

export function useWishlist() {
    const context = useContext(WishlistContext);
    if (context === undefined) {
        throw new Error("useWishlist must be used within a WishlistProvider");
    }
    return context;
}
