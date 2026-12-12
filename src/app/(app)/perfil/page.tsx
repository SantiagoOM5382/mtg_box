import { requireUserId } from "@/auth";
import { listDecks } from "@/lib/decks";
import { getProfile } from "@/lib/profile";
import { resolvedAvatar } from "@/lib/public";
import { AvatarPicker } from "./AvatarPicker";
import { ProfileForm } from "./ProfileForm";

export const metadata = { title: "Mi perfil — Gabinete" };

export default async function ProfilePage() {
  const userId = await requireUserId();
  const [profile, decks, shownAvatar] = await Promise.all([
    getProfile(userId),
    listDecks(userId),
    resolvedAvatar(userId),
  ]);
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-4xl font-medium">Mi perfil</h1>
        <p className="text-muted">
          Decide si tu gabinete se ve en público y qué muestra. Tu email y el estado de tus cartas nunca se
          publican.
        </p>
      </div>
      <ProfileForm
        initial={profile}
        decks={decks.map((d) => ({ id: d.id, name: d.name, format: d.format }))}
        name={profile.name || profile.handle || "?"}
        avatarUrl={shownAvatar}
        avatarSlot={
          <AvatarPicker
            name={profile.name || profile.handle || "?"}
            avatarUrl={shownAvatar}
            avatarName={profile.avatarName}
          />
        }
      />
    </div>
  );
}
