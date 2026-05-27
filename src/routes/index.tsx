import { createFileRoute, Navigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth-context";

export const Route = createFileRoute("/")({
  component: RootRedirect,
});

function RootRedirect() {
  const { user } = useAuth();
  // Si connecté → dashboard, sinon → login
  return <Navigate to={user ? "/dashboard" : "/login"} replace />;
}
