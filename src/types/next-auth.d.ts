import "@auth/core/jwt";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: "SUPER_ADMIN" | "ADMIN" | "STAFF" | "CUSTOMER";
      name?: string | null;
      email?: string | null;
      image?: string | null;
    };
  }

  interface User {
    role: "SUPER_ADMIN" | "ADMIN" | "STAFF" | "CUSTOMER";
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    id?: string;
    role?: "SUPER_ADMIN" | "ADMIN" | "STAFF" | "CUSTOMER";
  }
}
