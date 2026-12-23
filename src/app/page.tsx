"use client";

import { NavigationProvider, useNavigation } from "@/store/navigation-store";
import { UserProvider } from "@/store/user-store";
import { GameProvider } from "@/store/game-store";
import { ToastProvider } from "@/components/ui/toast";
import SplashScreen from "@/components/game/splash-screen";
import GuestLoginScreen from "@/components/game/guest-login-screen";
import HomeScreen from "@/components/home/home-screen";
import GameModeScreen from "@/components/game/game-mode-screen";
import AIDifficultyScreen from "@/components/game/ai-difficulty-screen";
import GameBoardScreen from "@/components/game/game-board-screen";
import ProfileScreen from "@/components/game/profile-screen";
import PassAndPlaySetupScreen from "@/components/game/pass-and-play-setup-screen";
import MatchmakingScreen from "@/components/game/matchmaking-screen";
import TournamentScreen from "@/components/game/tournament-screen";

function NavigationRoot() {
  const { currentScreen } = useNavigation();

  switch (currentScreen) {
    case "splash":
      return <SplashScreen />;
    case "guest-login":
      return <GuestLoginScreen />;
    case "home":
      return <HomeScreen />;
    case "game-mode":
      return <GameModeScreen />;
    case "ai-difficulty":
      return <AIDifficultyScreen />;
    case "game-board":
      return <GameBoardScreen />;
    case "profile":
      return <ProfileScreen />;
    case "pass-and-play-setup":
      return <PassAndPlaySetupScreen />;
    case "matchmaking":
      return <MatchmakingScreen />;
    case "tournament":
      return <TournamentScreen />;
    default:
      return <HomeScreen />;
  }
}

export default function Page() {
  return (
    <ToastProvider>
      <UserProvider>
        <GameProvider>
          <NavigationProvider>
            <NavigationRoot />
          </NavigationProvider>
        </GameProvider>
      </UserProvider>
    </ToastProvider>
  );
}
