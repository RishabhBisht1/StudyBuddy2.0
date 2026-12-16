/**
 * @file types/next-auth.d.ts
 * @description Augments Auth.js User, Session, and JWT interfaces with the isGuest session flag.
 * @usedBy auth.ts, components/Navbar.tsx, app/dashboard/page.tsx, app/profile/page.tsx, app/api/profile/route.ts
 */
import "next-auth";
import "@auth/core/types";
import "@auth/core/jwt";

declare module "next-auth" {
  interface User {
    isGuest?: boolean;
  }

  interface Session {
    user: {
      id?: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
      isGuest?: boolean;
    };
  }
}

declare module "@auth/core/types" {
  interface User {
    isGuest?: boolean;
  }

  interface Session {
    user?: {
      id?: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
      isGuest?: boolean;
    };
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    id?: string;
    isGuest?: boolean;
  }
}
