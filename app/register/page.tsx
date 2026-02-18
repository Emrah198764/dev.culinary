"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn, useSession } from "next-auth/react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import RegisterButton from "@/components/RegisterButton";
import { Eye, EyeOff, Mail, Loader2 } from "lucide-react";
import PhoneInput from "react-phone-number-input";
import "react-phone-number-input/style.css";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { useLanguage } from "@/contexts/LanguageContext";

function RegisterPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const providerParam = searchParams.get('provider');
  const { t } = useLanguage();
  const { data: session } = useSession();

  const [selectionMode, setSelectionMode] = useState(true);
  const [isEmailSent, setIsEmailSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const [formData, setFormData] = useState({
    reference: "",
    companyName: "",
    firstName: "",
    lastName: "",
    email: "",
    telephone: "",
    password: "",
  });
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [passwordMatch, setPasswordMatch] = useState(true);
  const [passwordStrength, setPasswordStrength] = useState({
    strength: "Weak",
    percentage: 0,
    checks: {
      lowercase: false,
      uppercase: false,
      digits: false,
      special: false,
      length: false,
    },
  });
  const [referenceStatus, setReferenceStatus] = useState<
    "idle" | "checking" | "valid" | "invalid"
  >("idle");
  const [referenceMessage, setReferenceMessage] = useState<string | null>(null);

  const calculatePasswordStrength = (password: string) => {
    const checks = {
      lowercase: /[a-z]/.test(password),
      uppercase: /[A-Z]/.test(password),
      digits: /[0-9]/.test(password),
      special: /[@#$%&*!]/.test(password),
      length: password.length >= 8 && password.length <= 25,
    };

    const passedChecks = Object.values(checks).filter(Boolean).length;
    let strength = "Weak";
    let percentage = 0;

    if (!checks.lowercase || !checks.uppercase) {
      strength = "Weak";
      percentage = 20;
    } else if (passedChecks <= 2) {
      strength = "Weak";
      percentage = 33;
    } else if (passedChecks <= 4) {
      strength = "Medium";
      percentage = 66;
    } else {
      strength = "Strong";
      percentage = 100;
    }

    setPasswordStrength({ strength, percentage, checks });
  };

  const isPasswordValid = (password: string): boolean => {
    if (!password || password.length < 8) return false;
    const hasLowercase = /[a-z]/.test(password);
    const hasUppercase = /[A-Z]/.test(password);
    const hasDigits = /[0-9]/.test(password);
    return hasLowercase && hasUppercase && hasDigits;
  };

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const password = e.target.value;
    setFormData({ ...formData, password });
    calculatePasswordStrength(password);
    if (confirmPassword) {
      setPasswordMatch(password === confirmPassword);
    }
  };

  const handleConfirmPasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const confirm = e.target.value;
    setConfirmPassword(confirm);
    setPasswordMatch(formData.password === confirm);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSocialAction = async (provider: string) => {
    setLoading(true);
    // Gerçek OAuth akışı - kullanıcıyı sağlayıcının giriş sayfasına yönlendir
    // Giriş sonrası /register?provider=<provider>&callbackSuccess=true adresine dön
    await signIn(provider, {
      callbackUrl: `/register?callbackSuccess=true&provider=${provider}`,
      redirect: true,
    });
    // signIn redirect yapar, bu satıra normalde gelinmez
    setLoading(false);
  };

  // OAuth geri dönüşünde session'dan kullanıcı bilgilerini forma doldur
  useEffect(() => {
    const callbackSuccess = searchParams.get('callbackSuccess');
    if (callbackSuccess === 'true' && session?.user) {
      const nameParts = (session.user.name || "").split(" ");
      setFormData(prev => ({
        ...prev,
        firstName: nameParts[0] || "",
        lastName: nameParts.slice(1).join(" ") || "",
        email: session.user?.email || "",
      }));
      setSelectionMode(false);
      setLoading(false);
    }
  }, [session, searchParams]);

  // URL'de provider varsa (login sayfasından yönlendirme) direkt OAuth başlat
  useEffect(() => {
    const callbackSuccess = searchParams.get('callbackSuccess');
    if (providerParam && !callbackSuccess) {
      handleSocialAction(providerParam);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [providerParam, searchParams]);

  // Reference canlı doğrulama
  useEffect(() => {
    const reference = formData.reference?.trim();
    if (!reference) {
      setReferenceStatus("idle");
      setReferenceMessage(null);
      return;
    }
    const timeout = setTimeout(async () => {
      setReferenceStatus("checking");
      setReferenceMessage(null);
      try {
        const res = await fetch("/api/reference/validate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reference }),
        });
        const data = await res.json();
        if (res.ok && data.valid) {
          setReferenceStatus("valid");
          setReferenceMessage(null);
        } else {
          setReferenceStatus("invalid");
          setReferenceMessage(data.error || data.message || t("registerPage.referenceNotFound"));
        }
      } catch (error) {
        setReferenceStatus("invalid");
        setReferenceMessage(t("registerPage.referenceCheckFailed"));
      }
    }, 500);
    return () => clearTimeout(timeout);
  }, [formData.reference, t]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isPasswordValid(formData.password)) {
      alert("Password requirements are not met.");
      return;
    }
    if (!passwordMatch) {
      alert("Passwords do not match.");
      return;
    }
    if (!agreedToTerms) {
      alert("Please accept the terms of use.");
      return;
    }

    setLoading(true);

    // 1. Reference Check (Varsa)
    if (formData.reference) {
      try {
        const res = await fetch("/api/reference/validate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reference: formData.reference }),
        });
        const data = await res.json();
        if (!res.ok || !data.valid) {
          alert(data.error || t("registerPage.alertReferenceNotFound"));
          setLoading(false);
          return;
        }
      } catch (error) {
        alert(t("registerPage.alertReferenceValidationFailed"));
        setLoading(false);
        return;
      }
    }

    // 2. MAIL DOĞRULAMA BAŞLAT (Yeni Akış)
    try {
      const res = await fetch("/api/auth/start-signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: formData.firstName || formData.companyName,
          email: formData.email,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        alert(data.error || "Registration could not be started.");
        setLoading(false);
        return;
      }

      // BAŞARILI: Verileri LocalStorage'a kaydet (Doğrulama sonrası kullanmak için)
      if (typeof window !== "undefined") {
        localStorage.setItem(
          "initialRegistrationData",
          JSON.stringify({ ...formData, confirmPassword })
        );
        localStorage.removeItem("registrationData");
        sessionStorage.setItem("userEmail", formData.email);
      }

      // 3. EKRANI DEĞİŞTİR (Yönlendirme YAPMA)
      setIsEmailSent(true);
      setLoading(false);

    } catch (error) {
      console.error("Signup error:", error);
      alert(t("registerPage.alertErrorOccurred"));
      setLoading(false);
    }
  };

  // --- EĞER MAIL GÖNDERİLDİYSE BU EKRANI GÖSTER ---
  if (isEmailSent) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-12 relative">
        <div className="absolute top-4 right-4"><LanguageSwitcher /></div>
        <Card className="w-full max-w-md border-gray-200 shadow-lg text-center">
          <CardContent className="pt-10 pb-10 flex flex-col items-center">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mb-4">
              <Mail className="w-8 h-8 text-green-600" />
            </div>
            <h2 className="text-2xl font-bold text-gray-800 mb-2">{t("signup.emailSent")}</h2>
            <p className="text-gray-600 mb-6 px-4">
              {t("signup.checkEmail")}<br /><br />
              <strong>{formData.email}</strong>
            </p>
            <Button variant="outline" onClick={() => router.push("/")} className="w-full">{t("login.signIn")}</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // --- SELECTION MODE (GATEKEEPER) ---
  if (selectionMode) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-12 sm:px-6 lg:px-8 relative">
        <div className="absolute top-4 right-4"><LanguageSwitcher /></div>
        <div className="w-full max-w-md">
          <Card className="border-gray-200 shadow-lg">
            <CardHeader className="space-y-1 text-center">
              <CardTitle className="text-[30px] leading-[36px] font-bold text-[#111827] tracking-[0px]">
                {t("registerPage.selectionTitle")}
              </CardTitle>
              <p className="text-sm text-gray-600 mt-2">
                {t("registerPage.selectionSubtitle")}
              </p>
            </CardHeader>
            <CardContent className="space-y-6">
              <Button
                onClick={() => setSelectionMode(false)}
                className="w-full h-11 text-base font-semibold bg-green-600 hover:bg-green-700 text-white transition-colors"
                disabled={loading}
              >
                {t("registerPage.startRegistration")}
              </Button>

              <div className="relative flex items-center py-2">
                <div className="flex-grow border-t border-gray-300"></div>
                <span className="flex-shrink mx-4 text-gray-400 text-sm">Or</span>
                <div className="flex-grow border-t border-gray-300"></div>
              </div>

              <div className="space-y-3">
                <Button variant="outline" onClick={() => handleSocialAction('apple')} className="w-full flex items-center justify-center gap-3 border-gray-300 h-11 rounded-full hover:bg-gray-50 transition-colors" disabled={loading}>
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="black"><path d="M17.05 20.28c-.96.95-2.04 1.43-3.08 1.43-1.12 0-1.87-.27-2.67-.74-.84-.5-1.74-.74-2.73-.74-.98 0-1.84.23-2.61.64-.78.41-1.42.66-2.31.66-1.11 0-2.23-.51-3.23-1.47-2.02-1.94-3.52-5.74-3.52-8.99 0-2.48.91-4.48 2.51-5.69 1.13-.85 2.53-1.33 3.93-1.33 1.25 0 2.21.31 3.12.82.72.41 1.05.58 1.46.58.42 0 .84-.19 1.54-.59.96-.55 2.05-.82 3.2-.82 1.53 0 3.03.49 4.13 1.41-1.57.94-2.61 2.89-2.61 5.3 0 2.15.82 3.96 2.15 4.96.11.08.23.16.34.24-.48 1.34-1.07 2.44-1.63 3.08zM12.03 5.4c-.06 0-.12.01-.19.01C11.33 1.83 14.12.03 16.58 0c.1 1.84-1.06 4.38-4.55 5.4z" /></svg>
                  <span className="font-semibold text-gray-700">Continue with Apple</span>
                </Button>
                <Button variant="outline" onClick={() => handleSocialAction('facebook')} className="w-full flex items-center justify-center gap-3 border-gray-300 h-11 rounded-full hover:bg-gray-50 transition-colors" disabled={loading}>
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="#1877F2"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" /></svg>
                  <span className="font-semibold text-gray-700">Continue with Facebook</span>
                </Button>
                <Button variant="outline" onClick={() => handleSocialAction('google')} className="w-full flex items-center justify-center gap-3 border-gray-300 h-11 rounded-full hover:bg-gray-50 transition-colors" disabled={loading}>
                  <svg className="w-5 h-5" viewBox="0 0 24 24"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" /><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" /><path d="M5.84 14.1c-.22-.66-.35-1.36-.35-2.1s.13-1.44.35-2.1V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l3.66-2.84z" fill="#FBBC05" /><path d="M12 5.38c1.62 0 3.06.56 4.21 1.66l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" /></svg>
                  <span className="font-semibold text-gray-700">Continue with Google</span>
                </Button>
                <Button variant="outline" onClick={() => handleSocialAction('microsoft')} className="w-full flex items-center justify-center gap-3 border-gray-300 h-11 rounded-full hover:bg-gray-50 transition-colors" disabled={loading}>
                  <svg className="w-5 h-5" viewBox="0 0 24 24"><path d="M11.4 24H0V12.6h11.4V24zM24 24H12.6V12.6H24V24zM11.4 11.4H0V0h11.4v11.4zm12.6 0H12.6V0H24v11.4z" fill="#F25022" /><path d="M11.4 24H0V12.6h11.4V24z" fill="#F25022" /><path d="M24 24H12.6V12.6H24V24z" fill="#7FBA00" /><path d="M11.4 11.4H0V0h11.4v11.4z" fill="#00A4EF" /><path d="M24 11.4H12.6V0H24v11.4z" fill="#FFB900" /></svg>
                  <span className="font-semibold text-gray-700">Continue with Microsoft</span>
                </Button>
              </div>

              <div className="text-center text-sm text-gray-600 pt-4">
                {t("registerPage.haveAccount") ? "Do you have an account?" : "Already have an account?"} <Link href="/" className="font-medium text-orange-600 hover:text-orange-500 transition-colors">{t("registerPage.loginHere")}</Link>
              </div>
            </CardContent>
          </Card>
        </div>
        {loading && (
          <div className="absolute inset-0 bg-white/60 flex items-center justify-center z-50">
            <Loader2 className="w-10 h-10 animate-spin text-green-600" />
          </div>
        )}
      </div>
    );
  }

  // --- NORMAL KAYIT FORMU ---
  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-12 sm:px-6 lg:px-8 relative">
      <div className="absolute top-4 right-4"><LanguageSwitcher /></div>
      <div className="w-full max-w-2xl">
        <Card className="border-gray-200 shadow-lg">
          <CardHeader className="space-y-1">
            <CardTitle className="text-[30px] leading-[36px] font-bold text-[#111827] tracking-[0px]">
              {t("registerPage.title")}
            </CardTitle>
            <p className="text-sm text-gray-600 mt-2"><span className="text-red-500">*</span> {t("common.required")}</p>
          </CardHeader>

          <CardContent>
            <form className="space-y-6" onSubmit={handleSubmit}>
              <div className="space-y-2">
                <Label htmlFor="reference" className="text-[18px] font-semibold text-gray-700">{t("registerPage.reference")}</Label>
                <Input id="reference" name="reference" type="text" placeholder={t("registerPage.enter")} value={formData.reference} onChange={handleChange} className="w-full" />
                {formData.reference && referenceStatus === "invalid" && <p className="text-xs text-red-500">{referenceMessage || t("registerPage.referenceNotFound")}</p>}
                {formData.reference && referenceStatus === "valid" && <p className="text-xs text-green-600">{t("registerPage.referenceFound")}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="companyName" className="text-[18px] font-semibold text-gray-700">{t("registerPage.companyName")} <span className="text-red-500">*</span></Label>
                <Input id="companyName" name="companyName" type="text" placeholder={t("registerPage.enter")} value={formData.companyName} onChange={handleChange} required className="w-full" />
              </div>

              <div className="space-y-4">
                <Label className="text-[24px] font-bold text-[#111827]">{t("registerPage.companyRepresentative")} <span className="text-red-500">*</span></Label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="firstName" className="text-[18px] font-semibold text-gray-700">{t("registerPage.customerName")}</Label>
                    <Input id="firstName" name="firstName" type="text" placeholder={t("registerPage.enterFirstName")} value={formData.firstName} onChange={handleChange} className="w-full" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="telephone" className="text-[18px] font-semibold text-gray-700">{t("registerPage.telephoneNumber")} <span className="text-red-500">*</span></Label>
                    <PhoneInput international defaultCountry="GB" value={formData.telephone} onChange={(val) => setFormData({ ...formData, telephone: (val || "").slice(0, 20) })} className="phone-input" numberInputProps={{ id: "telephone", name: "telephone", required: true, maxLength: 20 }} />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email" className="text-[18px] font-semibold text-gray-700">E-mail address <span className="text-red-500">*</span></Label>
                  <Input id="email" name="email" type="email" placeholder="Enter E-mail address" value={formData.email} onChange={handleChange} required className="w-full" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="password" className="text-[18px] font-semibold text-gray-700">{t("registerPage.password")}</Label>
                  <div className="relative">
                    <Input id="password" name="password" type={showPassword ? "text" : "password"} placeholder={t("registerPage.enter")} value={formData.password} onChange={handlePasswordChange} className="w-full pr-10" />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700">{showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}</button>
                  </div>
                  <div className="mt-3 space-y-2">
                    <div className="flex items-center gap-2">
                      <Label className="text-xs text-gray-600">{t("registerPage.passwordStrength")}</Label>
                      <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden"><div className={`h-full transition-all ${passwordStrength.strength === "Weak" ? "bg-red-500" : passwordStrength.strength === "Medium" ? "bg-yellow-500" : "bg-green-500"}`} style={{ width: `${passwordStrength.percentage}%` }} /></div>
                      <span className="text-xs font-semibold text-gray-700">{t(`registerPage.password${passwordStrength.strength.charAt(0) + passwordStrength.strength.slice(1).toLowerCase()}`)}</span>
                    </div>
                    <div className="text-xs text-gray-500 space-y-1 mt-3">
                      <div className={passwordStrength.checks.lowercase && passwordStrength.checks.uppercase ? "text-green-600" : ""}>✓ {t("registerPage.passwordRuleLowerUpper")}</div>
                      <div className={passwordStrength.checks.digits ? "text-green-600" : ""}>{passwordStrength.checks.digits ? "✓" : "○"} {t("registerPage.passwordRuleDigit")}</div>
                      <div className={passwordStrength.checks.length ? "text-green-600" : ""}>{passwordStrength.checks.length ? "✓" : "○"} {t("registerPage.passwordRuleLength")}</div>
                      <div className={passwordStrength.checks.special ? "text-green-600" : ""}>{passwordStrength.checks.special ? "✓" : "○"} {t("registerPage.passwordRuleSpecial")}</div>
                    </div>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confirmPassword" className="text-[18px] font-semibold text-gray-700">{t("registerPage.confirmPassword")}</Label>
                  <div className="relative">
                    <Input id="confirmPassword" type={showConfirmPassword ? "text" : "password"} placeholder={t("registerPage.enter")} value={confirmPassword} onChange={handleConfirmPasswordChange} className={`w-full pr-10 ${!passwordMatch && confirmPassword ? "border-red-500" : ""}`} />
                    <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700">{showConfirmPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}</button>
                  </div>
                  {!passwordMatch && confirmPassword && <p className="text-xs text-red-500">{t("registerPage.passwordsDoNotMatch")}</p>}
                </div>
              </div>

              <div className="space-y-3">
                <Label className="text-[18px] font-semibold text-gray-700">{t("registerPage.termOfUse")} <span className="text-red-500">*</span></Label>
                <div className="border border-gray-300 rounded-md p-4 max-h-60 overflow-y-auto bg-gray-50">
                  <div className="text-xs text-gray-600 leading-relaxed space-y-2">
                    <h3 className="font-semibold text-gray-800 mb-2">{t("registerPage.termsTitle")}</h3>
                    <p><strong>a.</strong> {t("registerPage.termsA")}</p>
                    <p><strong>b.</strong> {t("registerPage.termsB")}</p>
                    <p><strong>c.</strong> {t("registerPage.termsC")}</p>
                    <p><strong>d.</strong> {t("registerPage.termsD")}</p>
                    <p><strong>e.</strong> {t("registerPage.termsE")}</p>
                    <p><strong>f.</strong> {t("registerPage.termsF")}</p>
                    <p><strong>g.</strong> {t("registerPage.termsG")}</p>
                    <p><strong>h.</strong> {t("registerPage.termsH")}</p>
                    <p><strong>i.</strong> {t("registerPage.termsI")}</p>
                    <p><strong>j.</strong> {t("registerPage.termsJ")}</p>
                  </div>
                </div>
                <div className="flex items-start space-x-2">
                  <Checkbox id="terms" checked={agreedToTerms} onCheckedChange={(checked) => setAgreedToTerms(checked === true)} className="mt-1" />
                  <Label htmlFor="terms" className="text-sm font-normal text-gray-700 cursor-pointer leading-relaxed">{t("registerPage.agreeTerms")}</Label>
                </div>
              </div>

              <div className="flex justify-center flex-col items-center gap-4">
                <RegisterButton type="submit" disabled={!passwordMatch || !agreedToTerms || !confirmPassword || loading}>
                  {loading ? t("registerPage.sendingEmail") : t("registerPage.register")}
                </RegisterButton>
                <Button variant="ghost" onClick={() => setSelectionMode(true)} className="text-sm text-gray-500 hover:text-gray-700">Back to options</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-gray-50"><Loader2 className="w-10 h-10 animate-spin text-green-600" /></div>}>
      <RegisterPageContent />
    </Suspense>
  );
}
