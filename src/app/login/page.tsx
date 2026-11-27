import Image from "next/image";
import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <div className="mx-auto mt-16 max-w-sm">
      <Image
        src="/brand/fitly-wordmark-dark-text.png"
        alt="Fitly"
        width={160}
        height={28}
        className="mb-8"
        priority
      />
      <h1 className="text-xl font-semibold">Inloggen bij FITLY OS</h1>
      <p className="mb-6 mt-1 text-sm text-muted-foreground">
        Je krijgt een inloglink per e-mail. Alleen voor het Fitly-team.
      </p>
      <LoginForm />
    </div>
  );
}
