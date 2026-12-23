"use client";

import { useState, useEffect, useRef } from "react";
import { useUser } from "@/store/user-store";
import { useNavigation } from "@/store/navigation-store";
import { useToast } from "@/components/ui/toast";
import { Shuffle, Loader2, ArrowLeft } from "lucide-react";
import { BrandMark } from "./brand-mark";
import { audioEngine } from "@/utils/audio-engine";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              theme?: "outline" | "filled_blue" | "filled_black";
              size?: "large" | "medium" | "small";
              shape?: "rectangular" | "pill";
              text?: "signin_with" | "continue_with";
              width?: number;
            }
          ) => void;
        };
      };
    };
  }
}

const AVATARS = [
  { id: "spades", symbol: "♠", label: "Spades", ink: "#16181A" },
  { id: "hearts", symbol: "♥", label: "Hearts", ink: "#CF2323" },
  { id: "diamonds", symbol: "♦", label: "Diamonds", ink: "#CF2323" },
  { id: "clubs", symbol: "♣", label: "Clubs", ink: "#16181A" },
];

const RANDOM_NAMES = [
  "JackWild",
  "SpadeAce",
  "ChipRunner",
  "CalmDealer",
  "EmeraldFive",
  "LuckyDraw",
  "CornerStar",
  "SequencePro",
];

function generateGuestName() {
  const word = RANDOM_NAMES[Math.floor(Math.random() * RANDOM_NAMES.length)];
  return `${word}_${Math.floor(100 + Math.random() * 900)}`;
}

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "";

function GoogleMark() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export default function GuestLoginScreen() {
  const { loginAsGuest, loginWithGoogle } = useUser();
  const { navigateTo } = useNavigation();
  const { showToast } = useToast();

  const [view, setView] = useState<"signin" | "guest">("signin");
  const [selectedAvatar, setSelectedAvatar] = useState("spades");
  const [guestName, setGuestName] = useState("Guest");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const googleBtnRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (view !== "signin" || !GOOGLE_CLIENT_ID) return;

    const initGsi = () => {
      if (!window.google || !googleBtnRef.current) return;
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: (response) => {
          const cred = response.credential;
          if (!cred) {
            setErrorMsg("Google sign-in was cancelled.");
            return;
          }
          setErrorMsg(null);
          setSubmitting(true);
          void loginWithGoogle(cred).then((res) => {
            setSubmitting(false);
            if (!res.ok) {
              audioEngine.playError();
              setErrorMsg(res.error || "Could not sign in with Google.");
              return;
            }
            audioEngine.playCoin();
            showToast("Signed in with Google!", "success");
            navigateTo("home");
          });
        },
      });
      googleBtnRef.current.innerHTML = "";
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: "outline",
        size: "large",
        shape: "pill",
        text: "continue_with",
        width: 312,
      });
    };

    if (window.google) {
      initGsi();
      return;
    }

    const scriptId = "google-gsi-client";
    let script = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement("script");
      script.id = scriptId;
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      script.onload = initGsi;
      document.head.appendChild(script);
    } else {
      script.addEventListener("load", initGsi);
      return () => script?.removeEventListener("load", initGsi);
    }
  }, [view, loginWithGoogle, navigateTo, showToast]);

  const handleGuest = (e: React.FormEvent) => {
    e.preventDefault();
    audioEngine.playClick();
    loginAsGuest(guestName.trim() || "Guest", selectedAvatar);
    navigateTo("home");
  };

  return (
    <div className="min-h-dvh felt-canvas flex flex-col items-center justify-center p-3 sm:p-6 select-none">
      <div className="mb-6">
        <BrandMark size="lg" />
      </div>

      <div className="w-full max-w-sm rounded-2xl bg-[#F7F6F1] text-[#16231E] border border-[#DCDDD5] shadow-[0_24px_60px_rgba(0,0,0,0.4)] p-6 space-y-5 animate-modal-in">
        {view === "guest" && (
          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              setErrorMsg(null);
              setView("signin");
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#56635E] hover:text-[#123D30] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to sign in
          </button>
        )}

        <div>
          <h1 className="text-xl font-bold tracking-tight">
            {view === "signin" ? "Sign in to SequenceX" : "Play as a guest"}
          </h1>
          <p className="text-xs text-[#56635E] mt-1 leading-relaxed">
            {view === "signin"
              ? "Continue with Google or jump straight in."
              : "Pick a display name to jump right in."}
          </p>
        </div>

        {view === "signin" ? (
          <div className="space-y-4">
            {GOOGLE_CLIENT_ID ? (
              <div className="flex flex-col items-center gap-2 min-h-[44px]">
                <div ref={googleBtnRef} className="w-full flex justify-center" />
                {submitting && (
                  <p className="inline-flex items-center gap-1.5 text-xs text-[#56635E]">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Signing you in…
                  </p>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  audioEngine.playClick();
                  setErrorMsg(
                    "Google Sign-In needs NEXT_PUBLIC_GOOGLE_CLIENT_ID in your environment variables."
                  );
                }}
                className="w-full py-2.5 px-4 rounded-full bg-white hover:bg-[#EEEDE6] border border-[#DCDDD5] text-[#16231E] text-sm font-semibold cursor-pointer inline-flex items-center justify-center gap-2.5 shadow-sm transition-colors"
              >
                <GoogleMark />
                Continue with Google
              </button>
            )}

            {errorMsg && (
              <p className="text-xs font-medium text-[#9E2222] bg-[#FCE8E8] border border-[#E5B8B8] rounded-xl px-3 py-2 leading-relaxed">
                {errorMsg}
              </p>
            )}

            <div className="relative py-1">
              <div className="border-t border-[#E1E2DC]" />
              <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-[#F7F6F1] px-2.5 text-[11px] text-[#7D8A84]">
                or
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                audioEngine.playClick();
                setErrorMsg(null);
                setView("guest");
              }}
              className="w-full py-2.5 rounded-full bg-[#123D30] hover:bg-[#194F3E] text-white text-sm font-semibold cursor-pointer transition-colors"
            >
              Continue as guest
            </button>
          </div>
        ) : (
          <form onSubmit={handleGuest} className="space-y-4">
            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-[#56635E] block">Emblem</span>
              <div className="grid grid-cols-4 gap-2">
                {AVATARS.map((avatar) => (
                  <button
                    key={avatar.id}
                    type="button"
                    aria-label={avatar.label}
                    onClick={() => {
                      audioEngine.playClick();
                      setSelectedAvatar(avatar.id);
                    }}
                    className={`h-11 rounded-xl border text-xl bg-white flex items-center justify-center cursor-pointer transition-all ${
                      selectedAvatar === avatar.id
                        ? "border-[#123D30] ring-2 ring-[#123D30]/15 bg-[#123D30]/[0.04]"
                        : "border-[#DCDDD5] hover:border-[#B8BDB6]"
                    }`}
                    style={{ color: avatar.ink }}
                  >
                    {avatar.symbol}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="guest-name" className="text-xs font-semibold text-[#56635E] block">
                Guest display name
              </label>
              <div className="flex gap-2">
                <input
                  id="guest-name"
                  type="text"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  maxLength={18}
                  className="flex-1 rounded-xl bg-white border border-[#DCDDD5] focus:border-[#123D30] px-3.5 py-2.5 text-sm outline-none"
                  required
                />
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playClick();
                    setGuestName(generateGuestName());
                  }}
                  aria-label="Randomize guest name"
                  className="w-10 rounded-xl bg-white border border-[#DCDDD5] hover:border-[#123D30] text-[#123D30] flex items-center justify-center cursor-pointer"
                >
                  <Shuffle className="w-4 h-4" />
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-full bg-[#123D30] hover:bg-[#194F3E] text-white text-sm font-semibold cursor-pointer"
            >
              Play as guest
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
