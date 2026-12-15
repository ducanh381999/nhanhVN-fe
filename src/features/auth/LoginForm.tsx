"use client";

/**
 * SCR-016 "Đăng nhập" login form.
 * AC-016-7 (success), AC-016-8 (401 inline error), WCAG 2.2 AA.
 *
 * Client validation uses a local useFormValidation hook + zod schema.
 * Note: useFormValidation is planned as a shared hook in T-022/T-025.
 * It is implemented inline here because that task is not yet built.
 * The inline implementation follows the same contract the handoff describes.
 */
import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { z } from "zod";
import { useAuth } from "./useAuth";
import { ApiError } from "@/lib/api/client";
import type { HttpValidationProblemDetails } from "./types";

// ---------- zod schema (mirrors server constraints, foundation-api.md LoginRequest) ----------

const loginSchema = z.object({
  username: z
    .string()
    .min(1, "Tên đăng nhập là bắt buộc.")
    .max(100, "Tên đăng nhập không được quá 100 ký tự."),
  password: z.string().min(1, "Mật khẩu là bắt buộc.").max(128, "Mật khẩu không được quá 128 ký tự."),
});

type LoginFields = z.infer<typeof loginSchema>;
type FieldErrors = Partial<Record<keyof LoginFields, string>>;

// ---------- minimal inline useFormValidation ----------
// This will be replaced by the shared hook from T-022 when that task is built.

function useFormValidation<T extends Record<string, unknown>>(
  schema: z.ZodObject<z.ZodRawShape>,
) {
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const validate = (data: T): data is T => {
    const result = schema.safeParse(data);
    if (result.success) {
      setFieldErrors({});
      return true;
    }
    const errs: FieldErrors = {};
    for (const issue of result.error.issues) {
      const key = String(issue.path[0]) as keyof LoginFields;
      if (!errs[key]) errs[key] = issue.message;
    }
    setFieldErrors(errs);
    return false;
  };

  const clearErrors = () => setFieldErrors({});

  return { fieldErrors, validate, clearErrors, setFieldErrors };
}

// ---------- component ----------

export function LoginForm() {
  const { login } = useAuth();
  const idPrefix = useId();
  const usernameId = `${idPrefix}-username`;
  const passwordId = `${idPrefix}-password`;

  const [pending, setPending] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);

  const { fieldErrors, validate, setFieldErrors } = useFormValidation<LoginFields>(loginSchema);

  const usernameRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const handleSubmit = useCallback(
    async (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      setGlobalError(null);

      const username = usernameRef.current?.value ?? "";
      const password = passwordRef.current?.value ?? "";

      // Client-side validation before API call
      if (!validate({ username, password })) return;

      setPending(true);
      try {
        await login(username, password);
        // On success, AuthProvider stores the token and login() returns.
        // The page component / AuthGuard handles the redirect to "/".
      } catch (err) {
        if (err instanceof ApiError) {
          if (err.status === 401) {
            // AC-016-8: inline error, password cleared, no redirect
            setGlobalError("Tên đăng nhập hoặc mật khẩu không đúng.");
            if (passwordRef.current) {
              passwordRef.current.value = "";
              // Focus is deferred to useEffect (runs after isPending → false)
            }
          } else if (err.status === 400) {
            // 400: map field errors from errors object
            const problem = err.problem as HttpValidationProblemDetails;
            const apiErrors = problem.errors ?? {};
            const mapped: FieldErrors = {};
            if (apiErrors.username?.[0]) mapped.username = apiErrors.username[0];
            if (apiErrors.password?.[0]) mapped.password = apiErrors.password[0];
            if (Object.keys(mapped).length > 0) {
              setFieldErrors(mapped);
            } else {
              setGlobalError("Yêu cầu không hợp lệ. Vui lòng kiểm tra lại.");
            }
          } else if (err.status === 0) {
            // Network failure
            setGlobalError(err.message);
          } else {
            setGlobalError("Đã xảy ra lỗi. Vui lòng thử lại.");
          }
        } else {
          setGlobalError("Đã xảy ra lỗi. Vui lòng thử lại.");
        }
      } finally {
        setPending(false);
      }
    },
    [login, validate, setFieldErrors],
  );

  // F-10 fix: focus password only after isPending transitions to false with an
  // error present. The synchronous focus inside the catch block was firing while
  // isPending was still true (field disabled), so browsers silently ignored it.
  useEffect(() => {
    if (!pending && globalError) {
      passwordRef.current?.focus();
    }
  }, [pending, globalError]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-sm rounded-lg bg-white p-8 shadow-md">
        <h1 className="mb-6 text-center text-2xl font-semibold text-gray-900">
          Đăng nhập
        </h1>

        {/* Global error region — announced to screen readers (aria-live) */}
        <div
          role="alert"
          aria-live="polite"
          aria-atomic="true"
          className="mb-4"
        >
          {globalError && (
            <p className="rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {globalError}
            </p>
          )}
        </div>

        <form onSubmit={handleSubmit} noValidate>
          {/* Username field */}
          <div className="mb-4">
            <label
              htmlFor={usernameId}
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Tên đăng nhập
            </label>
            <input
              id={usernameId}
              ref={usernameRef}
              name="username"
              type="text"
              autoComplete="username"
              required
              maxLength={100}
              disabled={pending}
              aria-describedby={
                fieldErrors.username
                  ? `${usernameId}-error`
                  : undefined
              }
              aria-invalid={!!fieldErrors.username}
              className={[
                "w-full rounded border px-3 py-2 text-sm text-gray-900",
                "focus:outline-none focus:ring-2 focus:ring-blue-500",
                fieldErrors.username
                  ? "border-red-500 focus:ring-red-500"
                  : "border-gray-300",
                pending ? "cursor-not-allowed opacity-60" : "",
              ]
                .filter(Boolean)
                .join(" ")}
            />
            {fieldErrors.username && (
              <p
                id={`${usernameId}-error`}
                role="alert"
                className="mt-1 text-xs text-red-600"
              >
                {fieldErrors.username}
              </p>
            )}
          </div>

          {/* Password field */}
          <div className="mb-6">
            <label
              htmlFor={passwordId}
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Mật khẩu
            </label>
            <input
              id={passwordId}
              ref={passwordRef}
              name="password"
              type="password"
              autoComplete="current-password"
              required
              maxLength={128}
              disabled={pending}
              aria-describedby={
                fieldErrors.password
                  ? `${passwordId}-error`
                  : undefined
              }
              aria-invalid={!!fieldErrors.password}
              className={[
                "w-full rounded border px-3 py-2 text-sm text-gray-900",
                "focus:outline-none focus:ring-2 focus:ring-blue-500",
                fieldErrors.password
                  ? "border-red-500 focus:ring-red-500"
                  : "border-gray-300",
                pending ? "cursor-not-allowed opacity-60" : "",
              ]
                .filter(Boolean)
                .join(" ")}
            />
            {fieldErrors.password && (
              <p
                id={`${passwordId}-error`}
                role="alert"
                className="mt-1 text-xs text-red-600"
              >
                {fieldErrors.password}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={pending}
            aria-busy={pending}
            className={[
              "w-full rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white",
              "hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2",
              "transition-colors",
              pending ? "cursor-not-allowed opacity-70" : "",
            ]
              .filter(Boolean)
              .join(" ")}
          >
            {pending ? "Đang đăng nhập..." : "Đăng nhập"}
          </button>
        </form>
      </div>
    </div>
  );
}
