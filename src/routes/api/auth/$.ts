import { createFileRoute } from "@tanstack/react-router";
import { getPrisma } from "@/lib/db";
import { getAuth } from "@/lib/auth";

const handleAuthRequest = async ({ request }: { request: Request }) => {
  const auth = getAuth();
  const session = await auth.api.getSession({ headers: request.headers });
  if (session && !new URL(request.url).pathname.endsWith("/sign-out")) {
    const user = await getPrisma().user.findUnique({
      where: { id: session.user.id },
      select: { disabledAt: true },
    });
    if (!user || user.disabledAt)
      return Response.json({ message: "Account unavailable." }, { status: 403 });
  }
  return auth.handler(request);
};

export const Route = createFileRoute("/api/auth/$")({
  server: {
    handlers: {
      GET: handleAuthRequest,
      POST: handleAuthRequest,
    },
  },
});
