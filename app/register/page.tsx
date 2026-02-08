"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import RegisterButton from "@/components/RegisterButton";
import { Eye, EyeOff, CheckCircle, Mail, Loader2, FileText } from "lucide-react";
import PhoneInput from "react-phone-number-input";
import "react-phone-number-input/style.css";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { useLanguage } from "@/contexts/LanguageContext";

export default function RegisterPage() {
  const router = useRouter();
  const { t } = useLanguage();

  // E-posta gönderildi mi durumunu kontrol eden state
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
        {/* Language Switcher - Top Right */}
        <div className="absolute top-4 right-4">
          <LanguageSwitcher />
        </div>

        <Card className="w-full max-w-md border-gray-200 shadow-lg text-center">
          <CardContent className="pt-10 pb-10 flex flex-col items-center">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mb-4">
              <Mail className="w-8 h-8 text-green-600" />
            </div>
            <h2 className="text-2xl font-bold text-gray-800 mb-2">{t("signup.emailSent")}</h2>
            <p className="text-gray-600 mb-6 px-4">
              {t("signup.checkEmail")}
              <br /><br />
              <strong>{formData.email}</strong>
            </p>
            <Button
              variant="outline"
              onClick={() => router.push("/")}
              className="w-full"
            >
              {t("login.signIn")}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // --- NORMAL KAYIT FORMU ---
  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-12 sm:px-6 lg:px-8 relative">
      {/* Language Switcher - Top Right */}
      <div className="absolute top-4 right-4">
        <LanguageSwitcher />
      </div>

      <div className="w-full max-w-2xl">
        <Card className="border-gray-200 shadow-lg">
          <CardHeader className="space-y-1">
            <CardTitle className="text-[30px] leading-[36px] font-bold text-[#111827] tracking-[0px]">
              {t("registerPage.title")}
            </CardTitle>
            <p className="text-sm text-gray-600 mt-2">
              <span className="text-red-500">*</span> {t("common.required")}
            </p>
          </CardHeader>

          <CardContent>
            <form className="space-y-6" onSubmit={handleSubmit}>




              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Label htmlFor="reference" className="text-[18px] font-semibold text-gray-700">
                    {t("registerPage.reference")}
                  </Label>
                </div>
                <Input
                  id="reference"
                  name="reference"
                  type="text"
                  placeholder={t("registerPage.enter")}
                  value={formData.reference}
                  onChange={handleChange}
                  className="w-full"
                />
                {formData.reference && referenceStatus === "invalid" && (
                  <p className="text-xs text-red-500">{referenceMessage || t("registerPage.referenceNotFound")}</p>
                )}
                {formData.reference && referenceStatus === "valid" && (
                  <p className="text-xs text-green-600">{t("registerPage.referenceFound")}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="companyName" className="text-[18px] font-semibold text-gray-700">
                  {t("registerPage.companyName")} <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="companyName"
                  name="companyName"
                  type="text"
                  placeholder={t("registerPage.enter")}
                  value={formData.companyName}
                  onChange={handleChange}
                  required
                  className="w-full"
                />
              </div>

              <div className="space-y-4">
                <Label className="text-[24px] font-bold text-[#111827]">
                  {t("registerPage.companyRepresentative")} <span className="text-red-500">*</span>
                </Label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="firstName" className="text-[18px] font-semibold text-gray-700">
                      {t("registerPage.customerName")}
                    </Label>
                    <Input
                      id="firstName"
                      name="firstName"
                      type="text"
                      placeholder={t("registerPage.enterFirstName")}
                      value={formData.firstName}
                      onChange={handleChange}
                      className="w-full"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="telephone" className="text-[18px] font-semibold text-gray-700">
                      {t("registerPage.telephoneNumber")} <span className="text-red-500">*</span>
                    </Label>
                    <PhoneInput
                      international
                      defaultCountry="GB"
                      value={formData.telephone}
                      onChange={(value) => {
                        const trimmed = (value || "").slice(0, 20);
                        setFormData({ ...formData, telephone: trimmed });
                      }}
                      className="phone-input"
                      numberInputProps={{
                        id: "telephone",
                        name: "telephone",
                        required: true,
                        maxLength: 20,
                      }}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email" className="text-[18px] font-semibold text-gray-700">
                    E-mail address <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    placeholder="Enter E-mail address"
                    value={formData.email}
                    onChange={handleChange}
                    required
                    className="w-full"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="password" className="text-[18px] font-semibold text-gray-700">
                    {t("registerPage.password")}
                  </Label>
                  <div className="relative">
                    <Input
                      id="password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      placeholder={t("registerPage.enter")}
                      value={formData.password}
                      onChange={handlePasswordChange}
                      className="w-full pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                    >
                      {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                    </button>
                  </div>
                  <div className="mt-3 space-y-2">
                    <div className="flex items-center gap-2">
                      <Label className="text-xs text-gray-600">{t("registerPage.passwordStrength")}</Label>
                      <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all ${passwordStrength.strength === "Weak"
                              ? "bg-red-500"
                              : passwordStrength.strength === "Medium"
                                ? "bg-yellow-500"
                                : "bg-green-500"
                            }`}
                          style={{ width: `${passwordStrength.percentage}%` }}
                        />
                      </div>
                      <span className="text-xs font-semibold text-gray-700">
                        {t(`registerPage.password${passwordStrength.strength.charAt(0) + passwordStrength.strength.slice(1).toLowerCase()}`)}
                      </span>
                    </div>
                    <div className="text-xs text-gray-500 space-y-1 mt-3">
                      <div className={passwordStrength.checks.lowercase && passwordStrength.checks.uppercase ? "text-green-600" : ""}>
                        ✓ {t("registerPage.passwordRuleLowerUpper")}
                      </div>
                      <div className={passwordStrength.checks.digits ? "text-green-600" : ""}>
                        {passwordStrength.checks.digits ? "✓" : "○"} {t("registerPage.passwordRuleDigit")}
                      </div>
                      <div className={passwordStrength.checks.length ? "text-green-600" : ""}>
                        {passwordStrength.checks.length ? "✓" : "○"} {t("registerPage.passwordRuleLength")}
                      </div>
                      <div className={passwordStrength.checks.special ? "text-green-600" : ""}>
                        {passwordStrength.checks.special ? "✓" : "○"} {t("registerPage.passwordRuleSpecial")}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="confirmPassword" className="text-[18px] font-semibold text-gray-700">
                    {t("registerPage.confirmPassword")}
                  </Label>
                  <div className="relative">
                    <Input
                      id="confirmPassword"
                      type={showConfirmPassword ? "text" : "password"}
                      placeholder={t("registerPage.enter")}
                      value={confirmPassword}
                      onChange={handleConfirmPasswordChange}
                      className={`w-full pr-10 ${!passwordMatch && confirmPassword ? "border-red-500" : ""}`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                    >
                      {showConfirmPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                    </button>
                  </div>
                  {!passwordMatch && confirmPassword && (
                    <p className="text-xs text-red-500">{t("registerPage.passwordsDoNotMatch")}</p>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                <Label className="text-[18px] font-semibold text-gray-700">
                  {t("registerPage.termOfUse")} <span className="text-red-500">*</span>
                </Label>
                <div className="border border-gray-300 rounded-md p-4 max-h-60 overflow-y-auto bg-gray-50">
                  <div className="text-xs text-gray-600 leading-relaxed space-y-2">
                    <h3 className="font-semibold text-gray-800 mb-2">
                      {t("registerPage.termsTitle")}
                    </h3>
                    <p>
                      <strong>a.</strong> {t("registerPage.termsA")}
                    </p>
                    <p>
                      <strong>b.</strong> {t("registerPage.termsB")}
                    </p>
                    <p>
                      <strong>c.</strong> {t("registerPage.termsC")}
                    </p>
                    <p>
                      <strong>d.</strong> {t("registerPage.termsD")}
                    </p>
                    <p>
                      <strong>e.</strong> {t("registerPage.termsE")}
                    </p>
                    <p>
                      <strong>f.</strong> {t("registerPage.termsF")}
                    </p>
                    <p>
                      <strong>g.</strong> {t("registerPage.termsG")}
                    </p>
                    <p>
                      <strong>h.</strong> {t("registerPage.termsH")}
                    </p>
                    <p>
                      <strong>i.</strong> {t("registerPage.termsI")}
                    </p>
                    <p>
                      <strong>j.</strong> {t("registerPage.termsJ")}
                    </p>
                  </div>
                </div>
                <div className="flex items-start space-x-2">
                  <Checkbox
                    id="terms"
                    checked={agreedToTerms}
                    onCheckedChange={(checked) => setAgreedToTerms(checked === true)}
                    className="mt-1"
                  />
                  <Label
                    htmlFor="terms"
                    className="text-sm font-normal text-gray-700 cursor-pointer leading-relaxed"
                  >
                    {t("registerPage.agreeTerms")}
                  </Label>
                </div>
              </div>

              <div className="flex justify-center">
                <RegisterButton
                  type="submit"
                  disabled={!passwordMatch || !agreedToTerms || !confirmPassword || loading}
                >
                  {loading ? t("registerPage.sendingEmail") : t("registerPage.register")}
                </RegisterButton>
              </div>

              <div className="text-center text-sm text-gray-600">
                {t("registerPage.haveAccount")}{" "}
                <Link
                  href="/"
                  className="font-medium text-orange-600 hover:text-orange-500 transition-colors"
                >
                  {t("registerPage.loginHere")}
                </Link>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}