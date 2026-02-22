"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function BrandRegisterPage() {
  const router = useRouter();

  useEffect(() => {
    // Ana sayfa services'a yönlendir (ilk adım)
    router.replace("/brand-register/services");
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-gray-500">Redirecting...</div>
    </div>
  );
}
