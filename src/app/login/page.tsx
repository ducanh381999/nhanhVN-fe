"use client";

/**
 * Login page — SCR-016 "Đăng nhập".
 * Renders LoginForm; AuthGuard(publicOnly) redirects authenticated users to "/".
 */
import { AuthGuard } from "@/features/auth/AuthGuard";
import { LoginForm } from "@/features/auth/LoginForm";

export default function LoginPage() {
  return (
    <AuthGuard publicOnly>
      <LoginForm />
    </AuthGuard>
  );
}
