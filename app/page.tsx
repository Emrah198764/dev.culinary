"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { signIn, signOut, useSession } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { useLanguage } from "@/contexts/LanguageContext";

export default function LoginPage() {
  const router = useRouter();
  const { t } = useLanguage();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const errorText =
    typeof error === "string" ? error : (error as any)?.message || JSON.stringify(error);

  const { data: session, status } = useSession();
  const searchParams = useSearchParams();

  // Handle OAuth Callback / Session Check
  useEffect(() => {
    // If authenticated via OAuth (e.g. Google), check lead status
    if (status === "authenticated" && session?.user?.email) {
      // We only auto-redirect if we JUST logged in (flag set in session storage)
      // or if we have a specific query param (like from an auth provider redirect)
      const forceRedirect = sessionStorage.getItem("forceRedirect") === "true";
      const hasLoginQuery = searchParams.get("login") === "true";

      if ((forceRedirect || hasLoginQuery) && !loading) {
        sessionStorage.removeItem("forceRedirect");
        handleLeadCheck(session.user.email);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, session, searchParams]);

  const handleLeadCheck = async (email: string) => {
    // Note: We don't check 'loading' here to allow handleSubmit to call this.
    // The caller is responsible for setting loading=true if needed, or we set it here.
    setLoading(true);

    try {
      sessionStorage.setItem("userEmail", email);

      const leadCheckResponse = await fetch("/api/erp/check-lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      const leadCheckData = await leadCheckResponse.json();

      if (!leadCheckData.hasLead) {
        router.push("/register/services");
        return;
      }

      const lead = leadCheckData.lead;
      if (!leadCheckData.isRegistrationCompleted) {
        if (lead.custom_registration_status === "Completed" || lead.custom_registration_status === "E-Signature Signed") {
          router.push("/dashboard");
          return;
        }

        if (lead.custom_registration_status === "In Progress" || lead.custom_registration_status === "Not Started") {
          router.push("/register/services");
          return;
        }

        let redirectPath = "/register/services";
        let hasServices = false;
        if (lead.custom_selected_services) {
          try {
            const services = JSON.parse(lead.custom_selected_services);
            if (Array.isArray(services) && services.length > 0) hasServices = true;
          } catch (e) { }
        }

        if (hasServices && lead.custom_company_type) {
          redirectPath = "/register/company-information";
        } else if (hasServices) {
          redirectPath = "/register/registration-documents";
        }
        router.push(redirectPath);
        return;
      }

      router.push("/dashboard");

    } catch (error) {
      console.error("Error checking lead:", error);
      setError(t("login.errorOccurred"));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || t("login.errorInvalidCredentials"));
      }

      if (rememberMe) {
        localStorage.setItem("rememberMe", "true");
        localStorage.setItem("userEmail", email);
      } else {
        localStorage.removeItem("rememberMe");
        localStorage.removeItem("userEmail");
      }

      sessionStorage.setItem("user", JSON.stringify(data.user));

      // Lead control
      await handleLeadCheck(email);

    } catch (err: any) {
      setError(err.message || t("login.errorOccurred"));
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-12 sm:px-6 lg:px-8 relative">
      {/* Language Switcher - Top Right */}
      <div className="absolute top-4 right-4">
        <LanguageSwitcher />
      </div>

      <div className="w-full max-w-md">
        <Card className="border-gray-200 shadow-lg">
          <CardHeader className="space-y-1">
            <CardTitle className="text-[30px] leading-[36px] font-bold text-[#111827] tracking-[0px]">
              {t("login.cardTitle")}
            </CardTitle>
            <CardDescription className="text-sm text-gray-600 mt-2">
              {t("login.title")}
            </CardDescription>
          </CardHeader>

          <CardContent>
            {status === "authenticated" && !loading ? (
              <div className="space-y-6 flex flex-col items-center py-4">
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mb-2">
                  <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <div className="text-center">
                  <p className="text-gray-600 mb-1">{t("login.alreadyLoggedIn") || "You are already logged in as"}</p>
                  <p className="font-semibold text-gray-900">{session?.user?.email}</p>
                </div>
                <div className="w-full space-y-3">
                  <Button
                    onClick={() => handleLeadCheck(session?.user?.email!)}
                    className="w-full h-11 bg-green-600 hover:bg-green-700 text-white font-semibold"
                  >
                    {t("login.goToDashboard") || "Go to Dashboard"}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      sessionStorage.clear();
                      signOut({ callbackUrl: "/" });
                    }}
                    className="w-full h-11 border-gray-300 text-gray-700 hover:bg-gray-50"
                  >
                    {t("sidebar.logout") || "Logout"}
                  </Button>
                </div>
              </div>
            ) : (
              <form className="space-y-6" onSubmit={handleSubmit}>
                {errorText && (
                  <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
                    {errorText}
                  </div>
                )}

                <div className="space-y-5">
                  {/* Email Input */}
                  <div className="space-y-2">
                    <Label htmlFor="email" className="text-sm font-semibold text-gray-700">
                      {t("login.email")}
                    </Label>
                    <Input
                      id="email"
                      type="email"
                      placeholder="Enter"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      disabled={loading}
                      className="w-full"
                    />
                  </div>

                  {/* Password Input */}
                  <div className="space-y-2">
                    <Label htmlFor="password" className="text-sm font-semibold text-gray-700">
                      {t("login.password")}
                    </Label>
                    <Input
                      id="password"
                      type="password"
                      placeholder={t("login.enterPlaceholder")}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      disabled={loading}
                      className="w-full"
                    />
                  </div>
                </div>

                {/* Remember Me and Forgot Password */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="remember"
                      checked={rememberMe}
                      onCheckedChange={(checked) => setRememberMe(checked === true)}
                    />
                    <Label
                      htmlFor="remember"
                      className="text-sm font-normal text-gray-700 cursor-pointer"
                    >
                      {t("login.rememberMe")}
                    </Label>
                  </div>
                  <Link
                    href="/forgot-password"
                    className="text-sm font-medium text-orange-600 hover:text-orange-500 transition-colors"
                  >
                    {t("login.forgotPassword")}
                  </Link>
                </div>

                {/* Login Button */}
                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full h-11 text-base font-semibold bg-green-600 hover:bg-green-700 text-white disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? t("common.loading") : t("login.signIn")}
                </Button>

                {/* OR Separator */}
                <div className="relative flex items-center py-2">
                  <div className="flex-grow border-t border-gray-300"></div>
                  <span className="flex-shrink mx-4 text-gray-400 text-sm">Or</span>
                  <div className="flex-grow border-t border-gray-300"></div>
                </div>

                {/* Social Logins */}
                <div className="space-y-3">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      sessionStorage.setItem("forceRedirect", "true");
                      signIn('apple', { callbackUrl: '/?login=true' });
                    }}
                    className="w-full flex items-center justify-center gap-3 border-gray-300 h-11 rounded-full hover:bg-gray-50 transition-colors"
                  >
                    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="black">
                      <path d="M17.05 20.28c-.96.95-2.04 1.43-3.08 1.43-1.12 0-1.87-.27-2.67-.74-.84-.5-1.74-.74-2.73-.74-.98 0-1.84.23-2.61.64-.78.41-1.42.66-2.31.66-1.11 0-2.23-.51-3.23-1.47-2.02-1.94-3.52-5.74-3.52-8.99 0-2.48.91-4.48 2.51-5.69 1.13-.85 2.53-1.33 3.93-1.33 1.25 0 2.21.31 3.12.82.72.41 1.05.58 1.46.58.42 0 .84-.19 1.54-.59.96-.55 2.05-.82 3.2-.82 1.53 0 3.03.49 4.13 1.41-1.57.94-2.61 2.89-2.61 5.3 0 2.15.82 3.96 2.15 4.96.11.08.23.16.34.24-.48 1.34-1.07 2.44-1.63 3.08zM12.03 5.4c-.06 0-.12.01-.19.01C11.33 1.83 14.12.03 16.58 0c.1 1.84-1.06 4.38-4.55 5.4z" />
                    </svg>
                    <span className="font-semibold text-gray-700">Continue with Apple</span>
                  </Button>



                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      sessionStorage.setItem("forceRedirect", "true");
                      signIn('google', { callbackUrl: '/?login=true' });
                    }}
                    className="w-full flex items-center justify-center gap-3 border-gray-300 h-11 rounded-full hover:bg-gray-50 transition-colors"
                  >
                    <svg className="w-5 h-5" viewBox="0 0 24 24">
                      <path
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                        fill="#4285F4"
                      />
                      <path
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                        fill="#34A853"
                      />
                      <path
                        d="M5.84 14.1c-.22-.66-.35-1.36-.35-2.1s.13-1.44.35-2.1V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l3.66-2.84z"
                        fill="#FBBC05"
                      />
                      <path
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.66l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                        fill="#EA4335"
                      />
                    </svg>
                    <span className="font-semibold text-gray-700">Continue with Google</span>
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      sessionStorage.setItem("forceRedirect", "true");
                      signIn('azure-ad', { callbackUrl: '/?login=true' });
                    }}
                    className="w-full flex items-center justify-center gap-3 border-gray-300 h-11 rounded-full hover:bg-gray-50 transition-colors"
                  >
                    <svg className="w-5 h-5" viewBox="0 0 24 24">
                      <path d="M11.4 24H0V12.6h11.4V24zM24 24H12.6V12.6H24V24zM11.4 11.4H0V0h11.4v11.4zm12.6 0H12.6V0H24v11.4z" fill="#F25022" />
                      <path d="M11.4 24H0V12.6h11.4V24z" fill="#F25022" />
                      <path d="M24 24H12.6V12.6H24V24z" fill="#7FBA00" />
                      <path d="M11.4 11.4H0V0h11.4v11.4z" fill="#00A4EF" />
                      <path d="M24 11.4H12.6V0H24v11.4z" fill="#FFB900" />
                    </svg>
                    <span className="font-semibold text-gray-700">Continue with Microsoft</span>
                  </Button>
                </div>

                {/* Register Link */}
                <div className="text-center text-sm text-gray-600">
                  {t("login.noAccount")}{" "}
                  <Link
                    href="/register"
                    className="font-medium text-orange-600 hover:text-orange-500 transition-colors"
                  >
                    {t("login.signUp")}
                  </Link>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}