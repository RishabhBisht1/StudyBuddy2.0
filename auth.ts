/**
 * @file auth.ts
 * @description Configures Auth.js (NextAuth v5) with Google, GitHub, and Nodemailer OTP providers backed by MongoDBAdapter and JWT sessions.
 * @usedBy proxy.ts, app/api/auth/[...nextauth]/route.ts, app/api/profile/route.ts, app/dashboard/page.tsx, app/profile/page.tsx
 */
import crypto from "crypto";
import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import GitHubProvider from "next-auth/providers/github"
import Nodemailer from "next-auth/providers/nodemailer";//Auth.js provider wrapper
import { MongoDBAdapter } from "@auth/mongodb-adapter";
import nodemailer from "nodemailer";//Node.js SMTP email client library
import client from "@/lib/db";

export const { handlers, auth, signIn, signOut } = NextAuth({
  // MongoDBAdapter connects NextAuth.js to MongoDB (lib\db.ts) for storing user accounts, sessions, and verification tokens
  //It automatically creates and manages three collections: 1. users (user profiles) 2. accounts (OAuth provider links for Google/GitHub) 3.verification_tokens (hashed OTP codes and expiration timestamps)
  adapter: MongoDBAdapter(client),

  // Keep JWT sessions so proxy.ts can verify cookies without DB calls on every route
  session: { strategy: "jwt" },

  pages: {
    signIn: "/login",
  },
  providers: [
    GitHubProvider({
      clientId: process.env.GITHUB_ID,
      clientSecret: process.env.GITHUB_SECRET,
      allowDangerousEmailAccountLinking: true,
    }),

    Google({
      // Allows a user who signed up via Email OTP to also log in with Google (same email)
      allowDangerousEmailAccountLinking: true,
    }),
    Nodemailer({
      server: {
        host: process.env.EMAIL_SERVER_HOST,
        port: Number(process.env.EMAIL_SERVER_PORT),
        auth: {
          user: process.env.EMAIL_SERVER_USER,
          pass: process.env.EMAIL_SERVER_PASSWORD,
        },
      },
      from: process.env.EMAIL_FROM,
      maxAge: 5 * 60, // OTP valid for 5 
      
      //no need to call this auth.js calls it internally to store the otp directly in mongodb
      generateVerificationToken() {
        //generate Cryptographically Secure 6 digit number using the internal entropy or randomness of the OS kernel
        return crypto.randomInt(100000, 1000000).toString();
      },
      async sendVerificationRequest({ identifier: email, token, provider }) {
        const transport = nodemailer.createTransport(provider.server);
        await transport.sendMail({
          to: email,
          from: provider.from,
          subject: "Your sign-in verification code",
          text: `Your verification code is: ${token}. It expires in 5 minutes.`,
          html: `
            <div style="font-family: sans-serif; padding: 16px;">
              <h2>Your Verification Code</h2>
              <p style="font-size: 28px; font-weight: bold; letter-spacing: 6px;">${token}</p>
              <p>This code expires in 5 minutes.</p>
            </div>
          `,
        });
      },
    }),
  ],
  callbacks: {
    jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
      }
      if (trigger === "update" && session) {
        if ("name" in session) {
          token.name =
            typeof session.name === "string" && session.name.trim()
              ? session.name.trim()
              : null;
        }
        if ("image" in session) {
          token.picture =
            typeof session.image === "string" && session.image.trim()
              ? session.image.trim()
              : null;
        }
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        if (token.id) {
          session.user.id = token.id as string;
        }
        if (token.name !== undefined) {
          session.user.name = token.name as string | null;
        }
        if (token.picture !== undefined) {
          session.user.image = token.picture as string | null;
        }
      }
      return session;
    },
  },
});